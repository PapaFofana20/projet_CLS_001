/**
 * Registre centralisé des outils métier exposés à Classora AI.
 *
 * Chaque outil :
 * - possède un schéma JSON strict (additionalProperties: false) ;
 * - est restreint à des groupes de profils ;
 * - ne donne jamais accès direct à Supabase au modèle : tout passe par
 *   toolExecutor.js (backend Express, avec le contexte authentifié serveur).
 *
 * Les outils pédagogiques préparent un cadre vérifié à partir des données
 * autorisées (matière, cycle, niveau, durée) ; le contenu pédagogique est
 * rédigé par le modèle dans sa réponse finale (agent unique, pas de sous-agents).
 */

import { ValidationError } from "../validate.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERIODS = ["S1", "S2", "T1", "T2", "T3"];

const str = (description, { max = 120, min = 1 } = {}) => ({ type: "string", description, minLength: min, maxLength: max });
const uuid = (description) => ({ type: "string", description, format: "uuid", pattern: UUID_RE.source });
const integer = (description, minimum, maximum) => ({ type: "integer", description, minimum, maximum });
const enumOf = (description, values) => ({ type: "string", description, enum: values });

function defineTool(name, description, properties, required, allowedGroups, category) {
  return {
    name,
    description,
    category,
    allowedGroups: Object.freeze(allowedGroups),
    parameters: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
  };
}

const ALL = Object.freeze(["directeur", "professeur", "eleve"]);
const STAFF = Object.freeze(["directeur", "professeur"]);

const pedagogicalProps = {
  topic: str("Sujet ou notion à traiter (facultatif)", { max: 160 }),
  subject: str("Nom de la matière, si connue (facultatif)", { max: 80 }),
  classId: uuid("Identifiant technique d'une classe autorisée (facultatif)"),
  durationMinutes: integer("Durée envisagée en minutes", 15, 180),
  difficulty: enumOf("Niveau de difficulté", ["facile", "moyen", "difficile"]),
  questionCount: integer("Nombre d'items à produire", 3, 30),
};

