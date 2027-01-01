/**
 * MFA/TOTP pour la console d'administration Classora.
 *
 * Flux :
 *   1. GET    /admin/mfa/status        — état MFA de l'agent connecté.
 *   2. POST   /admin/mfa/setup         — génère un secret TOTP, le stocke
 *                                        (non activé tant que non vérifié),
 *                                        retourne l'URI otpauth.
 *   3. POST   /admin/mfa/verify-setup  — vérifie le premier code, active le MFA.
 *   4. POST   /admin/mfa/verify        — 2ème facteur après mot de passe
 *                                        (pré-authentification via preAuthToken).
 *   5. POST   /admin/mfa/disable       — désactive le MFA (code TOTP requis).
 *
 * Toutes les routes exigent un agent admin authentifié et ACTIF, sauf
 * /admin/mfa/verify qui accepte un preAuthToken émis par /admin/login.
 */

import {
  requireAdminRole,
  auditAdmin,
  serviceClient,
  getAgentTotpSecret,
} from "../lib/authAdmin.js";
import { generateTOTPSecret, buildOTPAuthURI } from "../lib/totp.js";
import { verifyTotpForAgent } from "../lib/totpStore.js";
import { consumePreAuthSession, peekPreAuthSession } from "../lib/mfa-sessions.js";
import { encryptTOTPSecret } from "../lib/secretCrypto.js";

// Durée de vie d'une session MFA VÉRIFIÉE (après code TOTP). Elle doit être
// distincte du jeton de pré-authentification (5 min, cf. lib/mfa-sessions.js) :
// la valeur précédente réutilisait le TTL du pré-auth et imposait donc un
// nouveau mot de passe + TOTP toutes les 5 minutes.
const MFA_SESSION_TTL_MS = 8 * 60 * 60_000; // 8 heures
// Tentatives de code TOTP autorisées par agent (en plus de la limite par IP).
const VERIFY_MAX_PER_AGENT = 10;
const VERIFY_AGENT_WINDOW_SECONDS = 15 * 60;
import {
  badRequest,
  forbidden,
  notFound,
  ok,
  route,
  serverError,
  RATE_LIMIT_RE,
  unauthorized,
  logError,
} from "../lib/http.js";
import { enforceRateLimit, clientIp } from "../lib/rateLimit.js";
import { expectObject, requireString } from "../lib/validate.js";

/** Enregistre une session MFA vérifiée pour l'agent (utilisée par /admin/auth).
 *  Une seule session active par agent : on PURGE d'abord les lignes existantes
 *  (y compris expirées). Sans purge, un second login < 5 min insérait une 2e
 *  ligne pour le même agent et la lecture `.maybeSingle()` côté /admin/auth
 *  renvoyait PGRST116 (data=null) → console verrouillée en « Second facteur
 *  requis » jusqu'à expiration de toutes les lignes. */
async function markMFASessionVerified(svc, agentId) {
  const { error: purgeError } = await svc
    .from("admin_mfa_sessions")
    .delete()
    .eq("agent_id", agentId);
  if (purgeError) return { error: purgeError };
  return svc.from("admin_mfa_sessions").insert({
    agent_id: agentId,
    expires_at: new Date(Date.now() + MFA_SESSION_TTL_MS).toISOString(),
  });
}

/* ------------------------------------------------------------------ */
/* GET /admin/mfa/status                                            */
/* ------------------------------------------------------------------ */

async function handleStatus(svc, req, res) {
  const admin = await requireAdminRole(svc, req, res);
  if (!admin) return;
  const { agent } = admin;

  try {
    await enforceRateLimit(svc, `admin-mfa-status:${agent.authUserId}`, 30, 300);
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return ok(res, { error: e.message }, 429);
    throw e;
  }

  return ok(res, {
    mfaEnabled: agent.totpEnabled === true,
    mfaEnabledAt: agent.totpEnabledAt ?? null,
  });
}

/* ------------------------------------------------------------------ */
/* POST /admin/mfa/setup                                            */
/* ------------------------------------------------------------------ */

