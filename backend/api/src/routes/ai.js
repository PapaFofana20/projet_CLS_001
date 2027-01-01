/**
 * Classora AI — API conversationnelle (fournisseur unique CrowLLM, streaming NDJSON).
 *
 * Routes :
 *   POST   /api/ai/chat                     → réponse streamée + exécution d'outils
 *   GET    /api/ai/capabilities             → profil + suggestions contextuelles
 *   GET    /api/ai/conversations            → historique de l'utilisateur
 *   POST   /api/ai/conversations            → créer une conversation
 *   GET    /api/ai/conversations/:id        → conversation + messages
 *   PATCH  /api/ai/conversations/:id        → renommer
 *   DELETE /api/ai/conversations/:id        → supprimer
 *
 * Protocole de streaming : NDJSON (une ligne JSON par événement), lisible avec
 * fetch() + ReadableStream et annulable par AbortController, sans dépendance
 * côté navigateur. Aucune donnée scolaire sensible n'est persistée dans les
 * messages ni dans les événements envoyés au client au-delà du périmètre autorisé.
 */

import { AI_CONFIG, isAiConfigured, isTranscriptionConfigured } from "../lib/ai/aiConfig.js";
import { AiAbortedError, AiUnavailableError } from "../lib/ai/baseProvider.js";
import { streamChatCompletion, transcribeAudio } from "../lib/ai/ai-provider.js";
import { stripReasoningBlocks, stripReasoningPatterns } from "../lib/ai/sanitize.js";
import { resolveAiContext, canUseTool } from "../lib/ai/permissions.js";
import { ROLE_LABELS, SUGGESTIONS_BY_ROLE, buildSystemPrompt } from "../lib/ai/systemPrompts.js";
import { TOOL_REGISTRY, crowllmToolDefinitions } from "../lib/ai/toolRegistry.js";
import { executeTool } from "../lib/ai/toolExecutor.js";
import { enforceRateLimit, RATE_LIMIT_RE } from "../lib/rateLimit.js";
import {
  badRequest, forbidden, logError, methodNotAllowed, notFound, ok,
  unauthorized, serverError,
} from "../lib/http.js";
import { bool, expectObject, optionalString, requireString, optionalUuid, ValidationError } from "../lib/validate.js";
import { audit } from "../lib/auth.js";

const TOOL_BY_NAME = new Map(TOOL_REGISTRY.map((t) => [t.name, t]));
const MAX_TOOL_RESULT_CHARS = 6000;

function titleFromMessage(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > AI_CONFIG.maxTitleChars ? `${clean.slice(0, AI_CONFIG.maxTitleChars - 1)}…` : clean || "Nouvelle conversation";
}

const IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;

/**
 * Valide et borne les pièces jointes d'un message (images en data URL,
 * textes déjà extraits côté navigateur). Aucun contenu n'est persisté ici :
 * seule la mention des noms de fichiers entre dans l'historique.
 */
function parseAttachments(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new ValidationError("Les pièces jointes sont invalides.");
  if (raw.length > AI_CONFIG.attachments.maxFiles) {
    throw new ValidationError(`Maximum ${AI_CONFIG.attachments.maxFiles} pièces jointes par message.`);
  }
  return raw.map((item, index) => {
    if (!item || typeof item !== "object") throw new ValidationError(`Pièce jointe n°${index + 1} invalide.`);
    const name = typeof item.name === "string" ? item.name.replace(/[/\\]/g, " ").trim().slice(0, 120) : "";
    if (!name) throw new ValidationError(`Pièce jointe n°${index + 1} sans nom.`);
    if (item.kind === "image") {
      const dataUrl = typeof item.dataUrl === "string" ? item.dataUrl : "";
      if (!IMAGE_DATA_URL_RE.test(dataUrl) || dataUrl.length > AI_CONFIG.attachments.maxImageDataUrlChars) {
        throw new ValidationError(`Image « ${name} » invalide ou trop lourde (4 Mo max).`);
      }
      return { name, kind: "image", dataUrl };
    }
    if (item.kind === "text") {
      const text = typeof item.text === "string" ? item.text : "";
      if (!text.trim()) throw new ValidationError(`Fichier « ${name} » sans texte extractible.`);
      return { name, kind: "text", text: text.slice(0, AI_CONFIG.attachments.maxTextChars) };
    }
    throw new ValidationError(`Pièce jointe « ${name} » : type non pris en charge.`);
  });
}

