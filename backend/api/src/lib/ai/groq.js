/**
 * Client Groq officiel (groq-sdk) — unique point de contact avec le fournisseur.
 *
 * Règles :
 * - la clé ne quitte jamais ce module ni les variables d'environnement serveur ;
 * - aucun message d'erreur brut du fournisseur n'est renvoyé au client ;
 * - pas de réponse fictive si Groq est indisponible (fail-closed) ;
 * - l'annulation côté client propage un AbortSignal jusqu'au SDK.
 */

import Groq, { APIConnectionTimeoutError, APIUserAbortError, AuthenticationError, RateLimitError, toFile } from "groq-sdk";
import { AI_CONFIG, isAiConfigured } from "./aiConfig.js";
import { logError } from "../http.js";

export class AiUnavailableError extends Error {
  constructor(message = "Classora AI est momentanément indisponible. Réessayez dans un instant.") {
    super(message);
    this.name = "AiUnavailableError";
    this.status = 503;
  }
}

export class AiAbortedError extends Error {
  constructor() {
    super("Génération interrompue.");
    this.name = "AiAbortedError";
  }
}

let client = null;

function getClient() {
  if (!isAiConfigured()) throw new AiUnavailableError("Classora AI n'est pas configuré côté serveur.");
  if (!client) {
    client = new Groq({
      apiKey: AI_CONFIG.apiKey,
      timeout: AI_CONFIG.requestTimeoutMs,
      maxRetries: 1,
      dangerouslyAllowBrowser: false,
    });
  }
  return client;
}

/** Traduit une erreur Groq en message sûr pour l'utilisateur, sans fuite de secret.
 * Le message détaillé (type, code et message du fournisseur) reste consigné
 * côté serveur dans les logs — jamais transmis au client. */
function toSafeError(error) {
  if (error instanceof AiAbortedError || error instanceof APIUserAbortError) return new AiAbortedError();
  if (error instanceof AuthenticationError) {
    logError("ai:groq", new Error("Authentification Groq refusée (vérifier GROQ_API_KEY)"));
    return new AiUnavailableError("Classora AI n'est pas configuré correctement côté serveur.");
  }
  if (error instanceof RateLimitError) {
    return new AiUnavailableError("Le fournisseur IA est temporairement saturé. Réessayez dans quelques instants.");
  }
  if (error instanceof APIConnectionTimeoutError) {
    return new AiUnavailableError("Classora AI met trop de temps à répondre. Réessayez.");
  }
  const status = error?.status ?? "?";
  const detail = error?.error?.code ?? error?.error?.type ?? "";
  const detailMsg =
    typeof error?.error?.message === "string" ? error.error.message : error?.message ?? String(error ?? "");
  // Diagnostic côté serveur uniquement : le fournisseur ne fuit jamais la clé dans ses erreurs.
  logError("ai:groq", new Error(`${error?.constructor?.name ?? "Erreur"} (status=${status}${detail ? ` code=${detail}` : ""}) : ${detailMsg}`));
  if (status === 404) {
    return new AiUnavailableError("Le modèle IA configuré n'est pas disponible. Vérifiez GROQ_MODEL sur le serveur.");
  }
  if (status === 400) {
    return new AiUnavailableError("La requête IA a été refusée par le fournisseur. Vérifiez la configuration du modèle.");
  }
  return new AiUnavailableError();
}

/**
 * Transcription audio (Whisper) pour la dictée vocale du chat.
 * Utilisée en repli quand la reconnaissance vocale du navigateur est
 * indisponible ou échoue : l'audio n'est jamais conservé après l'appel.
 * @returns {Promise<string>} texte transcrit (français forcé par l'appelant)
 */
export async function transcribeAudio({ buffer, filename, mimeType }) {
  try {
    const file = await toFile(buffer, filename, { type: mimeType });
    const result = await getClient().audio.transcriptions.create({
      file,
      model: "whisper-large-v3-turbo",
      language: "fr",
      response_format: "json",
    });
    return typeof result?.text === "string" ? result.text.trim() : "";
  } catch (error) {
    if (error instanceof AiUnavailableError) throw error;
    throw toSafeError(error);
  }
}

/**
 * Diffusion d'une complétion Groq.
 * @param {object} params
 * @param {Array} params.messages - messages au format Chat Completions
 * @param {Array} [params.tools] - définitions d'outils (function calling)
 * @param {AbortSignal} [params.signal] - annulation client / timeout serveur
 * @param {(event: object) => void} [params.onDelta] - texte progressif
 * @returns {Promise<{content: string, toolCalls: Array, finishReason: string|null}>}
 */
export async function streamChatCompletion({ messages, tools, signal, onDelta, model }) {
  let stream;
  try {
    stream = await getClient().chat.completions.create(
      {
        model: model || AI_CONFIG.model,
        messages,
        ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
        temperature: AI_CONFIG.temperature,
        top_p: AI_CONFIG.topP,
        max_completion_tokens: AI_CONFIG.maxTokens,
        ...((model || AI_CONFIG.model).includes("gpt-oss")
          ? { reasoning_effort: AI_CONFIG.reasoningEffort, include_reasoning: false }
          : {}),
        stream: true,
        stream_options: { include_usage: false },
      },
      { signal, maxRetries: 1 },
    );
  } catch (error) {
    if (error instanceof AiUnavailableError) throw error; // configuration absente : message explicite
    throw toSafeError(error);
  }

  let content = "";
  const toolCallsByIndex = new Map();
  let finishReason = null;

  try {
    for await (const chunk of stream) {
      if (signal?.aborted) throw new AiAbortedError();
      const choice = chunk?.choices?.[0];
      if (!choice) continue;
      const delta = choice.delta ?? {};

      // Les modèles gpt-oss émettent aussi un champ `reasoning` : volontairement
      // ignoré (jamais transmis au client ni persisted).
      if (typeof delta.content === "string" && delta.content) {
        content += delta.content;
        onDelta?.(delta.content);
      }
      for (const call of delta.tool_calls ?? []) {
        const index = call.index ?? 0;
        const acc = toolCallsByIndex.get(index) ?? { id: "", type: "function", function: { name: "", arguments: "" } };
        if (call.id) acc.id += call.id;
        if (call.function?.name) acc.function.name += call.function.name;
        if (call.function?.arguments) acc.function.arguments += call.function.arguments;
        toolCallsByIndex.set(index, acc);
      }
      if (choice.finish_reason) finishReason = choice.finish_reason;
    }
  } catch (error) {
    throw toSafeError(error);
  }

  return {
    content,
    toolCalls: Array.from(toolCallsByIndex.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, call]) => call),
    finishReason,
  };
}