async function handleSetup(svc, req, res) {
  const admin = await requireAdminRole(svc, req, res);
  if (!admin) return;
  const { agent } = admin;

  try {
    await enforceRateLimit(svc, `admin-mfa-setup:${agent.authUserId}`, 5, 300);
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return ok(res, { error: e.message }, 429);
    throw e;
  }

  if (agent.totpEnabled === true) {
    return badRequest(res, "Le MFA est déjà activé pour ce compte.");
  }

  const secret = generateTOTPSecret();

  const { error } = await svc
    .from("admin_agents")
    .update({ totp_secret: encryptTOTPSecret(secret) })
    .eq("id", agent.id);
  if (error) {
    logError("admin-mfa-setup", error);
    return serverError(res);
  }

  return ok(res, {
    secret,
    otpauth: buildOTPAuthURI(secret, agent.email),
    mfaEnabled: false,
  });
}

/* ------------------------------------------------------------------ */
/* POST /admin/mfa/verify-setup                                     */
/* ------------------------------------------------------------------ */

async function handleVerifySetup(svc, req, res) {
  const admin = await requireAdminRole(svc, req, res);
  if (!admin) return;
  const { agent } = admin;

  try {
    await enforceRateLimit(svc, `admin-mfa-verify-setup:${agent.authUserId}`, 10, 300);
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return ok(res, { error: e.message }, 429);
    throw e;
  }

  const body = expectObject(req.body);
  const token = requireString(body, "token", "Le code TOTP", { min: 6, max: 6 });

  const totpSecret = await getAgentTotpSecret(svc, agent.id);
  if (!totpSecret) {
    return badRequest(res, "Aucun secret TOTP configuré. Lancez d'abord la configuration.");
  }

  if (!(await verifyTotpForAgent(svc, agent.id, totpSecret, token))) {
    await auditAdmin(svc, {
      actorId: agent.authUserId,
      actorRole: agent.role,
      action: "admin_mfa_setup_failed",
      entity: "admin_agents",
      entityId: agent.id,
      payload: { email: agent.email },
    });
    return badRequest(res, "Code TOTP invalide.");
  }

  const { error } = await svc
    .from("admin_agents")
    .update({ totp_enabled: true, totp_enabled_at: new Date().toISOString() })
    .eq("id", agent.id);
  if (error) {
    logError("admin-mfa-verify-setup", error);
    return serverError(res);
  }

  await auditAdmin(svc, {
    actorId: agent.authUserId,
    actorRole: agent.role,
    action: "admin_mfa_enabled",
    entity: "admin_agents",
    entityId: agent.id,
    payload: { email: agent.email },
  });

  return ok(res, { mfaEnabled: true, message: "MFA activé avec succès." });
}

/* ------------------------------------------------------------------ */
/* POST /admin/mfa/verify                                           */
/* ------------------------------------------------------------------ */