/** Contenu du dernier message utilisateur pour le modèle : texte + fichiers texte, images en parties vision. */
function buildModelUserContent(prompt, attachments) {
  let text = prompt;
  for (const a of attachments) {
    if (a.kind === "text") text += `\n\n--- Contenu du fichier « ${a.name} » ---\n${a.text}`;
  }
  const images = attachments.filter((a) => a.kind === "image");
  if (!images.length) return text;
  return [
    { type: "text", text },
    ...images.map((a) => ({ type: "image_url", image_url: { url: a.dataUrl } })),
  ];
}

async function limit(svc, key, spec) {
  try {
    await enforceRateLimit(svc, key, spec.max, spec.windowSeconds);
    return null;
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return e.message;
    throw e;
  }
}

/** Charge une conversation appartenant strictement à l'appelant. */
async function loadConversation(ctx, id) {
  const { data, error } = await ctx.svc
    .from("ai_conversations")
    .select("id, title, created_at, updated_at")
    .eq("id", id)
    .eq("user_id", ctx.userId)
    .eq("school_id", ctx.schoolId)
    .maybeSingle();
  if (error) throw new Error("Impossible de charger la conversation.");
  return data ?? null;
}

async function loadMessages(ctx, conversationId, limitCount = 100) {
  // Les `limitCount` DERNIERS messages (ordre chronologique en sortie) : le tri
  // croissant + limite renvoyait les plus anciens, donc une conversation longue
  // perdait ses échanges récents à l'affichage comme dans le contexte du modèle.
  const { data, error } = await ctx.svc
    .from("ai_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", ctx.userId)
    .eq("school_id", ctx.schoolId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limitCount);
  if (error) throw new Error("Impossible de charger l'historique.");
  return (data ?? []).reverse();
}

async function saveMessage(ctx, conversationId, role, content) {
  const { data, error } = await ctx.svc
    .from("ai_messages")
    .insert({
      conversation_id: conversationId,
      user_id: ctx.userId,
      school_id: ctx.schoolId,
      role,
      content,
    })
    .select("id, created_at")
    .single();
  if (error) throw new Error("Impossible d'enregistrer le message.");
  return data;
}

/** Initialise le flux NDJSON et fournit un écrivain tolérant aux fermetures. */
function startStream(res) {
  res.status(200);
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  let closed = false;
  res.on("close", () => { closed = true; });
  return (event) => {
    if (closed || res.writableEnded || res.destroyed) return false;
    res.write(`${JSON.stringify(event)}\n`);
    return true;
  };
}

