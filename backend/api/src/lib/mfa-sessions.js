/**
 * Sessions pré-authentifiées MFA (après mot de passe, avant validation TOTP).
 *
 * Le jeton est STATELESS : payload { agentId, exp, nonce } encodé en base64url
 * et signé en HMAC-SHA256 avec MFA_PREAUTH_SECRET (ou SERVICE_KEY dérivé en
 * SHA-256 pour compatibilité). Il survit à un redémarrage et reste valide
 * derrière plusieurs instances.
 *
 * Le anti-replay n'est PLUS une Map locale : le nonce est consommé
 * atomiquement par la RPC Postgres `consume_mfa_nonce` (migration 59).
 * Ainsi, un jeton utilisé sur une instance ne peut pas être rejoué sur une
 * autre. En cas d'erreur base on échoue fermé (return null).
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { MFA_PREAUTH_SECRET } from "../config.js";
import { logError } from "./http.js";

const PRE_AUTH_TTL_MS = 5 * 60_000; // 5 minutes

/** Clé HMAC dédiée. MFA_PREAUTH_SECRET est OBLIGATOIRE : aucune dérivation
 * depuis SERVICE_KEY n'est tolérée, car cela lierait indûment la sécurité du
 * second facteur à une clé de périmètre plus large. */
const SIGNING_KEY = (() => {
  if (!MFA_PREAUTH_SECRET) {
    throw new Error(
      "Configuration serveur incomplète : MFA_PREAUTH_SECRET est obligatoire (jamais de dérivation depuis SERVICE_KEY).",
    );
  }
  return MFA_PREAUTH_SECRET;
})();

function signature(payloadB64) {
  return createHmac("sha256", SIGNING_KEY).update(payloadB64).digest("hex");
}

/** Vérifie signature et expiration. Retourne le payload ou null. */
function readSession(token) {
  if (!SIGNING_KEY || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expected = Buffer.from(signature(payloadB64), "hex");
  const provided = Buffer.from(sig, "hex");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!payload || typeof payload.agentId !== "string" || typeof payload.nonce !== "string" || typeof payload.exp !== "number") {
    return null;
  }
  if (payload.exp <= Date.now()) return null;
  return payload;
}

/** Crée une session pré-authentifiée pour un agent. Retourne le token signé. */
export function createPreAuthSession(agentId) {
  if (!SIGNING_KEY) throw new Error("Configuration serveur incomplète (MFA_PREAUTH_SECRET ou service_role).");
  if (typeof agentId !== "string" || !agentId) return "";
  const payload = {
    agentId,
    exp: Date.now() + PRE_AUTH_TTL_MS,
    nonce: randomBytes(16).toString("hex"),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${payloadB64}.${signature(payloadB64)}`;
}

/**
 * Lit un token SANS le consommer (vérifier le code TOTP avant de détruire le
 * jeton : un code erroné ne doit pas forcer un re-login complet).
 * La consommation réelle, atomique, est faite par consumePreAuthSession().
 */
export function peekPreAuthSession(token) {
  const payload = readSession(token);
  return payload ? payload.agentId : null;
}

/**
 * Consomme DÉFINITIVEMENT un token via RPC atomique.
 * Retourne l'agentId si le jeton était valide et pas encore utilisé, sinon null.
 */
export async function consumePreAuthSession(token, svc) {
  const payload = readSession(token);
  if (!payload) return null;
  let data;
  let error;
  try {
    ({ data, error } = await svc.rpc("consume_mfa_nonce", {
      p_nonce: payload.nonce,
      p_agent_id: payload.agentId,
      p_expires_at: new Date(payload.exp).toISOString(),
    }));
  } catch (e) {
    logError("mfa-nonce", e);
    return null;
  }
  if (error) {
    logError("mfa-nonce", error);
    return null;
  }
  return data === true ? payload.agentId : null;
}
