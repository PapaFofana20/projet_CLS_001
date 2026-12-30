// Configuration centralisée de Classora IA avec support uniques fournisseur CrowLLM.
// Modèles NVIDIA Nemotron gratuits disponibles sur CrowLLM.

/** Modèles NVIDIA Nemotron par défaut sur CrowLLM */
export const DEFAULT_CROWLLM_MODELS = Object.freeze({
  default: "nemotron-3.5-lightning-30b-a3b:free",
  reasoning: "nemotron-3-ultra-550b-a55b:free",
  vision: "nemotron-3.5-super-vl-120b-a12b:free",
  light: "nemotron-3.5-bolt-e4b:free",
});

/** Configuration du fournisseur principal (CrowLLM) */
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
  maxRetries: process.env.AI_MAX_RETRIES ?? 1,
});

/** Configuration globale de Classora IA */
export const AI_CONFIG = Object.freeze({
  /** Fournisseur principal */
  primaryProvider: PRIMARY_PROVIDER_CONFIG.name,
  /** Fallback activé (désactivé par défaut, car on n'utilise qu'un seul fournisseur) */
  fallbackEnabled: AI_FALLBACK_ENABLED !== "false",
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
  allowedRoles: Object.freeze(["directeur", "professeur", "instituteur", "eleve"]),
  /** Configuration fallback */
  fallback: Object.freeze({
    enabled: AI_FALLBACK_ENABLED !== "false",
    maxAttemptsPerProvider: 1,
    fallbackMessage: "Classora IA rencontre momentanément une forte demande. Veuillez réessayer dans quelques instants.",
  }),
});

/** Vrai si au moins un fournisseur est configuré */
export function isAiConfigured() {
  return Boolean(PRIMARY_PROVIDER_CONFIG.apiKey);
}

/** Vrai si le fournisseur principal est configuré */
export function isPrimaryConfigured() {
  return Boolean(PRIMARY_PROVIDER_CONFIG.apiKey);
}

/** Obtient la configuration d'un fournisseur par nom */
export function getProviderConfig(name) {
  switch (name) {
    case "crowllm":
      return PRIMARY_PROVIDER_CONFIG;
    default:
      return null;
  }
}
