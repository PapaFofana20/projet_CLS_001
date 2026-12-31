// Fournisseur Groq — API compatible OpenAI.
// Modèles disponibles sur https://console.groq.com (fallback de CrowLLM).

import OpenAI from "openai";
import { AiProviderError, AiUnavailableError, AiAbortedError, AiAuthenticationError, AiRateLimitError, AiModelNotFoundError, AiTimeoutError } from "./baseProvider.js";

const GROQ_MODELS = Object.freeze({
  default: "llama-3.1-8b-instant",
  reasoning: "llama-3.3-70b-versatile",
  vision: "llama-3.2-11b-vision-preview",
  light: "gemma2-9b-it",
});

export class GroqProvider {
  constructor(config = {}) {
    const baseConfig = {
      name: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      defaultModel: GROQ_MODELS.default,
      reasoningModel: GROQ_MODELS.reasoning,
      visionModel: GROQ_MODELS.vision,
      lightModel: GROQ_MODELS.light,
      temperature: 0.5,
      topP: 0.95,
      maxTokens: 2048,
      requestTimeoutMs: 45000,
      maxRetries: 1,
    };
    const defined = Object.fromEntries(
      Object.entries(config).filter(([, value]) => value !== undefined && value !== null && value !== ""),
    );
    this.config = { ...baseConfig, ...defined };
    this.name = "groq";
  }

  getClient() {
    if (!this.config.apiKey) {
      throw new AiUnavailableError("Clé API Groq non configurée.", this.name);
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

  toProviderError(error) {
    if (error?.name === "APIConnectionTimeoutError" || error?.code === "ETIMEDOUT" || error?.message?.includes("timeout")) {
      return new AiTimeoutError("Groq met trop de temps à répondre.", this.name);
    }
    if (error?.name === "APIUserAbortError" || error?.code === "ECONNABORTED") {
      return new AiAbortedError();
    }
    if (error?.status === 401 || error?.name === "AuthenticationError" || error?.code === "invalid_api_key") {
      return new AiAuthenticationError("Authentification Groq refusée (vérifier GROQ_API_KEY).", this.name);
    }
    if (error?.status === 429 || error?.name === "RateLimitError" || error?.code === "rate_limit_exceeded") {
      return new AiRateLimitError("Groq temporairement saturé.", this.name);
    }
    if (error?.status === 404 || error?.code === "model_not_found") {
      return new AiModelNotFoundError("Modèle Groq non disponible.", this.name);
    }
    if (error?.status >= 500 && error?.status <= 504) {
      return new AiUnavailableError("Groq indisponible (erreur serveur).", this.name);
    }
    if (error?.status === 400) {
      return new AiProviderError("Requête invalide pour Groq.", { status: 400, code: "BAD_REQUEST", retryable: false, provider: this.name });
    }

    const status = error?.status ?? "?";
    const detail = error?.error?.code ?? error?.code ?? "";
    const detailMsg = error?.error?.message ?? error?.message ?? String(error ?? "");
    const sanitizedMsg = detailMsg.slice(0, 200);

    console.error(`[ai:groq] ${error?.constructor?.name ?? "Erreur"} (status=${status}${detail ? ` code=${detail}` : ""}) : ${sanitizedMsg}`);

    return new AiUnavailableError("Groq momentanément indisponible.", this.name);
  }
}

/** Fabrique pour créer une instance Groq */
export function createGroqProvider(envConfig = {}) {
  return new GroqProvider({
    apiKey: envConfig.GROQ_API_KEY,
    baseUrl: envConfig.GROQ_BASE_URL,
    defaultModel: envConfig.GROQ_MODEL_DEFAULT,
    reasoningModel: envConfig.GROQ_MODEL_REASONING,
    visionModel: envConfig.GROQ_MODEL_VISION,
    lightModel: envConfig.GROQ_MODEL_LIGHT,
    temperature: envConfig.AI_TEMPERATURE,
    topP: envConfig.AI_TOP_P,
    maxTokens: envConfig.AI_MAX_TOKENS,
    requestTimeoutMs: envConfig.AI_TIMEOUT_MS,
    maxRetries: envConfig.AI_MAX_RETRIES,
  });
}

// Exportations utilisées par les routes AI (imports de named exports)
export const streamChatCompletion = async ({ messages, tools, signal, onDelta, model }) => {
  const provider = createGroqProvider(process.env);
  return provider.streamChatCompletion({ messages, tools, signal, onDelta, model });
};

// Exportations d'erreurs utilisées par les routes AI
export {
  AiAbortedError,
  AiUnavailableError,
};
