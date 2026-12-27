/**
 * Registre centralisé des modèles Groq de Classora AI.
 *
 * Source UNIQUE des identifiants de modèles : aucun autre fichier ne code
 * d'identifiant Groq en dur. L'ordre du tableau définit la priorité de
 * sélection et l'ordre de basculement automatique.
 */

export const MODEL_STATES = Object.freeze({
  AVAILABLE: "AVAILABLE",
  RATE_LIMITED: "RATE_LIMITED",
  TEMPORARILY_UNAVAILABLE: "TEMPORARILY_UNAVAILABLE",
  AUTH_ERROR: "AUTH_ERROR",
  DISABLED: "DISABLED",
});

/** Registre ordonné par priorité (1 = modèle principal). */
export const GROQ_MODELS = Object.freeze([
  Object.freeze({
    id: "openai/gpt-oss-120b",
    priority: 1,
    label: "GPT-OSS 120B",
    family: "gpt-oss",
    supportsReasoningControls: true,
  }),
  Object.freeze({
    id: "openai/gpt-oss-20b",
    priority: 2,
    label: "GPT-OSS 20B",
    family: "gpt-oss",
    supportsReasoningControls: true,
  }),
  Object.freeze({
    id: "qwen/qwen3.8-27b",
    priority: 3,
    label: "Qwen 3.8 27B",
    family: "qwen",
    supportsReasoningControls: false,
  }),
]);

export const MODEL_BY_ID = Object.freeze(
  new Map(GROQ_MODELS.map((model) => [model.id, model])),
);

/** Modèle prioritaire par défaut (utilisé comme repli de configuration). */
export const PRIMARY_MODEL = GROQ_MODELS[0];

/** Vrai si l'identifiant appartient au registre. */
export function isRegisteredModel(id) {
  return MODEL_BY_ID.has(id);
}

/** Libellé sûr pour l'interface (aucune information de consommation). */
export function modelLabel(id) {
  return MODEL_BY_ID.get(id)?.label ?? "Classora AI";
}
