// Configuration centralisée de Classora IA — CrowLLM primaire, Groq secondaire.
// Modèles NVIDIA Nemotron gratuits disponibles sur https://crowllm.com.

/** Modèles NVIDIA Nemotron par défaut sur CrowLLM */
export const DEFAULT_CROWLLM_MODELS = Object.freeze({
  default: "nemotron-3.5-lightning-30b-a3b:free",
  reasoning: "nemotron-3-ultra-550b-a55b:free",
  vision: "nemotron-3.5-super-vl-120b-a12b:free",
  light: "nemotron-3.5-bolt-e4b:free",
});

/** Modèles par défaut sur Groq (API compatible OpenAI) */
export const DEFAULT_GROQ_MODELS = Object.freeze({
  default: "llama-3.1-8b-instant",
  reasoning: "llama-3.3-70b-versatile",
  vision: "llama-3.2-11b-vision-preview",
  light: "gemma2-9b-it",
});

/** Configuration du fournisseur primaire (CrowLLM) */
export const PRIMARY_PROVIDER_CONFIG = Object.freeze({
  name: "crowllm",
  apiKey: process.env.CROWLLM_API_KEY,
  baseUrl: process.env.CROWLLM_BASE_URL || "https://crowllm.com/v1",
  defaultModel: process.env.CROWLLM_MODEL_DEFAULT || DEFAULT_CROWLLM_MODELS.default,
  reasoningModel: process.env.CROWLLM_MODEL_REASONING || DEFAULT_CROWLLM_MODELS.reasoning,
  visionModel: process.env.CROWLLM_MODEL_VISION || DEFAULT_CROWLLM_MODELS.vision,
  lightModel: process.env.CROWLLM_MODEL_LIGHT || DEFAULT_CROWLLM_MODELS.light,
  temperature: process.env.AI_TEMPERATURE ?? 0.5,
  topP: process.env.AI_TOP_P ?? 0.95,
  maxTokens: process.env.AI_MAX_TOKENS ?? 2048,
  requestTimeoutMs: process.env.AI_TIMEOUT_MS ?? 45000,
  maxRetries: process.env.AI_MAX_RETRIES ?? 2,
});

/** Configuration du fournisseur secondaire (Groq, fallback) */
export const SECONDARY_PROVIDER_CONFIG = Object.freeze({
  name: "groq",
  apiKey: process.env.GROQ_API_KEY,
  baseUrl: process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1",
  defaultModel: process.env.GROQ_MODEL_DEFAULT || DEFAULT_GROQ_MODELS.default,
  reasoningModel: process.env.GROQ_MODEL_REASONING || DEFAULT_GROQ_MODELS.reasoning,
  visionModel: process.env.GROQ_MODEL_VISION || DEFAULT_GROQ_MODELS.vision,
  lightModel: process.env.GROQ_MODEL_LIGHT || DEFAULT_GROQ_MODELS.light,
  temperature: process.env.AI_TEMPERATURE ?? 0.5,
  topP: process.env.AI_TOP_P ?? 0.95,
  maxTokens: process.env.AI_MAX_TOKENS ?? 2048,
  requestTimeoutMs: process.env.AI_TIMEOUT_MS ?? 45000,
  maxRetries: process.env.AI_MAX_RETRIES ?? 2,
});

/** Le bascule vers Groq est-il activé si CrowLLM échoue ? */
export const FALLBACK_ENABLED = true;

/** Configuration globale de Classora IA */
export const AI_CONFIG = Object.freeze({
  /** Fournisseur primaire */
  provider: PRIMARY_PROVIDER_CONFIG.name,
  /** Fournisseur secondaire (fallback) */
  secondaryProvider: SECONDARY_PROVIDER_CONFIG.name,
  /** Le fallback vers le fournisseur secondaire est activé */
  fallbackEnabled: FALLBACK_ENABLED,
  /** Modèles du fournisseur primaire (routage vision / raisonnement) */
  defaultModel: PRIMARY_PROVIDER_CONFIG.defaultModel,
  reasoningModel: PRIMARY_PROVIDER_CONFIG.reasoningModel,
  visionModel: PRIMARY_PROVIDER_CONFIG.visionModel,
  lightModel: PRIMARY_PROVIDER_CONFIG.lightModel,
  /** Pièces jointes par message, tailles maximales */
  attachments: Object.freeze({
    maxFiles: 4,
    maxImageDataUrlChars: 5_600_000,
    maxTextChars: 15_000,
  }),
  /** Température recommandée */
  temperature: PRIMARY_PROVIDER_CONFIG.temperature,
  topP: PRIMARY_PROVIDER_CONFIG.topP,
  /** Plafond de sortie par tour du modèle */
  maxTokens: PRIMARY_PROVIDER_CONFIG.maxTokens,
  /** Délai maximum d'un appel IA (démarrage + streaming) */
  requestTimeoutMs: PRIMARY_PROVIDER_CONFIG.requestTimeoutMs,
  /** Nombre maximal de tours d'outils pour une seule requête */
  maxToolTurns: 4,
  /** Nombre maximal de messages conservés en contexte (hors système) */
  maxContextMessages: 12,
  /** Longueur maximale d'un message utilisateur (caractères) */
  maxUserMessageChars: 4000,
  /** Longueur maximale d'un titre de conversation */
  maxTitleChars: 100,
  /** Limites de débit (fenêtre de 300 s, atomiques en base via sys_rate_limit) */
  rateLimits: Object.freeze({
    chat: { max: 20, windowSeconds: 300 },
    history: { max: 120, windowSeconds: 300 },
  }),
  /** Rôles autorisés à utiliser Classora AI */
  allowedRoles: Object.freeze(["directeur", "professeur", "instituteur", "eleve", "parent"]),
});

/** Vrai si le fournisseur CrowLLM est configuré (lecture dynamique de l'env). */
export function isPrimaryConfigured(env = process.env) {
  return Boolean((env.CROWLLM_API_KEY ?? "").trim());
}

/** Vrai si le fournisseur secondaire (Groq) est configuré. */
export function isSecondaryConfigured(env = process.env) {
  return Boolean((env.GROQ_API_KEY ?? "").trim());
}

/** Vrai si au moins un fournisseur IA est configuré (CrowLLM ou Groq). */
export function isAiConfigured(env = process.env) {
  return isPrimaryConfigured(env) || isSecondaryConfigured(env);
}

/** Obtient la configuration d'un fournisseur par nom. */
export function getProviderConfig(name) {
  if (name === "crowllm") return PRIMARY_PROVIDER_CONFIG;
  if (name === "groq") return SECONDARY_PROVIDER_CONFIG;
  return null;
}
