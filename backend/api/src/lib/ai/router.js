/**
 * Routage déterministe des requêtes Lia : FAST / STANDARD / ADVANCED.
 * Aucun appel modèle supplémentaire, aucun réseau : la classification est pure
 * et proportionnée à la demande, sans retarder la première réponse.
 */

import { AI_CONFIG } from "./aiConfig.js";

const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const FAST_PHRASES = new Set([
  "hey", "salut", "bonjour", "bonsoir", "hello", "hi", "yo", "coucou",
  "ca va", "comment ca va", "comment vas tu", "tu vas bien", "tu fais quoi",
  "que fais tu", "qui es tu", "c est quoi ton nom", "comment tu t appelles",
  "merci", "merci beaucoup", "au revoir", "a bientot", "bye", "a plus",
  "ok", "d accord", "good morning", "good evening", "how are you", "hey how are you",
  "thank you", "thanks", "see you", "what can you do", "que sais tu faire",
  "ca va bien", "ca va merci", "super", "genial", "parfait", "c est note",
  "salut lia", "bonjour lia", "hey lia", "bonsoir lia",
  "oui", "non", "maybe", "peut etre",
]);

const ADVANCED_RE = /\b(analy[sz]e[zr]?|comparer|comparaison|synthese|approfondi|detaille|recommand|diagnostic|tendance|evolution|bilan|rapport|redige|redaction|projet de|cours de|plan de cours|exercices?|questionnaire|composition|bareme|corrige|fiche de revision|document|pedagogique|remediation|strategie|pourquoi|comment fonctionne)\b/i;

export const REQUEST_MODES = Object.freeze({
  fast: Object.freeze({ key: "fast", modelKey: "lightModel", maxTokens: 80, maxContextMessages: 2, timeoutMs: 15_000, tools: false }),
  standard: Object.freeze({ key: "standard", modelKey: "defaultModel", maxTokens: 1024, maxContextMessages: 8, timeoutMs: 30_000, tools: true }),
  advanced: Object.freeze({ key: "advanced", modelKey: "reasoningModel", maxTokens: 2048, maxContextMessages: 12, timeoutMs: 45_000, tools: true }),
});

/** Classe une requête en fast / standard / advanced sans aucun appel externe. */
export function classifyRequest({ text = "", attachments = [] } = {}) {
  if (attachments.length) return REQUEST_MODES.advanced;
  const clean = normalize(text);
  // On retire le nom de l'assistante et les formules de politesse pour tolérer
  // « Salut Lia », « Bonjour Lia, ça va ? », etc.
  const stripped = clean
    .replace(/\b(lia|classora|classora ia|stp|svp|sil vous plait|s il vous plait)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (stripped.length <= 60 && FAST_PHRASES.has(stripped)) return REQUEST_MODES.fast;
  if (clean.length > 180 || ADVANCED_RE.test(clean)) return REQUEST_MODES.advanced;
  return REQUEST_MODES.standard;
}

/** Résout un objet d'options de génération à partir du mode et de la config. */
export function optionsForMode(mode, { hasImage = false } = {}) {
  const cfg = AI_CONFIG ?? {};
  const model = hasImage
    ? cfg.visionModel
    : (cfg[mode.modelKey] ?? cfg.defaultModel);
  return {
    mode: mode.key,
    model,
    maxTokens: mode.maxTokens,
    maxContextMessages: Math.min(mode.maxContextMessages, cfg.maxContextMessages ?? mode.maxContextMessages),
    timeoutMs: cfg.requestTimeoutMs && cfg.requestTimeoutMs < mode.timeoutMs ? cfg.requestTimeoutMs : mode.timeoutMs,
    toolsEnabled: mode.tools,
  };
}