export const TOOL_REGISTRY = Object.freeze([
  /* ---------- Consultation ---------- */
  defineTool(
    "get_my_profile",
    "Retourne le profil fonctionnel de l'utilisateur connecté (rôle, établissement, périmètre). Ne contient aucune donnée personnelle.",
    {},
    [],
    ALL,
    "consultation",
  ),
  defineTool(
    "get_my_classes",
    "Liste les classes et matières autorisées pour le profil connecté (identifiants techniques et libellés pédagogiques).",
    {},
    [],
    ALL,
    "consultation",
  ),
  defineTool(
    "list_students",
    "Liste les élèves du périmètre autorisé (établissement pour la direction, classes affectées pour un enseignant) avec nom, prénom, matricule, classe, date de naissance et coordonnées du parent. Filtrable par classe et paginé.",
    {
      classId: uuid("Identifiant technique d'une classe autorisée (facultatif)"),
      limit: integer("Nombre maximum d'élèves à retourner", 1, 80),
      offset: integer("Décalage de pagination", 0, 5000),
    },
    [],
    STAFF,
    "consultation",
  ),
  defineTool(
    "list_teachers",
    "Liste les enseignants de l'établissement (nom, prénom, type, spécialités, e-mail, téléphone, charge d'affectations).",
    {
      limit: integer("Nombre maximum d'enseignants à retourner", 1, 80),
      offset: integer("Décalage de pagination", 0, 5000),
    },
    [],
    ["directeur"],
    "consultation",
  ),
  defineTool(
    "get_class_results",
    "Consulte les résultats agrégés et anonymisés d'une classe de l'établissement pour une période (moyennes par matière, moyenne de classe, effectif noté).",
    { classId: uuid("Identifiant technique de la classe"), period: enumOf("Période scolaire (S1, S2, T1, T2, T3)", PERIODS) },
    ["classId"],
    STAFF,
    "consultation",
  ),
  defineTool(
    "get_my_absences",
    "Consulte les absences consolidées autorisées : par classe pour le personnel, ou ses propres absences de bulletins pour un élève.",
    { classId: uuid("Identifiant technique de la classe (personnel uniquement)"), period: enumOf("Période scolaire", PERIODS) },
    [],
    ALL,
    "consultation",
  ),
  defineTool(
    "get_student_information",
    "Consulte la fiche d'un élève du périmètre autorisé à partir de son matricule : nom, prénom, sexe, date de naissance, classe, année d'inscription et coordonnées du parent.",
    { studentRef: str("Matricule de l'élève", { max: 24 }) },
    ["studentRef"],
    STAFF,
    "consultation",
  ),
  defineTool(
    "get_teacher_information",
    "Consulte la fiche d'un enseignant de l'établissement : nom, prénom, type, spécialités, e-mail, téléphone et nombre d'affectations.",
    { teacherRef: uuid("Identifiant technique de l'enseignant") },
    ["teacherRef"],
    ["directeur"],
    "consultation",
  ),

  /* ---------- Pédagogie (cadrage vérifié, rédaction par le modèle) ---------- */
  defineTool(
    "generate_lesson",
    "Prépare le cadre vérifié d'un cours (matière, cycle, niveau, durée, contexte de classe autorisé) que Classora AI rédige ensuite dans sa réponse.",
    pedagogicalProps,
    [],
    ALL,
    "pedagogique",
  ),
  defineTool(
    "generate_quiz",
    "Prépare le cadre vérifié d'un questionnaire (matière, cycle, nombre d'items, difficulté) que Classora AI rédige ensuite avec son corrigé.",
    pedagogicalProps,
    [],
    ALL,
    "pedagogique",
  ),
  defineTool(
    "generate_exercises",
    "Prépare le cadre vérifié d'une série d'exercices progressifs (matière, cycle, nombre, difficulté) que Classora AI rédige ensuite.",
    pedagogicalProps,
    [],
    ALL,
    "pedagogique",
  ),
  defineTool(
    "generate_exam",
    "Prépare le cadre vérifié d'une évaluation (matière, cycle, durée, barème suggéré) que Classora AI rédige ensuite sans publier ni enregistrer de note.",
    pedagogicalProps,
    [],
    STAFF,
    "pedagogique",
  ),
  defineTool(
    "generate_revision_sheet",
    "Prépare le cadre vérifié d'une fiche de révision (matière, cycle, niveau) que Classora AI rédige ensuite.",
    pedagogicalProps,
    [],
    ALL,
    "pedagogique",
  ),
  defineTool(
    "generate_correction",
    "Prépare le cadre vérifié d'une correction détaillée et pédagogique (matière, cycle, difficulté) que Classora AI rédige ensuite.",
    pedagogicalProps,
    [],
    ALL,
    "pedagogique",
  ),

  /* ---------- Analyse ---------- */
  defineTool(
    "calculate_class_average",
    "Calcule la moyenne générale pondérée d'une classe à partir des notes existantes, sans données personnelles.",
    { classId: uuid("Identifiant technique de la classe"), period: enumOf("Période scolaire", PERIODS) },
    ["classId"],
    STAFF,
    "analyse",
  ),
  defineTool(
    "analyze_class_performance",
    "Analyse les résultats agrégés d'une classe (moyenne par matière, écart, effectif noté, matières en difficulté) sans données personnelles.",
    { classId: uuid("Identifiant technique de la classe"), period: enumOf("Période scolaire", PERIODS) },
    ["classId"],
    STAFF,
    "analyse",
  ),
  defineTool(
    "analyze_student_progress",
    "Analyse la progression d'un élève du périmètre autorisé (direction : établissement ; enseignant : ses classes) ou de l'élève connecté, à partir des notes existantes.",
    { studentRef: str("Matricule technique (personnel uniquement)", { max: 24 }), period: enumOf("Période scolaire", PERIODS) },
    [],
    ALL,
    "analyse",
  ),
  defineTool(
    "analyze_attendance",
    "Analyse les absences consolidées autorisées (par classe pour le personnel, propres absences de bulletins pour un élève) sans données personnelles.",
    { classId: uuid("Identifiant technique de la classe (personnel uniquement)"), period: enumOf("Période scolaire", PERIODS) },
    [],
    ALL,
    "analyse",
  ),
]);

/** Définitions au format CrowLLM Chat Completions. */
export function crowllmToolDefinitions(ctx) {
  return TOOL_REGISTRY.filter((tool) => ctx.group && tool.allowedGroups.includes(ctx.group)).map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

/** Valide et normalise les arguments d'un appel d'outil (schéma strict). */
export function validateToolArguments(tool, rawArguments) {
  let args = rawArguments;
  if (typeof args === "string") {
    try {
      args = JSON.parse(args || "{}");
    } catch {
      throw new ValidationError("Arguments d'outil invalides.");
    }
  }
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new ValidationError("Arguments d'outil invalides.");
  }
  const spec = tool.parameters;
  const allowedKeys = Object.keys(spec.properties);
  if (Object.keys(args).some((k) => !allowedKeys.includes(k))) {
    throw new ValidationError(`Paramètre non autorisé pour ${tool.name}.`);
  }
  for (const key of spec.required) {
    if (args[key] === undefined || args[key] === null || args[key] === "") {
      throw new ValidationError(`Paramètre obligatoire manquant : ${key}.`);
    }
  }
  const clean = {};
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined || value === null || value === "") continue;
    const rule = spec.properties[key];
    if (rule.type === "string") {
      if (typeof value !== "string" || value.length < (rule.minLength ?? 0) || value.length > (rule.maxLength ?? 200)) {
        throw new ValidationError(`Paramètre invalide : ${key}.`);
      }
      if (rule.pattern && !new RegExp(rule.pattern).test(value)) throw new ValidationError(`Paramètre invalide : ${key}.`);
      if (rule.enum && !rule.enum.includes(value)) throw new ValidationError(`Paramètre invalide : ${key}.`);
      clean[key] = value.trim();
    } else if (rule.type === "integer") {
      if (!Number.isInteger(value) || value < rule.minimum || value > rule.maximum) {
        throw new ValidationError(`Paramètre invalide : ${key}.`);
      }
      clean[key] = value;
    }
  }
  return clean;
}