async function handleVerify(svc, req, res) {
  const body = expectObject(req.body);
  const preAuthToken = requireString(body, "preAuthToken", "Le jeton pré-authentifié", { min: 16 });
  const token = requireString(body, "token", "Le code TOTP", { min: 6, max: 6 });

  try {
    await enforceRateLimit(svc, `admin-mfa-verify:ip:${clientIp(req) ?? "sans-adresse"}`, 10, 300);
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return ok(res, { error: e.message }, 429);
    throw e;
  }

  const agentId = peekPreAuthSession(preAuthToken);
  if (!agentId) {
    return unauthorized(res, "Jeton pré-authentifié invalide ou expiré.");
  }

  // Compteur par AGENT en plus de la limite par IP : sans lui, la limite par IP
  // se contourne en distribuant les tentatives (2 codes valides sur 10^6 par
  // fenêtre de 30 s, jeton de pré-auth valable 5 min).
  try {
    await enforceRateLimit(svc, `admin-mfa-verify:agent:${agentId}`, VERIFY_MAX_PER_AGENT, VERIFY_AGENT_WINDOW_SECONDS);
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return ok(res, { error: e.message }, 429);
    throw e;
  }

  const { data: agent, error } = await svc
    .from("admin_agents")
    .select("id, totp_enabled, email, role, status, auth_user_id")
    .eq("id", agentId)
    .maybeSingle();
  if (error || !agent) {
    return unauthorized(res, "Agent introuvable.");
  }
  if (agent.status !== "ACTIF") {
    return forbidden(res, "Ce compte administratif n'est pas actif.");
  }
  if (agent.totp_enabled !== true) {
    return badRequest(res, "Le MFA n'est pas activé pour ce compte.");
  }

  const totpSecret = await getAgentTotpSecret(svc, agent.id);
  if (!totpSecret) {
    return badRequest(res, "Secret TOTP introuvable ou illisible.");
  }

  if (!(await verifyTotpForAgent(svc, agent.id, totpSecret, token))) {
    // Échec journalisé (comme verify-setup) : les tentatives de second
    // facteur sont un signal d'alerte, pas un simple « mauvais code ».
    await auditAdmin(svc, {
      actorId: agent.auth_user_id,
      actorRole: agent.role,
      action: "admin_mfa_verify_failed",
      entity: "admin_agents",
      entityId: agent.id,
      payload: { email: agent.email },
    });
    return badRequest(res, "Code TOTP invalide.");
  }

  // Code valide : le jeton pré-auth n'est consommé qu'ici (un échec TOTP
  // ne force pas un re-login complet). La consommation est atomique en base :
  // un jeton déjà utilisé sur une autre instance est refusé.
  if (!(await consumePreAuthSession(preAuthToken, svc))) {
    return unauthorized(res, "Jeton pré-authentifié déjà utilisé ou invalide.");
  }

  const { error: insertError } = await markMFASessionVerified(svc, agentId);
  if (insertError) {
    logError("admin-mfa-verify", insertError);
    return serverError(res);
  }

  return ok(res, {
    mfaVerified: true,
    email: agent.email,
    role: agent.role,
  });
}

/* ------------------------------------------------------------------ */
/* POST /admin/mfa/disable                                          */
/* ------------------------------------------------------------------ */

async function handleDisable(svc, req, res) {
  const admin = await requireAdminRole(svc, req, res);
  if (!admin) return;
  const { agent } = admin;

  try {
    await enforceRateLimit(svc, `admin-mfa-disable:${agent.authUserId}`, 5, 300);
  } catch (e) {
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return ok(res, { error: e.message }, 429);
    throw e;
  }

  const body = expectObject(req.body);
  const token = requireString(body, "token", "Le code TOTP", { min: 6, max: 6 });

  const totpSecret = await getAgentTotpSecret(svc, agent.id);
  if (!totpSecret || agent.totpEnabled !== true) {
    return badRequest(res, "Le MFA n'est pas activé pour ce compte.");
  }

  if (!(await verifyTotpForAgent(svc, agent.id, totpSecret, token))) {
    return badRequest(res, "Code TOTP invalide.");
  }

  const { error } = await svc
    .from("admin_agents")
    .update({ totp_secret: null, totp_enabled: false, totp_enabled_at: null })
    .eq("id", agent.id);
  if (error) {
    logError("admin-mfa-disable", error);
    return serverError(res);
  }

  await svc.from("admin_mfa_sessions").delete().eq("agent_id", agent.id);

  await auditAdmin(svc, {
    actorId: agent.authUserId,
    actorRole: agent.role,
    action: "admin_mfa_disabled",
    entity: "admin_agents",
    entityId: agent.id,
    payload: { email: agent.email },
  });

  return ok(res, { mfaEnabled: false, message: "MFA désactivé." });
}

// Aiguillage principal : /admin/mfa/* — distribue vers le handler MFA correspondant.
export default route(async (req, res) => {
  const svc = serviceClient();
  const path = req.path;
  const method = req.method;

  if (path === "/admin/mfa/status" && method === "GET") {
    return handleStatus(svc, req, res);
  }
  if (path === "/admin/mfa/setup" && method === "POST") {
    return handleSetup(svc, req, res);
  }
  if (path === "/admin/mfa/verify-setup" && method === "POST") {
    return handleVerifySetup(svc, req, res);
  }
  if (path === "/admin/mfa/verify" && method === "POST") {
    return handleVerify(svc, req, res);
  }
  if (path === "/admin/mfa/disable" && method === "POST") {
    return handleDisable(svc, req, res);
  }

  return notFound(res, "Endpoint MFA introuvable.");
});
