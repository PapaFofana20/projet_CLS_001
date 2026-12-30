// Fournisseur CrowLLM — API compatible OpenAI.
// Modèles NVIDIA Nemotron gratuits disponibles sur CrowLLM.

import OpenAI from "openai";
import { AiProviderError, AiUnavailableError, AiAbortedError, AiAuthenticationError, AiRateLimitError, AiModelNotFoundError, AiTimeoutError } from "./baseProvider.js";

const CROWLLM_MODELS = Object.freeze({
  default: "nemotron-3.5-lightning-30b-a3b:free",
  reasoning: "nemotron-3-ultra-550b-a55b:free",
  vision: "nemotron-3.5-super-vl-120b-a12b:free",
  light: "nemotron-3.5-bolt-e4b:free",
});

export class CrowllmProvider {
  constructor(config) {
    const mergedConfig = {
      name: "crowllm",
      baseUrl: "https://crowllm.com/v1",
      defaultModel: CROWLLM_MODELS.default,
      reasoningModel: CROWLLM_MODELS.reasoning,
      visionModel: CROWLLM_MODELS.vision,
      lightModel: CROWLLM_MODELS.light,
      temperature: 0.5,
      topP: 0.95,
      maxTokens: 2048,
      requestTimeoutMs: 45000,
      maxRetries: 1,
      ...config,
    };
    this.config = mergedConfig;
    this.name = "crowllm";
  }

  getClient() {
    if (!this.config.apiKey) {
      throw new AiUnavailableError("Clé API CrowLLM non configurée.", this.name);
    }
    if (!this.client) {
      this.client = new OpenAI({
        apiKey: this.config.apiKey,
        baseURL: this.config.baseUrl,
        timeout: this.config.requestTimeoutMs,
        maxRetries: this.config.maxRetries,
        dangerouslyAllowBrowser: false,
      });
    }
    return this.client;
  }

  async streamChatCompletion({ messages, tools, signal, onDelta, model }) {
    const client = this.getClient();
    const targetModel = model || this.config.defaultModel;

    let stream;
    try {
      stream = await client.chat.completions.create(
        {
          model: targetModel,
          messages,
          ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
          temperature: this.config.temperature,
          top_p: this.config.topP,
          max_completion_tokens: this.config.maxTokens,
          stream: true,
          stream_options: { include_usage: false },
        },
        { signal, maxRetries: this.config.maxRetries }
      );
    } catch (error) {
      throw this.toProviderError(error);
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
      if (error instanceof AiAbortedError) throw error;
      throw this.toProviderError(error);
    }

    return {
      content,
      toolCalls: Array.from(toolCallsByIndex.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, call]) => call),
      finishReason
    };
  }

  async transcribeAudio({ buffer, filename, mimeType }) {
    const client = this.getClient();
    try {
      const file = new File([buffer], filename, { type: mimeType });
      const result = await client.audio.transcriptions.create({
        file,
        model: "whisper-large-v3-turbo",
        language: "fr",
        response_format: "json",
      });
      return typeof result?.text === "string" ? result.text.trim() : "";
    } catch (error) {
      throw this.toProviderError(error);
    }
  }

  toProviderError(error) {
    if (error?.name === "APIConnectionTimeoutError" || error?.code === "ETIMEDOUT" || error?.message?.includes("timeout")) {
      return new AiTimeoutError("CrowLLM met trop de temps à répondre.", this.name);
    }
    if (error?.name === "APIUserAbortError" || error?.code === "ECONNABORTED") {
      return new AiAbortedError();
    }
    if (error?.status === 401 || error?.name === "AuthenticationError" || error?.code === "invalid_api_key") {
      return new AiAuthenticationError("Authentification CrowLLM refusée (vérifier CROWLLM_API_KEY).", this.name);
    }
    if (error?.status === 429 || error?.name === "RateLimitError" || error?.code === "rate_limit_exceeded") {
      return new AiRateLimitError("CrowLLM temporairement saturé.", this.name);
    }
    if (error?.status === 404 || error?.code === "model_not_found") {
      return new AiModelNotFoundError("Modèle CrowLLM non disponible.", this.name);
    }
    if (error?.status >= 500 && error?.status <= 504) {
      return new AiUnavailableError("CrowLLM indisponible (erreur serveur).", this.name);
    }
    if (error?.status === 400) {
      return new AiProviderError("Requête invalide pour CrowLLM.", { status: 400, code: "BAD_REQUEST", retryable: false, provider: this.name });
    }

    const status = error?.status ?? "?";
    const detail = error?.error?.code ?? error?.code ?? "";
    const detailMsg = error?.error?.message ?? error?.message ?? String(error ?? "");
    const sanitizedMsg = detailMsg.slice(0, 200);

    console.error(`[ai:crowllm] ${error?.constructor?.name ?? "Erreur"} (status=${status}${detail ? ` code=${detail}` : ""}) : ${sanitizedMsg}`);

    return new AiUnavailableError("CrowLLM momentanément indisponible.", this.name);
  }
}

/**
 * Fabrique pour créer une instance CrowLLM
 */
export function createCrowllmProvider(envConfig = {}) {
  return new CrowllmProvider({
    apiKey: envConfig.CROWLLM_API_KEY,
    baseUrl: envConfig.CROWLLM_BASE_URL,
    defaultModel: envConfig.CROWLLM_MODEL_DEFAULT,
    reasoningModel: envConfig.CROWLLM_MODEL_REASONING,
    visionModel: envConfig.CROWLLM_MODEL_VISION,
    lightModel: envConfig.CROWLLM_MODEL_LIGHT,
    temperature: envConfig.AI_TEMPERATURE,
    topP: envConfig.AI_TOP_P,
    maxTokens: envConfig.AI_MAX_TOKENS,
    requestTimeoutMs: envConfig.AI_TIMEOUT_MS,
    maxRetries: envConfig.AI_MAX_RETRIES,
  });
}

// Exportations utilisées par les routes AI (imports de named exports)
export const streamChatCompletion = async ({ messages, tools, signal, onDelta, model }) => {
  const provider = new CrowllmProvider({
    apiKey: process.env.CROWLLM_API_KEY,
    baseUrl: process.env.CROWLLM_BASE_URL,
  });
  return provider.streamChatCompletion({ messages, tools, signal, onDelta, model });
};

export const transcribeAudio = async ({ buffer, filename, mimeType }) => {
  const provider = new CrowllmProvider({
    apiKey: process.env.CROWLLM_API_KEY,
    baseUrl: process.env.CROWLLM_BASE_URL,
  });
  return provider.transcribeAudio({ buffer, filename, mimeType });
};

// Exportations d'erreurs utilisées par les routes AI
export {
  AiAbortedError,
  AiUnavailableError,
};
