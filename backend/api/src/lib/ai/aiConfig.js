/**
 * Configuration centralisée de Classora AI.
 * Le modèle provient exclusivement de GROQ_MODEL (config.js) : aucun autre
 * fichier ne code un nom de modèle en dur.
 */

import { GROQ_API_KEY, GROQ_MODEL, GROQ_VISION_MODEL } from "../../config.js";

export const AI_CONFIG = Object.freeze({
  apiKey: GROQ_API_KEY,
  model: GROQ_MODEL,
  /** Modèle vision Groq, utilisé seulement pour les requêtes avec image jointe. */
  visionModel: GROQ_VISION_MODEL,
  /** Pièces jointes par message, tailles maximales (image en data URL, texte extrait). */
  attachments: Object.freeze({
    maxFiles: 4,
    maxImageDataUrlChars: 5_600_000,
    maxTextChars: 15_000,
  }),
  /** Température recommandée par Groq pour gpt-oss (0,5–0,7) : stable sans répétitions. */
  temperature: 0.5,
  topP: 0.95,
  /** Effort de raisonnement réduit pour préserver la latence conversationnelle. */
  reasoningEffort: "low",
  /** Vrai pour les modèles Groq de la famille gpt-oss (contrôles de raisonnement). */
  get supportsReasoningControls() {
    return this.model.includes("gpt-oss");
  },
  /** Plafond de sortie par tour du modèle. */
  maxTokens: 2048,
  /** Délai maximum d'un appel Groq (démarrage + streaming). */
  requestTimeoutMs: 45_000,
  /** Nombre maximal de tours d'outils pour une seule requête. */
  maxToolTurns: 4,
  /** Nombre maximal de messages conservés en contexte (hors système). */
  maxContextMessages: 12,
  /** Longueur maximale d'un message utilisateur (caractères). */
  maxUserMessageChars: 4000,
  /** Longueur maximale d'un titre de conversation. */
  maxTitleChars: 100,
  /** Limites de débit (fenêtre de 300 s, atomiques en base via sys_rate_limit). */
  rateLimits: Object.freeze({
    chat: { max: 20, windowSeconds: 300 },
    history: { max: 120, windowSeconds: 300 },
  }),
  /** Rôles autorisés à utiliser Classora AI. */
  allowedRoles: Object.freeze(["directeur", "professeur", "instituteur", "eleve"]),
});

/** Vrai si Groq est configuré (fail-closed : aucun faux fonctionnement). */
export function isAiConfigured() {
  return Boolean(AI_CONFIG.apiKey);
}