/** Boucle agentique : outils locaux, streaming du seul texte final. */
async function runAgent({ ctx, req, res, history, emit, lastUserContent = null }) {
  const controller = new AbortController();
  const timeoutMs = AI_CONFIG.requestTimeoutMs ?? 45_000;
  let timer;
  const armTimeout = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), timeoutMs);
  };
  // `req.on("close")` se déclenche aussi à la fin normale de la lecture du
  // corps en Node >= 16 : on écoute uniquement la fermeture de la réponse et
  // l'événement `aborted` pour ne pas couper un streaming en cours.
  const onClose = () => controller.abort();
  const onResClose = () => { if (!res.writableEnded) onClose(); };
  req.on("aborted", onClose);
  res.on("close", onResClose);

  const contextHistory = history.slice(-(AI_CONFIG.maxContextMessages ?? 12));
  const tools = crowllmToolDefinitions(ctx);
  const maxToolTurns = AI_CONFIG.maxToolTurns ?? 4;
  const systemPrompt = buildSystemPrompt({
    role: ctx.role,
    group: ctx.group,
    schoolName: ctx.schoolName,
  });
  const messages = [
    { role: "system", content: systemPrompt },
    ...contextHistory.map((m, i) => ({
      role: m.role,
      // Le dernier message utilisateur peut être enrichi (pièces jointes) pour ce tour uniquement.
      content: lastUserContent !== null && i === contextHistory.length - 1 && m.role === "user" ? lastUserContent : m.content,
    })),
  ];
  let fullContent = "";

  try {
    for (let turn = 0; turn <= maxToolTurns; turn++) {
      if (controller.signal.aborted) throw new AiAbortedError();
      armTimeout();
      // Un tour susceptible d'appeler un outil ne diffuse PAS son texte :
      // il s'agit souvent de commentaires de raisonnement (« je vais vérifier… »).
      // Seul le tour sans outil (réponse finale) est streamé au client.
      const directStream = turn === maxToolTurns;
      const turnChunks = [];
      const result = await streamChatCompletion({
        messages,
        maxTokens: AI_CONFIG.maxTokens,
        ...(turn < maxToolTurns ? { tools } : {}),
        signal: controller.signal,
        onDelta: (text) => {
          if (directStream) {
            const clean = stripReasoningPatterns(text);
            if (clean) {
              fullContent += clean;
              emit({ type: "delta", text: clean });
            }
          } else {
            turnChunks.push(text);
          }
        },
      });

      if (!result.toolCalls.length) {
        if (!directStream) {
          for (const text of turnChunks) {
            fullContent += text;
            emit({ type: "delta", text });
          }
        }
        const answer = stripReasoningBlocks(fullContent);
        if (!answer.trim()) {
          throw new AiUnavailableError("Classora IA n'a pas pu terminer sa réponse. Réessayez.");
        }
        return answer;
      }

      // Tour d'outils : turnChunks est volontairement jeté (aucun texte interne
      // ne parvient au client ni n'est persisté).
      messages.push({
        role: "assistant",
        content: result.content || null,
        tool_calls: result.toolCalls,
      });

      for (const call of result.toolCalls) {
        if (controller.signal.aborted) throw new AiAbortedError();
        const toolName = call.function?.name ?? "";
        const tool = TOOL_BY_NAME.get(toolName);
        let toolOutcome;
        if (!tool || !canUseTool(ctx, tool)) {
          toolOutcome = { ok: false, error: "Outil non autorisé pour votre profil." };
        } else {
          emit({ type: "tool_start", name: toolName, category: tool.category });
          armTimeout();
          toolOutcome = await executeTool(ctx, req, tool, call.function?.arguments);
        }
        const payload = toolOutcome.ok ? toolOutcome.data : { error: toolOutcome.error };
        let serialized = JSON.stringify(payload);
        // Tronquer à une limite de caractère valide : ne jamais couper au milieu
        // d'un caractère UTF-8 ni d'une structure JSON (évite le JSON invalide
        // retourné au modèle).
        if (serialized.length > MAX_TOOL_RESULT_CHARS) {
          serialized = serialized.slice(0, MAX_TOOL_RESULT_CHARS);
          // Reculer jusqu'à trouver une frontière valide (espace, virgule,
          // accolade fermante…) pour préserver la validité JSON.
          while (serialized.length > 0 && !/[\]}“,;]/.test(serialized.slice(-1))) {
            serialized = serialized.slice(0, -1);
          }
          serialized = serialized.trimEnd() + "…";
        }
        emit({
          type: "tool_result",
          name: toolName,
          category: tool?.category ?? "consultation",
          ok: toolOutcome.ok,
          result: toolOutcome.ok ? payload : { error: toolOutcome.error },
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: serialized,
        });
      }
    }
    // Dernier tour sans outil : si le modèle n'a toujours pas produit de texte,
    // on ne fabrique rien — on signale une erreur explicite.
    if (!fullContent.trim()) {
      throw new AiUnavailableError("Classora IA n'a pas pu terminer sa réponse. Réessayez.");
    }
    return stripReasoningBlocks(fullContent);
  } finally {
    clearTimeout(timer);
    req.off("aborted", onClose);
    res.off("close", onResClose);
  }
}

