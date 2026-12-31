// Routeur IA Classora : CrowLLM (primaire) → Groq (secondaire, fallback).
//
// Le fallback ne se déclenche QUE si CrowLLM échoue avant d'avoir délivré le
// premier jeton au client. Si un flux a déjà commencé (onDelta appelé),
// aucune bascule n'est possible : le client a déjà reçu du contenu CrowLLM.
// L'identité Classora IA est préservée quels que soient le fournisseur et le
// modèle utilisés (voir prompts/identity.js).

import { AiUnavailableError } from "./baseProvider.js";
import { isPrimaryConfigured, isSecondaryConfigured, getProviderConfig } from "./aiConfig.js";

/** Le fallback est-il activé ? */
export const FALLBACK_ENABLED = true;

/** Tente CrowLLM, puis Groq en fallback si CrowLLM échoue avant tout contenu. */
export const streamChatCompletion = async ({ messages, tools, signal, onDelta, model }) => {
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
      return await crowllmStream({ messages, tools, signal, onDelta: trackedOnDelta, model });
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
      return await groqStream({ messages, tools, signal, onDelta, model });
    } catch (error) {
      // Les deux fournisseurs ont échoué : remonter l'erreur Groq (ou CrowLLM si Groq n'a pas été tenté).
      throw error;
    }
  }

  // Aucun fournisseur disponible : erreur explicite.
  if (crowllmError) throw crowllmError;
  throw new AiUnavailableError("Aucun fournisseur IA configuré (CROWLLM_API_KEY ou GROQ_API_KEY).", "ai-provider");
};

// Exportations d'erreurs pour compatibilité avec les routes AI.
export {
  AiUnavailableError,
};
