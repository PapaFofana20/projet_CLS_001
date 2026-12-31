// Socle partagé des fournisseurs IA à API compatible OpenAI (CrowLLM, Groq).
import OpenAI from "openai";
import {
  AiProviderError,
  AiUnavailableError,
  AiAbortedError,
  AiAuthenticationError,
  AiRateLimitError,
  AiModelNotFoundError,
  AiTimeoutError,
} from "./baseProvider.js";
import { createStreamSanitizer, stripReasoningBlocks, stripReasoningPatterns } from "./sanitize.js";

const DEFAULTS = Object.freeze({
  temperature: 0.5,
  topP: 0.95,
  maxTokens: 2048,
  requestTimeoutMs: 45000,
  maxRetries: 1,
});

export class OpenAICompatibleProvider {
  constructor({ name, label, envPrefix, baseUrl, models, ...config }) {
    const base = {
      name,
      baseUrl,
      defaultModel: models.default,
      reasoningModel: models.reasoning,
      visionModel: models.vision,
      lightModel: models.light,
      ...DEFAULTS,
    };
    const defined = Object.fromEntries(
      Object.entries(config).filter(([, value]) => value !== undefined && value !== null && value !== ""),
    );
    this.config = { ...base, ...defined };
    this.name = name;
    this.label = label;
    this.envPrefix = envPrefix;
  }

  getClient() {
    if (!this.config.apiKey) {
      throw new AiUnavailableError(`Clé API ${this.label} non configurée.`, this.name);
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

  async streamChatCompletion({ messages, tools, signal, onDelta, model, maxTokens }) {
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
          max_completion_tokens: maxTokens ?? this.config.maxTokens,
          stream: true,
          stream_options: { include_usage: false },
        },
        { signal, maxRetries: this.config.maxRetries }
      );
    } catch (error) {
      throw this.toProviderError(error);
    }

    let content = "";
    const sanitizer = createStreamSanitizer();
    const toolCallsByIndex = new Map();
    let finishReason = null;

    const deliver = (raw) => {
      const clean = sanitizer.push(raw);
      if (clean) {
        content += clean;
        onDelta?.(clean);
      }
    };

    try {
      for await (const chunk of stream) {
        if (signal?.aborted) throw new AiAbortedError();
        const choice = chunk?.choices?.[0];
        if (!choice) continue;
        const delta = choice.delta ?? {};

        // `reasoning`, `reasoning_content` et balises <think> restent côté serveur :
        // seuls les tokens de la réponse finale sont diffusés au client.
        if (typeof delta.content === "string" && delta.content) deliver(delta.content);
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
      const tail = sanitizer.flush();
      if (tail) {
        content += tail;
        onDelta?.(tail);
      }
    } catch (error) {
      if (error instanceof AiAbortedError) throw error;
      throw this.toProviderError(error);
    }

    return {
      content: stripReasoningPatterns(stripReasoningBlocks(content)),
      toolCalls: Array.from(toolCallsByIndex.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, call]) => call),
      finishReason,
    };
  }

  toProviderError(error) {
    const label = this.label;
    if (error?.name === "APIConnectionTimeoutError" || error?.code === "ETIMEDOUT" || error?.message?.includes("timeout")) {
      return new AiTimeoutError(`${label} met trop de temps à répondre.`, this.name);
    }
    if (error?.name === "APIUserAbortError" || error?.code === "ECONNABORTED") {
      return new AiAbortedError();
    }
    if (error?.status === 401 || error?.name === "AuthenticationError" || error?.code === "invalid_api_key") {
      return new AiAuthenticationError(`Authentification ${label} refusée (vérifier ${this.envPrefix}_API_KEY).`, this.name);
    }
    if (error?.status === 429 || error?.name === "RateLimitError" || error?.code === "rate_limit_exceeded") {
      return new AiRateLimitError(`${label} temporairement saturé.`, this.name);
    }
    if (error?.status === 404 || error?.code === "model_not_found") {
      return new AiModelNotFoundError(`Modèle ${label} non disponible.`, this.name);
    }
    if (error?.status >= 500 && error?.status <= 504) {
      return new AiUnavailableError(`${label} indisponible (erreur serveur).`, this.name);
    }
    if (error?.status === 400) {
      return new AiProviderError(`Requête invalide pour ${label}.`, { status: 400, code: "BAD_REQUEST", retryable: false, provider: this.name });
    }

    const status = error?.status ?? "?";
    const detail = error?.error?.code ?? error?.code ?? "";
    const detailMsg = error?.error?.message ?? error?.message ?? String(error ?? "");
    const sanitizedMsg = detailMsg.slice(0, 200);

    console.error(`[ai:${this.name}] ${error?.constructor?.name ?? "Erreur"} (status=${status}${detail ? ` code=${detail}` : ""}) : ${sanitizedMsg}`);

    return new AiUnavailableError(`${label} momentanément indisponible.`, this.name);
  }
}

/** Variable d'environnement absente ou vide (null, chaîne blanche). */
const isBlank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

/** Nombre lu depuis l'environnement (toujours une chaîne) ; `undefined` si absent ou invalide. */
function envNumber(value) {
  if (isBlank(value)) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Construit un fournisseur depuis les variables d'environnement préfixées.
 *
 * Les variables absentes sont OMISES et non transmises à `undefined` : l'opérateur
 * spread du constructeur les recopierait sinon par-dessus les valeurs par défaut
 * du fournisseur (un `baseUrl` à undefined redirigeait les requêtes vers
 * api.openai.com avec la clé CrowLLM/Groq → 401).
 * Les paramètres numériques sont convertis : une chaîne "0.5" sérialisée telle
 * quelle en JSON est rejetée par l'API (400 invalid_request).
 */
export function createProviderFromEnv(ProviderClass, envConfig = {}, envPrefix) {
  const raw = {
    apiKey: envConfig[`${envPrefix}_API_KEY`],
    baseUrl: envConfig[`${envPrefix}_BASE_URL`],
    defaultModel: envConfig[`${envPrefix}_MODEL_DEFAULT`],
    reasoningModel: envConfig[`${envPrefix}_MODEL_REASONING`],
    visionModel: envConfig[`${envPrefix}_MODEL_VISION`],
    lightModel: envConfig[`${envPrefix}_MODEL_LIGHT`],
    temperature: envNumber(envConfig.AI_TEMPERATURE),
    topP: envNumber(envConfig.AI_TOP_P),
    maxTokens: envNumber(envConfig.AI_MAX_TOKENS),
    requestTimeoutMs: envNumber(envConfig.AI_TIMEOUT_MS),
    maxRetries: envNumber(envConfig.AI_MAX_RETRIES),
  };
  const config = Object.fromEntries(Object.entries(raw).filter(([, value]) => !isBlank(value)));
  return new ProviderClass(config);
}