async function handleChat(ctx, req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  if (!isAiConfigured()) {
    return res.status(503).json({ error: "Classora AI n'est pas configuré côté serveur (CROWLLM_API_KEY absente)." });
  }
  const limited = await limit(ctx.svc, `ai:chat:${ctx.userId}`, AI_CONFIG.rateLimits.chat);
  if (limited) return ok(res, { error: limited }, 429);

  let body;
  try {
    body = expectObject(req.body);
  } catch (e) {
    if (e instanceof ValidationError) return badRequest(res, e.message);
    throw e;
  }
  const conversationId = optionalUuid(body, "conversationId", "La conversation");
  const regenerate = bool(body, "regenerate", false);
  let message = "";
  let attachments = [];
  if (!regenerate) {
    try {
      attachments = parseAttachments(body.attachments);
      message = optionalString(body, "message", "Le message", AI_CONFIG.maxUserMessageChars) ?? "";
      if (!message && !attachments.length) {
        throw new ValidationError("Le message contient entre 1 et 4000 caractères.");
      }
    } catch (e) {
      if (e instanceof ValidationError) return badRequest(res, e.message);
      throw e;
    }
  }
  const userPrompt = message || "Analyse la ou les pièces jointes et réponds à ma demande.";
  const persistedUserText = attachments.length
    ? `${userPrompt}\n[Pièces jointes : ${attachments.map((a) => a.name).join(", ")}]`
    : userPrompt;

  let [conversation, initialMessages] = conversationId
    ? await Promise.all([
      loadConversation(ctx, conversationId),
      loadMessages(ctx, conversationId, regenerate ? AI_CONFIG.maxContextMessages + 4 : AI_CONFIG.maxContextMessages),
    ])
    : [null, []];
  if (conversationId && !conversation) return notFound(res, "Conversation introuvable.");

  let history;
  let userText;
  if (regenerate) {
    if (!conversation) return badRequest(res, "Une conversation est requise pour régénérer une réponse.");
    history = initialMessages;
    // Supprime la dernière réponse assistant (et tout message qui la suit).
    const lastAssistant = [...history].reverse().find((m) => m.role === "assistant");
    if (!lastAssistant) return badRequest(res, "Aucune réponse à régénérer.");
    const keep = history.filter((m) => m.created_at < lastAssistant.created_at || (m.created_at === lastAssistant.created_at && m.id !== lastAssistant.id));
    const lastUser = [...keep].reverse().find((m) => m.role === "user");
    if (!lastUser) return badRequest(res, "Aucun message utilisateur à régénérer.");
    await ctx.svc.from("ai_messages").delete().eq("id", lastAssistant.id).eq("user_id", ctx.userId).eq("school_id", ctx.schoolId);
    history = keep;
    userText = lastUser.content;
  } else {
    if (!conversation) {
      const { data, error } = await ctx.svc
        .from("ai_conversations")
        .insert({ user_id: ctx.userId, school_id: ctx.schoolId, title: titleFromMessage(userPrompt) })
        .select("id, title, created_at, updated_at")
        .single();
      if (error) {
        logError("ai:conversation", error);
        return serverError(res);
      }
      conversation = data;
    }
    const saved = await saveMessage(ctx, conversation.id, "user", persistedUserText);
    history = [...initialMessages, { id: saved.id, role: "user", content: persistedUserText, created_at: saved.created_at }];
    userText = persistedUserText;
  }

  const emit = startStream(res);
  emit({ type: "conversation", conversationId: conversation.id, title: conversation.title });
  if (!regenerate) {
    const lastUser = history[history.length - 1];
    emit({ type: "user_message", id: lastUser.id, content: userText, createdAt: lastUser.created_at });
  }

  try {
    const content = await runAgent({
      ctx, req, res, history, emit,
      lastUserContent: attachments.length ? buildModelUserContent(userPrompt, attachments) : null,
    });
    const saved = await saveMessage(ctx, conversation.id, "assistant", content);
    emit({ type: "done", messageId: saved.id, content, createdAt: saved.created_at });
  } catch (e) {
    // `req.destroyed` devient true dès que le corps est consommé (Node >= 26) :
    // seule l'erreur d'annulation explicite du contrôleur qualifie un arrêt.
    if (e instanceof AiAbortedError || req.aborted) {
      // Annulation volontaire : on ne persiste pas de réponse tronquée.
      return res.end();
    }
    // Ne jamais exposer le nom d'un fournisseur ou modèle externe à l'utilisateur :
    // seule l'identité Classora IA est visible.
    const safe = e instanceof AiUnavailableError && /^Classora (?:IA|AI)\b/i.test(e.message)
      ? e.message
      : "Classora IA est momentanément indisponible. Réessayez dans un instant.";
    // Le client ne voit que l'identité Classora IA : la cause réelle (clé refusée,
    // modèle absent, délai dépassé…) n'est visible que dans les logs du serveur.
    logError("ai:chat", new Error(`${e?.constructor?.name ?? "Erreur"}: ${e?.message ?? String(e)}`));
    emit({ type: "error", error: safe });
  }
  return res.end();
}

