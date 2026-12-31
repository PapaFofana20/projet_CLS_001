// Client unique de Classora IA : API CrowLLM officielle (compatible OpenAI),
// en streaming SSE via fetch natif. Aucun autre fournisseur, aucun fallback.
//
// La clé CROWLLM_API_KEY et CROWLLM_BASE_URL suffisent : le modèle est un modèle
// NVIDIA Nemotron (CROWLLM_MODEL, sinon celui par défaut).

import { getAiSettings, isAllowedModel, getTranscriptionSettings, isTranscriptionConfigured } from "./aiConfig.js";
import {
  AiUnavailableError,
  AiAbortedError,
  AiAuthenticationError,
  AiRateLimitError,
  AiModelNotFoundError,
  AiTimeoutError,
} from "./baseProvider.js";
import { createStreamSanitizer, stripReasoningBlocks } from "./sanitize.js";

/** Erreur HTTP du fournisseur, jamais exposée telle quelle à l'utilisateur. */
function httpError(status) {
  if (status === 401 || status === 403) {
    return new AiAuthenticationError("Authentification CrowLLM refusée (vérifier CROWLLM_API_KEY).");
  }
  if (status === 429) return new AiRateLimitError("CrowLLM temporairement saturé.");
  if (status === 404) return new AiModelNotFoundError("Modèle CrowLLM non disponible.");
  return new AiUnavailableError(`CrowLLM indisponible (HTTP ${status}).`);
}

/**
 * Diffuse une complétion en streaming.
 * Retourne { content, toolCalls, finishReason } ; `content` contient uniquement
 * le texte final (les tokens de raisonnement sont ignorés et filtrés).
 */
export async function streamChatCompletion({ messages, tools, signal, onDelta, model, maxTokens }) {
  const settings = getAiSettings();
  if (!settings.apiKey) {
    throw new AiUnavailableError("Classora IA n'est pas configuré (CROWLLM_API_KEY absente).");
  }

  // Seuls les modèles NVIDIA gratuits autorisés sont envoyés, quel que soit
  // l'identifiant demandé par l'appelant.
  const targetModel = isAllowedModel(model) ? model.trim().replace(/^nvidia\//i, "") : settings.model;
  const payload = {
    model: targetModel,
    messages,
    stream: true,
    temperature: settings.temperature,
    top_p: settings.topP,
    max_tokens: maxTokens ?? settings.maxTokens,
    ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
  };

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, settings.requestTimeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new AiAbortedError();
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    let response;
    try {
      response = await fetch(`${settings.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${settings.apiKey}`,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (error) {
      if (signal?.aborted) throw new AiAbortedError();
      if (timedOut) throw new AiTimeoutError("Classora IA met trop de temps à répondre.");
      throw new AiUnavailableError("Classora IA est momentanément indisponible.");
    }

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      const error = httpError(response.status);
      const detail = bodyText.replace(/\s+/g, " ").trim().slice(0, 200);
      console.error(`[ai:crowllm] HTTP ${response.status}${detail ? ` : ${detail}` : ""}`);
      throw error;
    }

    const sanitizer = createStreamSanitizer();
    const toolCallsByIndex = new Map();
    let content = "";
    let finishReason = null;

    const handleLine = (rawLine) => {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) return;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") return;

      let chunk;
      try {
        chunk = JSON.parse(data);
      } catch {
        return;
      }
      const choice = chunk?.choices?.[0];
      if (!choice) return;
      const delta = choice.delta ?? {};

      // Seul le texte final est diffusé : `reasoning_content` reste côté serveur.
      if (typeof delta.content === "string" && delta.content) {
        const clean = sanitizer.push(delta.content);
        if (clean) {
          content += clean;
          onDelta?.(clean);
        }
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
    };

    try {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline;
        while ((newline = buffer.indexOf("\n")) !== -1) {
          handleLine(buffer.slice(0, newline));
          buffer = buffer.slice(newline + 1);
        }
      }
      if (buffer) handleLine(buffer);
      const tail = sanitizer.flush();
      if (tail) {
        content += tail;
        onDelta?.(tail);
      }
    } catch (error) {
      if (error instanceof AiAbortedError) throw error;
      if (signal?.aborted) throw new AiAbortedError();
      if (timedOut) throw new AiTimeoutError("Classora IA met trop de temps à répondre.");
      throw new AiUnavailableError("Classora IA est momentanément indisponible.");
    }

    return {
      content: stripReasoningBlocks(content),
      toolCalls: Array.from(toolCallsByIndex.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, call]) => call),
      finishReason,
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Transcription d'un enregistrement vocal via l'API Groq Whisper
 * (fallback serveur de la dictée navigateur, active si GROQ_API_KEY est définie).
 * Reçoit une data URL audio, renvoie le texte reconnu.
 */
export async function transcribeAudio(dataUrl) {
  const settings = getTranscriptionSettings();
  if (!isTranscriptionConfigured()) {
    throw new AiUnavailableError("Transcription serveur indisponible. Utilisez Chrome ou Edge pour dicter votre requête.");
  }

  // Data URL → Blob (le serveur reçoit un audio en base64, jamais de chemin local).
  const match = /^data:([^;]+);base64,(.+)$/s.exec(String(dataUrl || ""));
  if (!match) {
    throw new AiUnavailableError("Fichier audio invalide (data URL attendue).");
  }
  const [, mime, b64] = match;
  const binary = Buffer.from(b64, "base64");
  const file = new Blob([new Uint8Array(binary)], { type: mime });
  const form = new FormData();
  form.append("model", settings.model);
  form.append("file", file, `voix.${mime.includes("mp4") ? "m4a" : "webm"}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(`${settings.baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${settings.apiKey}` },
      body: form,
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new AiAuthenticationError("Authentification Groq refusée (vérifier GROQ_API_KEY).");
      }
      if (response.status === 429) throw new AiRateLimitError("Groq temporairement saturé.");
      throw new AiUnavailableError(`Transcription Groq indisponible (HTTP ${response.status}).`);
    }
    const payload = await response.json();
    return typeof payload.text === "string" ? payload.text.trim() : "";
  } catch (error) {
    if (error instanceof AiAbortedError) throw error;
    if (error instanceof AiAuthenticationError) throw error;
    if (error instanceof AiRateLimitError) throw error;
    throw new AiUnavailableError("La transcription vocale serveur est momentanément indisponible.");
  } finally {
    clearTimeout(timer);
  }
}
