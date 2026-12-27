/**
 * Client Groq officiel (groq-sdk) — unique point de contact avec le fournisseur.
 *
 * Règles :
 * - la clé ne quitte jamais ce module ni les variables d'environnement serveur ;
 * - aucun message d'erreur brut du fournisseur n'est renvoyé au client ;
 * - pas de réponse fictive si Groq est indisponible (fail-closed) ;
 * - l'annulation côté client propage un AbortSignal jusqu'au SDK ;
 * - chaque appel cible un modèle du registre centralisé (modelRegistry.js).
 */

import Groq, {
  APIUserAbortError,
  AuthenticationError,
  PermissionDeniedError,
} from "groq-sdk";
import { AI_CONFIG, isAiConfigured } from "./aiConfig.js";
import { MODEL_BY_ID, PRIMARY_MODEL } from "./modelRegistry.js";
import { analyzeQuotaError, extractSafeErrorHint } from "./quotaAnalysis.js";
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

/** Erreur fournisseur structurée : statut + en-têtes + analyse, sans secret ni corps brut. */
export class GroqProviderError extends Error {
  constructor({ status, headers, errorClass, hint = "", causeMessage = null }) {
    super(`GroqProviderError (status=${status ?? "?"})`);
    this.name = "GroqProviderError";
    this.status = status ?? null;
    this.headers = headers ?? null;
    this.errorClass = errorClass ?? "Unknown";
    this.analysis = analyzeQuotaError({ status: this.status, headers: this.headers, errorClass: this.errorClass, hint });
    this.causeMessage = causeMessage;
  }
}

let client = null;

function getClient() {
  if (!isAiConfigured()) throw new AiUnavailableError("Classora AI n'est pas configuré côté serveur.");
  if (!client) {
    client = new Groq({
      apiKey: AI_CONFIG.apiKey,
      timeout: AI_CONFIG.requestTimeoutMs,
      // Pas de retry SDK : un 429 doit basculer immédiatement vers le modèle suivant.
      maxRetries: 0,
      dangerouslyAllowBrowser: false,
    });
  }
  return client;
}

/** Traduit une erreur Groq en erreur structurée sûre, sans fuite de secret. */
function toSafeError(error) {
  if (
    error instanceof AiAbortedError ||
    error instanceof APIUserAbortError ||
    error?.name === "AbortError" ||
    error?.code === "ABORT_ERR"
  ) {
    return new AiAbortedError();
  }
  if (error instanceof AiUnavailableError || error instanceof GroqProviderError) return error;

  const status = typeof error?.status === "number" ? error.status : undefined;
  const errorClass = error?.constructor?.name ?? "Erreur";
  const rawBodyMessage =
    typeof error?.error?.message === "string"
      ? error.error.message
      : typeof error?.message === "string"
        ? error.message
        : "";
  // On ne garde que des indicateurs génériques : jamais le texte du fournisseur.
  const hint = extractSafeErrorHint(rawBodyMessage);

  if (error instanceof AuthenticationError || error instanceof PermissionDeniedError) {
    logError("ai:groq", new Error("Authentification Groq refusée (vérifier GROQ_API_KEY)"));
  } else {
    // Ne journaliser que la classe et le statut HTTP, jamais le corps brut.
    logError("ai:groq", new Error(`${errorClass} (status=${status ?? "?"})`));
  }

  return new GroqProviderError({
    status,
    headers: error?.headers ?? null,
    errorClass,
    hint,
  });
}

/** Résout une entrée du registre à partir d'un id ou d'un objet modèle. */
export function resolveModel(model) {
  if (model && typeof model === "object" && model.id) return model;
  return (typeof model === "string" ? MODEL_BY_ID.get(model) : null) ?? PRIMARY_MODEL;
}

/**
 * Diffusion d'une complétion Groq pour un modèle du registre.
 * @param {object} params
 * @param {Array} params.messages - messages au format Chat Completions
 * @param {Array} [params.tools] - définitions d'outils (function calling)
 * @param {object|string} [params.model] - modèle du registre (défaut : prioritaire)
 * @param {AbortSignal} [params.signal] - annulation client / timeout serveur
 * @param {(event: object) => void} [params.onDelta] - texte progressif
 * @param {() => void} [params.onStreamStart] - premier chunk reçu (flux ouvert)
 * @param {(headers: Headers) => void} [params.onResponseHeaders] - en-têtes HTTP
 * @returns {Promise<{content: string, toolCalls: Array, finishReason: string|null, headers: Headers|null}>}
 */
export async function streamChatCompletion({
  messages,
  tools,
  model = PRIMARY_MODEL,
  signal,
  onDelta,
  onStreamStart,
  onResponseHeaders,
}) {
  const targetModel = resolveModel(model);
  let stream;
  let headers = null;

  try {
    const response = await getClient().chat.completions.create(
      {
        model: targetModel.id,
        messages,
        ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
        temperature: AI_CONFIG.temperature,
        top_p: AI_CONFIG.topP,
        max_completion_tokens: AI_CONFIG.maxTokens,
        ...(targetModel.supportsReasoningControls
          ? { reasoning_effort: AI_CONFIG.reasoningEffort, include_reasoning: false }
          : {}),
        stream: true,
        stream_options: { include_usage: false },
      },
      { signal, maxRetries: 0 },
    ).withResponse();
    stream = response.data;
    headers = response.response?.headers ?? null;
    onResponseHeaders?.(headers);
  } catch (error) {
    if (error instanceof AiUnavailableError) throw error; // configuration absente : message explicite
    throw toSafeError(error);
  }

  let content = "";
  let started = false;
  const toolCallsByIndex = new Map();
  let finishReason = null;

  try {
    for await (const chunk of stream) {
      if (signal?.aborted) throw new AiAbortedError();
      const choice = chunk?.choices?.[0];
      if (!choice) continue;
      if (!started) {
        started = true;
        onStreamStart?.();
      }
      const delta = choice.delta ?? {};

      // Les modèles gpt-oss émettent aussi un champ `reasoning` : volontairement
      // ignoré (jamais transmis au client ni persisté).
      if (typeof delta.content === "string" && delta.content) {
        content += delta.content;
        onDelta?.(delta.content);
      }
      for (const call of delta.tool_calls ?? []) {
        const index = call.index ?? 0;
        const acc = toolCallsByIndex.get(index) ?? { id: "", type: "function", function: { name: "", arguments: "" } };
        // Validation de type stricte : certains modèles alternatifs peuvent
        // émettre des fragments inattendus ; on n'accumule que des chaînes.
        if (typeof call.id === "string" && call.id) acc.id += call.id;
        if (typeof call.function?.name === "string" && call.function.name) acc.function.name += call.function.name;
        if (typeof call.function?.arguments === "string" && call.function.arguments) {
          acc.function.arguments += call.function.arguments;
        }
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
    headers,
  };
}