async function handleConversations(ctx, req, res, id) {
  const limited = await limit(ctx.svc, `ai:history:${ctx.userId}`, AI_CONFIG.rateLimits.history);
  if (limited) return ok(res, { error: limited }, 429);

  if (!id) {
    if (req.method === "GET") {
      const { data, error } = await ctx.svc
        .from("ai_conversations")
        .select("id, title, created_at, updated_at")
        .eq("user_id", ctx.userId)
        .eq("school_id", ctx.schoolId)
        .order("updated_at", { ascending: false })
        .limit(100);
      if (error) return serverError(res);
      return ok(res, { conversations: data ?? [] });
    }
    if (req.method === "POST") {
      let body;
      try {
        body = expectObject(req.body ?? {});
      } catch (e) {
        if (e instanceof ValidationError) return badRequest(res, e.message);
        throw e;
      }
      const title = optionalString(body, "title", "Le titre", AI_CONFIG.maxTitleChars) || "Nouvelle conversation";
      const { data, error } = await ctx.svc
        .from("ai_conversations")
        .insert({ user_id: ctx.userId, school_id: ctx.schoolId, title })
        .select("id, title, created_at, updated_at")
        .single();
      if (error) return serverError(res);
      return ok(res, { conversation: data }, 201);
    }
    return methodNotAllowed(res);
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound(res, "Conversation introuvable.");
  const conversation = await loadConversation(ctx, id);
  if (!conversation) return notFound(res, "Conversation introuvable.");

  if (req.method === "GET") {
    const messages = await loadMessages(ctx, id, AI_CONFIG.maxContextMessages * 2);
    return ok(res, { conversation, messages });
  }
  if (req.method === "PATCH") {
    let body;
    try {
      body = expectObject(req.body);
      const title = requireString(body, "title", "Le titre", { min: 1, max: AI_CONFIG.maxTitleChars });
      const { data, error } = await ctx.svc
        .from("ai_conversations")
        .update({ title, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", ctx.userId)
        .eq("school_id", ctx.schoolId)
        .select("id, title, created_at, updated_at")
        .single();
      if (error) return serverError(res);
      return ok(res, { conversation: data });
    } catch (e) {
      if (e instanceof ValidationError) return badRequest(res, e.message);
      throw e;
    }
  }
  if (req.method === "DELETE") {
    const conversation = await loadConversation(ctx, id);
    if (!conversation) return notFound(res, "Conversation introuvable.");
    const { error } = await ctx.svc
      .from("ai_conversations")
      .delete()
      .eq("id", id)
      .eq("user_id", ctx.userId)
      .eq("school_id", ctx.schoolId);
    if (error) return serverError(res);
    await audit(ctx.svc, {
      schoolId: ctx.schoolId,
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "ai_conversation_deleted",
      entity: "ai",
      entityId: id,
      payload: {},
    });
    return ok(res, { ok: true });
  }
  return methodNotAllowed(res);
}

/**
 * POST /api/ai/transcribe — transcription serveur d'un enregistrement vocal
 * via Groq Whisper. Fallback de la dictée navigateur (Web Speech API,
 * Chrome/Edge uniquement) pour les autres navigateurs.
 */
async function handleTranscribe(ctx, req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  if (!isTranscriptionConfigured()) {
    return res.status(503).json({
      error: "Transcription serveur indisponible. Utilisez Chrome ou Edge pour dicter votre requête.",
    });
  }
  const dataUrl = req.body?.audio?.dataUrl;
  if (!dataUrl || typeof dataUrl !== "string") {
    return badRequest(res, "Aucun audio fourni.");
  }
  if (dataUrl.length > 25 * 1024 * 1024) {
    return badRequest(res, "Enregistrement trop long (max ~2 minutes).");
  }
  try {
    const text = await transcribeAudio(dataUrl);
    return ok(res, { text });
  } catch (e) {
    logError("ai:transcribe", e);
    return serverError(res);
  }
}

async function handleCapabilities(ctx, req, res) {
  if (req.method !== "GET") return methodNotAllowed(res);
  return ok(res, {
    role: ctx.role,
    roleLabel: ROLE_LABELS[ctx.role] ?? ctx.role,
    schoolName: ctx.schoolName,
    suggestions: SUGGESTIONS_BY_ROLE[ctx.group] ?? [],
    tools: TOOL_REGISTRY.filter((t) => t.allowedGroups.includes(ctx.group)).map((t) => ({ name: t.name, category: t.category })),
    configured: isAiConfigured(),
    transcription: isTranscriptionConfigured(),
  });
}

export default async function aiRoute(req, res) {
  try {
    const ctx = await resolveAiContext(req, res, { unauthorized, forbidden });
    if (!ctx) return;
    // app.all ne retire pas le préfixe de montage : req.path vaut "/api/ai/chat".
    const path = req.path.replace(/^\/api\/ai/, "").replace(/\/+$/, "") || "/";
    if (path === "/chat") return await handleChat(ctx, req, res);
    if (path === "/transcribe") return await handleTranscribe(ctx, req, res);
    if (path === "/capabilities") return await handleCapabilities(ctx, req, res);
    if (path === "/conversations" || path.startsWith("/conversations/")) {
      const id = path.startsWith("/conversations/") ? path.slice("/conversations/".length).split("/")[0] : undefined;
      return await handleConversations(ctx, req, res, id);
    }
    return notFound(res);
  } catch (e) {
    if (res.headersSent) return res.end();
    logError("ai:route", e);
    return serverError(res);
  }
}
