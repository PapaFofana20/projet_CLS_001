/**
 * Configuration serveur (variables d'environnement — Render > Environment).
 * AUCUNE clé secrète côté navigateur : SUPABASE_SERVICE_ROLE_KEY ne vit
 * que sur Render.
 */

const parsedPort = Number(process.env.PORT ?? 3000);
/** PORT valide (app.listen(NaN) échouerait de façon obscure). */
export const PORT = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 3000;

/** URL publique du projet Supabase, ex. https://xxxx.supabase.co */
export const SUPABASE_URL = process.env.SUPABASE_URL ?? "";

/** Clé service_role — JAMAIS exposée au navigateur. */
export const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/**
 * Clé anon publique (optionnelle côté serveur) : utilisée comme `apikey` par
 * les clients PostgREST portant le JWT utilisateur (IA) afin de ne pas
 * transporter la clé service_role dans une requête scopée. Fallback : SERVICE_KEY.
 */
export const ANON_KEY = process.env.SUPABASE_ANON_KEY ?? "";

/**
 * Clé dédiée au chiffrement AES-256-GCM des secrets TOTP au repos.
 * Fallback sur SERVICE_KEY (dérivé en SHA-256) pour compatibilité avec les
 * déploiements existants. Rotation : changer cette valeur rend les secrets
 * déjà chiffrés illisibles — prévoir une migration (déchiffrement avec
 * l'ancienne clé puis ré-chiffrement) avant toute rotation en production.
 */
export const TOTP_ENCRYPTION_KEY = process.env.TOTP_ENCRYPTION_KEY ?? "";

/**
 * Secret HMAC signant les jetons de pré-authentification MFA (après mot de
 * passe, avant code TOTP). OBLIGATOIRE : le serveur refuse de démarrer s'il
 * est absent (aucune dérivation depuis SERVICE_KEY, pour ne pas lier le second
 * facteur à une clé de périmètre plus large). Le fournir aussi aux tests.
 */
export const MFA_PREAUTH_SECRET = process.env.MFA_PREAUTH_SECRET ?? "";

/**
 * Origine du front autorisée en CORS, ex. https://classora.onrender.com.
 * Plusieurs origines : séparées par des virgules.
 */
export const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN ?? "";

/**
 * Classora AI — fournisseur CrowLLM. La clé et le modèle vivent EXCLUSIVEMENT
 * côté serveur (Render > Environment) ; aucun VITE_CROWLLM_* n'existe côté front.
 */
export const PRIMARY_PROVIDER_CONFIG = Object.freeze({
  name: "crowllm",
  apiKey: process.env.CROWLLM_API_KEY,
  baseUrl: process.env.CROWLLM_BASE_URL || "https://crowllm.com/v1",
  defaultModel: process.env.CROWLLM_MODEL_DEFAULT || "nemotron-3.5-lightning-30b-a3b:free",
  reasoningModel: process.env.CROWLLM_MODEL_REASONING || "nemotron-3-ultra-550b-a55b:free",
  visionModel: process.env.CROWLLM_MODEL_VISION || "nemotron-3.5-super-vl-120b-a12b:a12b:free",
  lightModel: process.env.CROWLLM_MODEL_LIGHT || "nemotron-3.5-bolt-e4b:free",
  temperature: process.env.AI_TEMPERATURE ?? 0.5,
  topP: process.env.AI_TOP_P ?? 0.95,
  maxTokens: process.env.AI_MAX_TOKENS ?? 2048,
  requestTimeoutMs: process.env.AI_TIMEOUT_MS ?? 45000,
  maxRetries: process.env.AI_MAX_RETRIES ?? 1,
});
