// Authentification et autorisation des agents administratifs Classora.
// L'identité vient du profil admin_agents (table séparée de profiles),
// jamais du client. Seul un agent ACTIF peut accéder aux routes admin.

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SERVICE_KEY } from "../config.js";
import { unauthorized, forbidden, ok, logError } from "./http.js";
import { notifyAlert } from "./metrics.js";
import { decryptTOTPSecret } from "./secretCrypto.js";

/**
 * Chemins qui doivent rester accessibles sans session MFA : ils servent
 * précisément à s'authentifier (mot de passe, second facteur) ou à révoquer
 * le MFA. /admin/mfa/disable est volontairement inclus pour permettre la
 * révocation même quand le second facteur n'est plus utilisable.
 */
const MFA_EXEMPT_PATHS = new Set([
  "/admin/login",
  "/admin/mfa/status",
  "/admin/mfa/setup",
  "/admin/mfa/verify-setup",
  "/admin/mfa/verify",
  "/admin/mfa/disable",
  "/admin/auth",
]);

/** Client service_role pour les routes admin. Entrée : options. Sortie : client Supabase.
 *  Instance unique par schéma (même principe que lib/auth.js) : `createClient`
 *  était appelé à CHAQUE requête admin (nouveau client GoTrue + état à chaque appel). */
const _svcBySchema = new Map();
export function serviceClient(options = {}) {
  if (!SERVICE_KEY) {
    throw new Error("Configuration serveur incomplète (SUPABASE_SERVICE_ROLE_KEY).");
  }
  const schema = options.dbSchema ?? "public";
  if (!_svcBySchema.has(schema)) {
    _svcBySchema.set(
      schema,
      createClient(SUPABASE_URL, SERVICE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        db: { schema },
      }),
    );
  }
  return _svcBySchema.get(schema);
}

/** Vérifie le JWT d'un agent admin auprès de Supabase Auth. Entrée : svc, req. Sortie : utilisateur ou null. */
export async function getAuthenticatedUser(svc, req) {
  const jwt = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data, error } = await svc.auth.getUser(jwt);
  if (error || !data?.user) return null;
  return data.user;
}

/**
 * Récupère le profil admin_agent de l'appelant.
 * Renvoie { caller, agent } ou null si aucun profil admin.
 *
 * Le secret TOTP n'est PAS sélectionné ici : il n'est récupéré que dans
 * les routes MFA qui en ont réellement besoin (évite d'exposer le secret
 * chiffré en mémoire pour toutes les requêtes admin).
 */
export async function getCallerAdminAgent(svc, req) {
  const user = await getAuthenticatedUser(svc, req);
  if (!user) return null;

  const { data: agent, error } = await svc
    .from("admin_agents")
    .select("id, matricule, role, status, first_name, last_name, email, phone, auth_user_id, totp_enabled, totp_enabled_at, created_at")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (error || !agent) return null;

  return {
    caller: {
      id: agent.auth_user_id,
      email: agent.email,
      schoolId: null,
      role: agent.role,
      status: agent.status,
      teacherId: null,
      parentId: null,
      studentId: null,
      mustChangePassword: false,
      appMetadata: { role: agent.role, school_id: null },
    },
    agent: {
      id: agent.id,
      matricule: agent.matricule,
      role: agent.role,
      status: agent.status,
      firstName: agent.first_name,
      lastName: agent.last_name,
      email: agent.email,
      phone: agent.phone,
      authUserId: agent.auth_user_id,
      totpEnabled: agent.totp_enabled === true,
      totpEnabledAt: agent.totp_enabled_at ?? null,
      createdAt: agent.created_at,
    },
  };
}

/** Récupère le secret TOTP déchiffré d'un agent (uniquement routes MFA). */
export async function getAgentTotpSecret(svc, agentId) {
  const { data: agent, error } = await svc
    .from("admin_agents")
    .select("totp_secret")
    .eq("id", agentId)
    .maybeSingle();
  if (error || !agent || !agent.totp_secret) return null;
  try {
    return decryptTOTPSecret(agent.totp_secret);
  } catch (e) {
    logError("auth-admin:decrypt-totp", e);
    try { notifyAlert?.("mfa_decrypt_failed", e?.message ?? String(e)); } catch {}
    return null;
  }
}

