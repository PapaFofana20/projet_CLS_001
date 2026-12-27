/**
 * Classora AI — API conversationnelle (Groq, streaming NDJSON).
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

import { AI_CONFIG, isAiConfigured } from "../lib/ai/aiConfig.js";
import { AiAbortedError, AiUnavailableError } from "../lib/ai/groq.js";
import { modelLabel } from "../lib/ai/modelRegistry.js";
import { runWithFallback } from "../lib/ai/modelManager.js";
import { resolveAiContext, canUseTool } from "../lib/ai/permissions.js";
import { ROLE_LABELS, SUGGESTIONS_BY_ROLE, buildSystemPrompt } from "../lib/ai/systemPrompts.js";
import { TOOL_REGISTRY, groqToolDefinitions } from "../lib/ai/toolRegistry.js";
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

/**
 * Normalise les appels d'outils émis par un modèle (les trois modèles peuvent
 * différer légèrement dans leur format) sans faire confiance aux arguments :
 * la validation métier stricte reste entièrement faite par executeTool.
 */
function normalizeToolCalls(rawCalls, turn) {
  if (!Array.isArray(rawCalls)) return [];
  return rawCalls.map((call, index) => {
    const name = typeof call?.function?.name === "string" ? call.function.name.trim() : "";
    const rawArgs = call?.function?.arguments;
    const args = typeof rawArgs === "string" ? rawArgs : JSON.stringify(rawArgs ?? {});
    const id = typeof call?.id === "string" && call.id.trim() ? call.id.trim() : `call_${turn}_${index}`;
    return { id, type: "function", function: { name, arguments: args } };
  });
}

function titleFromMessage(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > AI_CONFIG.maxTitleChars ? `${clean.slice(0, AI_CONFIG.maxTitleChars - 1)}…` : clean || "Nouvelle conversation";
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
  const { data, error } = await ctx.svc
    .from("ai_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", ctx.userId)
    .eq("school_id", ctx.schoolId)
    .order("created_at", { ascending: true })
    .limit(limitCount);
  if (error) throw new Error("Impossible de charger l'historique.");
  return data ?? [];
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

/** Boucle agentique : un seul agent, outils locaux, streaming progressif. */
async function runAgent({ ctx, req, res, history, emit }) {
  const controller = new AbortController();
  let timer;
  const armTimeout = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), AI_CONFIG.requestTimeoutMs);
  };
  // `req.on("close")` se déclenche aussi à la fin normale de la lecture du
  // corps en Node >= 16 : on écoute uniquement la fermeture de la réponse et
  // l'événement `aborted` pour ne pas couper un streaming en cours.
  const onClose = () => controller.abort();
  const onResClose = () => { if (!res.writableEnded) onClose(); };
  req.on("aborted", onClose);
  res.on("close", onResClose);

  const messages = [
    { role: "system", content: buildSystemPrompt({ role: ctx.role, schoolName: ctx.schoolName }) },
    ...history.slice(-AI_CONFIG.maxContextMessages).map((m) => ({ role: m.role, content: m.content })),
  ];
  const tools = groqToolDefinitions(ctx);
  let fullContent = "";

  try {
    for (let turn = 0; turn <= AI_CONFIG.maxToolTurns; turn++) {
      if (controller.signal.aborted) throw new AiAbortedError();
      armTimeout();
      const { result, model } = await runWithFallback({
        svc: ctx.svc,
        messages,
        ...(turn < AI_CONFIG.maxToolTurns ? { tools } : {}),
        signal: controller.signal,
        onDelta: (text) => {
          fullContent += text;
          emit({ type: "delta", text });
        },
      });

      if (!result.toolCalls.length) {
        return { content: fullContent, model };
      }

      // Tour d'outils : jamais de réponse finale partielle enregistrée.
      const toolCalls = normalizeToolCalls(result.toolCalls, turn);
      messages.push({
        role: "assistant",
        content: result.content || null,
        tool_calls: toolCalls,
      });

      for (const call of toolCalls) {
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
          content: JSON.stringify(payload).slice(0, MAX_TOOL_RESULT_CHARS),
        });
      }
    }
    // Dernier tour sans outil : si le modèle n'a toujours pas produit de texte,
    // on ne fabrique rien — on signale une erreur explicite.
    if (!fullContent.trim()) {
      throw new AiUnavailableError("Classora AI n'a pas pu terminer sa réponse. Réessayez.");
    }
    return { content: fullContent, model: null };
  } finally {
    clearTimeout(timer);
    req.off("aborted", onClose);
    res.off("close", onResClose);
  }
}

