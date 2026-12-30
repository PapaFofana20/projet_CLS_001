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
 * Classora AI — fournisseur Groq. La clé et le modèle vivent EXCLUSIVEMENT
 * côté serveur (Render > Environment) ; aucun VITE_GROQ_* n'existe côté front.
 */
export const GROQ_API_KEY = process.env.GROQ_API_KEY ?? "";
export const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
/** Modèle vision utilisé uniquement quand l'utilisateur joint une image (gpt-oss ne voit pas). */
export const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct";
