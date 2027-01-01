// Configuration de Classora IA — fournisseur unique CrowLLM (API compatible OpenAI).
//
// Il suffit de renseigner CROWLLM_API_KEY ; CROWLLM_BASE_URL et CROWLLM_MODEL
// sont optionnels. Seuls les modèles NVIDIA Nemotron sont autorisés.

/** URL de base officielle de CrowLLM. */
export const CROWLLM_DEFAULT_BASE_URL = "https://crowllm.com/v1";

/**
 * Catalogue NVIDIA gratuit vérifié sur GET https://crowllm.com/v1/models
 * (owned_by = Nvidia, identifiant suffixé `:free`).
 */
export const NVIDIA_FREE_MODELS = Object.freeze([
  "nemotron-3-ultra-550b-a55b:free",
  "nemotron-3-ultra-550b-a55b-uncensored:free",
  "nemotron-3.5-bolt-e4b:free",
  "nemotron-3.5-lightning-30b-a3b:free",
  "nemotron-3.5-lightning-30b-a3b-uncensored:free",
  "nemotron-3.5-super-vl-120b-a12b:free",
]);

/**
 * Modèles autorisés pour Classora IA : sous-ensemble du catalogue NVIDIA gratuit
 * réellement exploitable (les variantes `-uncensored` et le modèle `bolt`, qui
 * ne répond pas de façon fiable, sont exclus).
 */
export const NVIDIA_MODELS = Object.freeze({
  default: "nemotron-3.5-lightning-30b-a3b:free",
  lightning: "nemotron-3.5-lightning-30b-a3b:free",
  vision: "nemotron-3.5-super-vl-120b-a12b:free",
});

const ALLOWED_MODELS = new Set(Object.values(NVIDIA_MODELS));
const NVIDIA_FREE_SET = new Set(NVIDIA_FREE_MODELS);

const normalizeModelId = (model) =>
  typeof model === "string" ? model.trim().replace(/^nvidia\//i, "") : "";

/** Vrai si l'identifiant appartient au catalogue NVIDIA gratuit du fournisseur. */
export function isNvidiaModel(model) {
  return NVIDIA_FREE_SET.has(normalizeModelId(model));
}

/** Vrai si l'identifiant est un modèle NVIDIA gratuit autorisé pour Classora IA. */
export function isAllowedModel(model) {
  return ALLOWED_MODELS.has(normalizeModelId(model));
}

const envString = (value) => (typeof value === "string" ? value.trim() : "");

function envNumber(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** URL de base effective (CROWLLM_BASE_URL ou URL officielle CrowLLM). */
export function resolveBaseUrl(env = process.env) {
  return (envString(env.CROWLLM_BASE_URL) || CROWLLM_DEFAULT_BASE_URL).replace(/\/+$/, "");
}

/** Modèle principal : variable d'environnement si autorisée, sinon modèle NVIDIA par défaut. */
export function resolveModel(env = process.env) {
  const configured = envString(env.CROWLLM_MODEL) || envString(env.CROWLLM_MODEL_DEFAULT);
  return isAllowedModel(configured) ? normalizeModelId(configured) : NVIDIA_MODELS.default;
}

/** Réglages de génération relus depuis l'environnement à chaque appel. */
export function getAiSettings(env = process.env) {
  return {
    apiKey: envString(env.CROWLLM_API_KEY),
    baseUrl: resolveBaseUrl(env),
    model: resolveModel(env),
    temperature: envNumber(env.AI_TEMPERATURE, 0.5),
    topP: envNumber(env.AI_TOP_P, 0.95),
    maxTokens: envNumber(env.AI_MAX_TOKENS, 2048),
    requestTimeoutMs: envNumber(env.AI_TIMEOUT_MS, 45_000),
  };
}

/** Configuration globale de Classora IA (valeurs par défaut). */
export const AI_CONFIG = Object.freeze({
  baseUrl: CROWLLM_DEFAULT_BASE_URL,
  model: NVIDIA_MODELS.default,
  temperature: 0.5,
  topP: 0.95,
  maxTokens: 2048,
  requestTimeoutMs: 45_000,
  /** Pièces jointes par message, tailles maximales */
  attachments: Object.freeze({
    maxFiles: 4,
    maxImageDataUrlChars: 5_600_000,
    maxTextChars: 15_000,
  }),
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

/** Vrai si la clé API CrowLLM est configurée (lecture dynamique de l'env). */
export function isAiConfigured(env = process.env) {
  return Boolean(envString(env.CROWLLM_API_KEY));
}

/* ───────────────────────────────────────────────
   Groq — Transcription Whisper (fallback / repli serveur).
   Le service est actif dès que GROQ_API_KEY est définie (tier gratuit,
   modèle whisper-large-v3 — rapide et gratuit en quantity limitée).
   ─────────────────────────────────────────────-- */
export const GROQ_DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";

/** Vrai si la transcription Groq/Whisper est configurée (lecture dynamique de l'env). */
export function isTranscriptionConfigured(env = process.env) {
  return Boolean(envString(env.GROQ_API_KEY));
}

export function getTranscriptionSettings(env = process.env) {
  return {
    apiKey: envString(env.GROQ_API_KEY),
    baseUrl: (envString(env.GROQ_BASE_URL) || GROQ_DEFAULT_BASE_URL).replace(/\/+$/, ""),
    model: envString(env.GROQ_WHISPER_MODEL) || "whisper-large-v3",
  };
}
