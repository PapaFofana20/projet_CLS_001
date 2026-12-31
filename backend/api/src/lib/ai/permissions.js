/**
 * Autorisation de Classora AI — source de vérité : profil serveur vérifié.
 * Jamais de confiance accordée au rôle, à l'école ou à l'identité transmis
 * par le navigateur ou produits par le modèle.
 */

import { getCallerProfile, serviceClient } from "../auth.js";
import { AI_CONFIG } from "./aiConfig.js";

// Nom d'établissement (non personnel, stable) : évite une lecture DB à chaque
// message. L'authentification et le rôle sont TOUJOURS vérifiés via le JWT.
const SCHOOL_NAME_TTL_MS = 5 * 60_000;
const schoolNameCache = new Map();

async function schoolNameOf(svc, schoolId) {
  const cached = schoolNameCache.get(schoolId);
  if (cached && Date.now() - cached.at < SCHOOL_NAME_TTL_MS) return cached.name;
  const { data: school } = await svc
    .from("schools")
    .select("name")
    .eq("id", schoolId)
    .maybeSingle();
  const name = school?.name ?? "";
  schoolNameCache.set(schoolId, { name, at: Date.now() });
  return name;
}

/** Groupes de profils utilisés par les outils et les instructions système. */
export const AI_ROLE_GROUP = Object.freeze({
  directeur: "directeur",
  professeur: "professeur",
  instituteur: "professeur",
  eleve: "eleve",
  parent: "parent",
});

/** Résout le contexte AI depuis le JWT ; renvoie null si la session est refusée. */
export async function resolveAiContext(req, res, helpers) {
  const svc = serviceClient();
  const caller = await getCallerProfile(svc, req);
  if (!caller) {
    helpers.unauthorized(res);
    return null;
  }
  if (caller.status !== "ACTIF") {
    helpers.forbidden(res, "Ce compte n'est plus actif. Contactez la direction de votre école.");
    return null;
  }
  if (caller.mustChangePassword) {
    helpers.forbidden(res, "Changez votre mot de passe temporaire avant d'utiliser Classora AI.");
    return null;
  }
  if (!caller.schoolId) {
    helpers.forbidden(res, "Aucune école n'est rattachée à votre compte.");
    return null;
  }
  if (!AI_CONFIG.allowedRoles.includes(caller.role)) {
    helpers.forbidden(res, "Classora AI est réservé à la direction, aux enseignants, aux élèves et aux parents.");
    return null;
  }

  return {
    userId: caller.id,
    schoolId: caller.schoolId,
    role: caller.role,
    group: AI_ROLE_GROUP[caller.role],
    teacherId: caller.teacherId ?? null,
    studentId: caller.studentId ?? null,
    parentId: caller.parentId ?? null,
    schoolName: await schoolNameOf(svc, caller.schoolId),
    svc,
  };
}

/** Vrai si le profil authentifié a le droit d'appeler l'outil. */
export function canUseTool(ctx, tool) {
  return Array.isArray(tool.allowedGroups) && tool.allowedGroups.includes(ctx.group);
}