/**
 * Vérifie qu'une session MFA vérifiée et non expirée existe pour l'agent.
 * Factorisé depuis routes/adminAuth.js pour être utilisé par toutes les
 * routes admin protégées. `.limit(1)` plutôt que `.maybeSingle()` : deux
 * lignes actives feraient renvoyer PGRST116 (data = null) et verrouilleraient
 * la console en boucle « Second facteur requis ».
 */
export async function hasValidMfaSession(svc, agentId) {
  const { data: mfaRows, error } = await svc
    .from("admin_mfa_sessions")
    .select("id")
    .eq("agent_id", agentId)
    .gt("expires_at", new Date().toISOString())
    .limit(1);
  if (error) {
    // Erreur infra : on échoue fermé mais on alerte (pas un simple "pas de session").
    console.warn("[mfa-session] erreur de lecture :", error?.message ?? String(error));
    try { notifyAlert?.("mfa_session_read_failed", error?.message ?? String(error)); } catch {}
    return false;
  }
  return Boolean(mfaRows && mfaRows.length > 0);
}

/**
 * Exige un agent admin ACTIF, avec granularité de rôle optionnelle.
 * Par défaut : superadmin, admin, agent_suivi. Les routes exposant des
 * données personnelles ou sensibles passent `roles` pour restreindre
 * (ex. ["admin", "superadmin"]) — agent_suivi est limité aux agrégats.
 */
export async function requireAdminRole(svc, req, res, roles = ["superadmin", "admin", "agent_suivi"]) {
  const result = await getCallerAdminAgent(svc, req);
  if (!result) {
    unauthorized(res, "Aucun profil administrateur associé à ce compte.");
    return null;
  }
  const { caller, agent } = result;
  if (agent.status !== "ACTIF") {
    forbidden(res, `Ce compte administratif est ${agent.status === "DESACTIVE" ? "désactivé" : "en attente de validation"}.`);
    return null;
  }
  if (!roles.includes(agent.role)) {
    forbidden(res, "Votre rôle ne permet pas d'accéder à cette ressource.");
    return null;
  }

  // Un agent ayant activé le MFA doit avoir validé le second facteur pour
  // accéder aux routes métier. Les chemins d'authentification / de révocation
  // restent accessibles (voir MFA_EXEMPT_PATHS), sinon on ne pourrait plus
  // ni se connecter ni désactiver le MFA.
  if (agent.totpEnabled === true && !MFA_EXEMPT_PATHS.has(req.path)) {
    if (!(await hasValidMfaSession(svc, agent.id))) {
      return ok(res, { error: "Second facteur requis.", mfaRequired: true }, 403);
    }
  }
  return { caller, agent };
}

/**
 * Exige le rôle superadmin.
 */
export async function requireSuperAdmin(svc, req, res) {
  const result = await requireAdminRole(svc, req, res);
  if (!result) return null;
  const { caller, agent } = result;
  if (agent.role !== "superadmin") {
    forbidden(res, "Seul le superadministrateur peut effectuer cette action.");
    return null;
  }
  return { caller, agent };
}

/**
 * Journal d'audit pour les actions administratives (school_id = null).
 */
export async function auditAdmin(svc, entry) {
  try {
    // supabase-js ne lève PAS d'exception : `error` doit être lu, sinon une
    // action administrative passe inaperçue dans le journal.
    const { error } = await svc.from("audit_log").insert({
      school_id: null,
      actor_id: entry.actorId ?? null,
      actor_role: entry.actorRole ?? null,
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entityId ?? null,
      payload: entry.payload ?? {},
    });
    if (error) {
      console.warn("[audit-admin] échec d'insertion :", error.message ?? String(error));
      try { notifyAlert?.("audit_insert_failed", error.message ?? String(error)); } catch {}
    }
  } catch (e) {
    console.warn("[audit-admin] échec d'insertion :", e?.message ?? String(e));
    try { notifyAlert?.("audit_insert_failed", e?.message ?? String(e)); } catch {}
  }
}