async function handleChat(ctx, req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  if (!isAiConfigured()) {
    return res.status(503).json({ error: "Classora AI n'est pas configuré côté serveur (GROQ_API_KEY absente)." });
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
  let message;
  if (!regenerate) {
    try {
      message = requireString(body, "message", "Le message", { min: 1, max: AI_CONFIG.maxUserMessageChars });
    } catch (e) {
      if (e instanceof ValidationError) return badRequest(res, e.message);
      throw e;
    }
  }

  let conversation = conversationId ? await loadConversation(ctx, conversationId) : null;
  if (conversationId && !conversation) return notFound(res, "Conversation introuvable.");

  let history;
  let userText;
  if (regenerate) {
    if (!conversation) return badRequest(res, "Une conversation est requise pour régénérer une réponse.");
    history = await loadMessages(ctx, conversation.id, AI_CONFIG.maxContextMessages + 4);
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
        .insert({ user_id: ctx.userId, school_id: ctx.schoolId, title: titleFromMessage(message) })
        .select("id, title, created_at, updated_at")
        .single();
      if (error) {
        logError("ai:conversation", error);
        return serverError(res);
      }
      conversation = data;
    }
    const existing = await loadMessages(ctx, conversation.id, AI_CONFIG.maxContextMessages);
    const saved = await saveMessage(ctx, conversation.id, "user", message);
    history = [...existing, { id: saved.id, role: "user", content: message, created_at: saved.created_at }];
    userText = message;
  }

  const emit = startStream(res);
  emit({ type: "conversation", conversationId: conversation.id, title: conversation.title });
  if (!regenerate) {
    const lastUser = history[history.length - 1];
    emit({ type: "user_message", id: lastUser.id, content: userText, createdAt: lastUser.created_at });
  }

  try {
    const { content, model } = await runAgent({ ctx, req, res, history, emit });
    const saved = await saveMessage(ctx, conversation.id, "assistant", content);
    // Seul un libellé sûr est transmis : aucune information de consommation.
    emit({
      type: "done",
      messageId: saved.id,
      content,
      createdAt: saved.created_at,
      ...(model ? { model: modelLabel(model.id) } : {}),
    });
  } catch (e) {
    // `req.destroyed` devient true dès que le corps est consommé (Node >= 26) :
    // seule l'erreur d'annulation explicite du contrôleur qualifie un arrêt.
    if (e instanceof AiAbortedError || req.aborted) {
      // Annulation volontaire : on ne persiste pas de réponse tronquée.
      return res.end();
    }
    const safe = e instanceof AiUnavailableError ? e.message : "Classora AI est momentanément indisponible. Réessayez dans un instant.";
    if (!(e instanceof AiUnavailableError)) logError("ai:chat", new Error(`${e?.constructor?.name ?? "Erreur"}: ${e?.message ?? String(e)}`));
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

async function handleCapabilities(ctx, req, res) {
  if (req.method !== "GET") return methodNotAllowed(res);
  return ok(res, {
    role: ctx.role,
    roleLabel: ROLE_LABELS[ctx.role] ?? ctx.role,
    schoolName: ctx.schoolName,
    suggestions: SUGGESTIONS_BY_ROLE[ctx.group] ?? [],
    tools: TOOL_REGISTRY.filter((t) => t.allowedGroups.includes(ctx.group)).map((t) => ({ name: t.name, category: t.category })),
    configured: isAiConfigured(),
  });
}

export default async function aiRoute(req, res) {
  const ctx = await resolveAiContext(req, res, { unauthorized, forbidden });
  if (!ctx) return;
  try {
    // app.all ne retire pas le préfixe de montage : req.path vaut "/api/ai/chat".
    const path = req.path.replace(/^\/api\/ai/, "").replace(/\/+$/, "") || "/";
    if (path === "/chat") return await handleChat(ctx, req, res);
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
