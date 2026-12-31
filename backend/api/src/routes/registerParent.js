/**
 * Inscription publique d'un PARENT : le code élève rattache le compte à un
 * élève de CETTE école (RPC finish_parent_registration : demande
 * d'approbation, pré-validation du code enfant). Résolution de l'école :
 * uuid OU matricule.
 */

import { passwordError, serviceClient } from "../lib/auth.js";
import { badRequest, ok, route, serverError, RATE_LIMIT_RE, logError, withTimeout } from "../lib/http.js";
import { readPlatformSettings } from "../lib/platformSettings.js";
import { enforceRateLimit, clientIp } from "../lib/rateLimit.js";
import { expectObject, optionalString, optionalUuid, requireEmail, requireIsoDate, requireSnPhone, requireString } from "../lib/validate.js";

// Tentatives de preuve d'identité autorisées par matricule élève ciblé.
const PROOF_MAX_PER_MATRICULE = 5;
const PROOF_WINDOW_SECONDS = 60 * 60;

// Handler principal : POST /register-parent — inscription publique d'un parent.
export default route(async (req, res) => {
  if (req.method !== "POST") return ok(res, { error: "Méthode non autorisée." }, 405);
  const svc = serviceClient();
  try {
    await enforceRateLimit(svc, `register-parent:${clientIp(req) ?? "sans-adresse"}`, 10, 300);

    // Réglages plateforme : maintenance / fermeture des inscriptions.
    const platform = await readPlatformSettings(svc);
    if (platform.settings.maintenanceMode) {
      return badRequest(
        res,
        platform.settings.maintenanceMessage ||
          "La plateforme est en maintenance. Les inscriptions rouvriront très prochainement.",
      );
    }
    if (!platform.settings.registrationOpen) {
      return badRequest(res, "Les inscriptions sont momentanément fermées. Contactez le support Classora.");
    }

    const body = expectObject(req.body);
    const schoolId = optionalUuid(body, "schoolId", "L'école");
    const matricule = optionalString(body, "matricule", "Le matricule de l'école", 10)?.toUpperCase();
    const firstName = requireString(body, "firstName", "Le prénom", { min: 1, max: 60 });
    const lastName = requireString(body, "lastName", "Le nom", { min: 1, max: 60 });
    const email = requireEmail(body);
    const phone = requireSnPhone(body, "phone", "Le téléphone");
    const studentMatricule = requireString(body, "studentMatricule", "Le matricule de l'élève", { min: 4, max: 20 }).toUpperCase();
    // Preuve d'identité (migration 00054) : la date de naissance de la fiche
    // est obligatoire avec le matricule (séquentiel, semi-public).
    const birthDate = requireIsoDate(body, "birthDate", "La date de naissance");

    // Limite par MATRICULE CIBLÉ, indépendante de l'IP (même logique que
    // register-enrolled-student) : la preuve par date de naissance ne doit pas
    // être énumérable en répartissant les tentatives sur plusieurs adresses.
    await enforceRateLimit(svc, `register-parent:mat:${studentMatricule}`, PROOF_MAX_PER_MATRICULE, PROOF_WINDOW_SECONDS);

    const password = requireString(body, "password", "Le mot de passe", { min: 8, max: 72, trim: false });

    let resolvedSchool = null;
    if (schoolId) {
      const { data } = await svc.from("schools").select("id").eq("id", schoolId).maybeSingle();
      resolvedSchool = data?.id ?? null;
    } else if (matricule) {
      // eq() : le matricule/code sont normalisés en majuscules côté client ;
      // ilike() laisserait % et _ agir comme jokers (balayage d'écoles/codes).
      const { data: sch } = await svc.from("schools").select("id").eq("matricule", matricule).maybeSingle();
      resolvedSchool = sch?.id ?? null;
    }
    if (!resolvedSchool) return badRequest(res, "École introuvable.");

    // Vérifier que l'école est writable (abonnement actif) — garde-fous
    // identique à registerStudent. Une école expirée ne doit pas pouvoir
    // recevoir de nouvelles inscriptions parents. Fail-closed : toute
    // erreur RPC ou réponse non-true bloque.
    const { data: writable, error: writableError } = await svc.rpc("school_is_writable", { p_school_id: resolvedSchool });
    if (writableError || writable !== true) {
      return badRequest(res, "L'abonnement de cette école n'est pas actif.");
    }

    // Pré-validation du matricule élève + de la date de naissance.
    // Message IDENTIQUE dans les deux cas d'échec : la pré-vérification
    // ne doit pas servir d'oracle pour énumérer les matricules.
    // On sélectionne uniquement l'id (aucune donnée personnelle lue) :
    // birth_date n'est pas extraite, seulement comparée via la condition.
    const { data: child, error: childError } = await svc
      .from("students")
      .select("id")
      .eq("school_id", resolvedSchool)
      .eq("matricule", studentMatricule)
      .eq("birth_date", birthDate)
      .maybeSingle();
    if (childError) {
      logError("register-parent:child-check", childError);
      return serverError(res);
    }
    if (!child) {
      return badRequest(res, "Vérification échouée. Vérifiez le matricule et la date de naissance de l'élève auprès de l'école.");
    }

    // Vérifier le plafond de demandes EN_ATTENTE (max 100 par école)
    const { count, error: countError } = await svc
      .from("registration_requests")
      .select("*", { count: "exact", head: true })
      .eq("school_id", resolvedSchool)
      .eq("status", "EN_ATTENTE");
    // Fail-closed : pas de création si le plafond n'a pas pu être vérifié.
    if (countError) {
      logError("register-parent:count", countError);
      return serverError(res);
    }
    if (count && count >= 100) {
      return badRequest(res, "Trop de demandes en attente pour cette école (limite 100).");
    }

    const pwError = passwordError(password);
    if (pwError) return badRequest(res, pwError);

    const { data: created, error: createError } = await svc.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role: "parent", school_id: resolvedSchool },
    });
    if (createError || !created?.user) {
      const duplicate = /already|duplicate|registered/i.test(createError?.message ?? "");
      return badRequest(
        res,
        duplicate ? "Un compte existe déjà avec cet e-mail." : "Impossible de créer le compte. Réessayez.",
      );
    }

    try {
      const { data, error } = await withTimeout(
        svc.rpc("finish_parent_registration", {
          p_user_id: created.user.id,
          p_school_id: resolvedSchool,
          p_first_name: firstName,
          p_last_name: lastName,
          p_phone: phone,
          p_email: email,
          p_student_matricule: studentMatricule,
          p_birth_date: birthDate,
        }),
        15_000,
        "finish_parent_registration"
      );
      if (error || !data) throw new Error(error?.message ?? "Inscription incomplète.");
      const result = data;
      return ok(res, {
        user: {
          id: created.user.id,
          email,
          firstName,
          lastName,
          role: "parent",
          status: result.approved ? "ACTIF" : "EN_ATTENTE",
        },
        requestId: result.request_id,
        approved: result.approved,
        childName: result.child_name,
      });
    } catch (sqlError) {
      // Avant de supprimer le compte Auth : vérifier si la RPC a dépassé le
      // timeout tout en réussissant ensuite en base (profil créé) — sinon les
      // données créées seraient orphelines (compte Auth supprimé).
      try {
        const { data: existingProfile } = await svc
          .from("profiles")
          .select("id")
          .eq("id", created.user.id)
          .maybeSingle();
        if (existingProfile) {
          console.warn("[register-parent] RPC réussie malgré le timeout : compte conservé.");
          return ok(res, {
            user: {
              id: created.user.id,
              email,
              firstName,
              lastName,
              role: "parent",
              status: "EN_ATTENTE",
            },
            approved: false,
          });
        }
      } catch (checkError) {
        logError("register-parent:check-profile", checkError);
      }
      await svc.auth.admin.deleteUser(created.user.id);
      const message = sqlError instanceof Error ? sqlError.message : undefined;
      if (message && /un compte existe déjà|matricule élève|école|inscriptions/i.test(message)) {
        // Détail SQL journalisé côté serveur, message générique pour le client.
        logError("register-parent:rpc", sqlError);
        return badRequest(res, "Impossible de finaliser l'inscription. Vérifiez les informations saisies et réessayez.");
      }
      logError("register-parent", sqlError);
      return serverError(res);
    }
  } catch (e) {
    if (e?.name === "ValidationError") return badRequest(res, e.message);
    if (e instanceof Error && RATE_LIMIT_RE.test(e.message)) return badRequest(res, e.message);
    logError("register-parent", e);
    return serverError(res);
  }
});
