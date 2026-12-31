// Routeur IA Classora : CrowLLM (primaire) → Groq (secondaire, fallback).
//
// Le fallback ne se déclenche QUE si CrowLLM échoue avant d'avoir délivré le
// premier jeton au client. Si un flux a déjà commencé (onDelta appelé),
// aucune bascule n'est possible : le client a déjà reçu du contenu CrowLLM.
// L'identité Classora IA est préservée quels que soient le fournisseur et le
// modèle utilisés (voir prompts/identity.js).

import { AiUnavailableError } from "./baseProvider.js";
import { AI_CONFIG, isPrimaryConfigured, isSecondaryConfigured, FALLBACK_ENABLED, SECONDARY_PROVIDER_CONFIG } from "./aiConfig.js";

/** Équivalent du modèle primaire sur le fournisseur secondaire (jamais d'id inventé). */
function fallbackModel(model) {
  if (!model) return undefined;
  const match = [
    ["lightModel", "lightModel"],
    ["reasoningModel", "reasoningModel"],
    ["visionModel", "visionModel"],
    ["defaultModel", "defaultModel"],
  ].find(([key]) => model === AI_CONFIG[key]);
  return match ? SECONDARY_PROVIDER_CONFIG[match[1]] : undefined;
}

/** Tente CrowLLM, puis Groq en fallback si CrowLLM échoue avant tout contenu. */
export const streamChatCompletion = async ({ messages, tools, signal, onDelta, model, maxTokens }) => {
  let crowllmError = null;
  let crowllmDelivered = false;

  // Wrap onDelta pour détecter si CrowLLM a déjà délivré du contenu avant l'erreur.
  const trackedOnDelta = (text) => {
    if (text && text.length > 0) crowllmDelivered = true;
    onDelta?.(text);
  };

  // 1. Tentative sur le fournisseur primaire (CrowLLM).
  if (isPrimaryConfigured(process.env)) {
    try {
      const { streamChatCompletion: crowllmStream } = await import("./crowllm-provider.js");
      return await crowllmStream({ messages, tools, signal, onDelta: trackedOnDelta, model, maxTokens });
    } catch (error) {
      crowllmError = error;
      // Si CrowLLM a déjà délivré du contenu, on ne peut pas basculer proprement.
      if (crowllmDelivered) throw error;
    }
  }

  // 2. Fallback sur le fournisseur secondaire (Groq), si configuré et activé.
  if (FALLBACK_ENABLED && isSecondaryConfigured(process.env)) {
    try {
      const { streamChatCompletion: groqStream } = await import("./groq-provider.js");
      return await groqStream({ messages, tools, signal, onDelta, model: fallbackModel(model), maxTokens });
    } catch (error) {
      // Les deux fournisseurs ont échoué : remonter l'erreur Groq (ou CrowLLM si Groq n'a pas été tenté).
      throw error;
    }
  }

  // Aucun fournisseur disponible : erreur explicite.
  if (crowllmError) throw crowllmError;
  throw new AiUnavailableError("Aucun fournisseur IA configuré (CROWLLM_API_KEY ou GROQ_API_KEY).", "ai-provider");
};
