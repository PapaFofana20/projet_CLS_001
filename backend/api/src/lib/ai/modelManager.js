/**
 * Service de gestion des modèles Groq et de basculement automatique.
 *
 * Principes :
 * - ordre de priorité unique issu de modelRegistry.js ;
 * - état partagé (PostgreSQL / migration 00062) avec repli mémoire local ;
 * - au plus une tentative par modèle (boucle bornée, jamais de boucle infinie) ;
 * - chaque basculement a lieu avant toute NOUVELLE exécution d'outil : le
 *   contexte, les instructions système, les permissions, les définitions
 *   d'outils et les résultats d'outils déjà exécutés restent identiques quel
 *   que soit le modèle qui répond ; aucune opération métier n'est rejouée ;
 * - journalisation technique strictement sanitisée (jamais de clé, de contenu
 *   de conversation ni de donnée d'élève).
 */

import { GROQ_MODELS, MODEL_STATES, modelLabel } from "./modelRegistry.js";
import { isAiConfigured } from "./aiConfig.js";
import { getStateStore } from "./modelStateStore.js";
import { analyzeQuotaError, analyzeSuccessHeaders } from "./quotaAnalysis.js";
import { AiAbortedError, AiUnavailableError, GroqProviderError, streamChatCompletion } from "./groq.js";

const LOG_FIELDS = new Set([
  "modelId", "fromModel", "toModel", "priority", "status", "limitType",
  "errorCode", "resetAt", "reason", "attempt", "store", "reactivated",
]);

/** Événement technique structuré, sans aucune donnée sensible. */
export function logAiEvent(event, fields = {}) {
  const safe = { event };
  for (const key of LOG_FIELDS) {
    const value = fields[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null) {
      safe[key] = value;
    }
  }
  console.info("[ai:events]", JSON.stringify(safe));
}

function isExpired(resetAt) {
  return Boolean(resetAt) && Date.parse(resetAt) <= Date.now();
}

/** Vrai si un modèle peut être tenté maintenant d'après son état partagé. */
function isSelectable(row) {
  if (!row || row.state === MODEL_STATES.DISABLED) return false;
  if (row.state === MODEL_STATES.AVAILABLE) return true;
  return isExpired(row.resetAt);
}

/** Sélectionne le premier modèle disponible selon la priorité du registre. */
export async function selectModel({ svc, store = getStateStore(svc) } = {}) {
  const { states, reactivated } = await store.readStates();
  for (const modelId of reactivated) {
    logAiEvent("model_reactivated", { modelId, reason: "reset_reached" });
  }
  const byId = new Map(states.map((row) => [row.modelId, row]));
  const model = GROQ_MODELS.find((entry) => isSelectable(byId.get(entry.id))) ?? null;
  if (model) {
    logAiEvent("model_selected", { modelId: model.id, priority: model.priority, store: store.kind });
  } else {
    logAiEvent("no_model_available", { reason: "all_unavailable", store: store.kind });
  }
  return { model, states, byId };
}

/**
 * Exécute une complétion avec basculement automatique entre les trois modèles.
 *
 * @param {object} params
 * @param {object} [params.svc] - client service_role Supabase (état partagé)
 * @param {object} [params.store] - magasin d'état (injectable pour les tests)
 * @param {Array} params.messages - contexte complet (système + historique + outils)
 * @param {Array} [params.tools] - définitions d'outils identiques pour tous les modèles
 * @param {AbortSignal} [params.signal] - annulation client
 * @param {(text: string) => void} [params.onDelta] - diffusion texte progressif
 * @param {(args: object) => Promise<object>} [params.callModel] - appel fournisseur (injectable)
 * @returns {Promise<{result: object, model: object, states: Array}>}
 */
export async function runWithFallback({
  svc,
  store = getStateStore(svc),
  messages,
  tools,
  signal,
  onDelta,
  callModel = streamChatCompletion,
}) {
  const { states, reactivated } = await store.readStates();
  for (const modelId of reactivated) {
    logAiEvent("model_reactivated", { modelId, reason: "reset_reached" });
  }
  const byId = new Map(states.map((row) => [row.modelId, row]));
  // Les modèles inutilisables (DISABLED / AUTH_ERROR non expiré / quota futur)
  // sont écartés sans gaspiller d'appel réseau.
  const candidates = GROQ_MODELS.filter((entry) => isSelectable(byId.get(entry.id)));
  if (!candidates.length) {
    logAiEvent("all_models_failed", { reason: "all_unavailable", store: store.kind });
    throw new AiUnavailableError("Le fournisseur IA est temporairement saturé. Réessayez dans quelques instants.");
  }

  for (let index = 0; index < candidates.length; index++) {
    if (signal?.aborted) throw new AiAbortedError();
    const model = candidates[index];
    const next = candidates[index + 1];
    logAiEvent("model_selected", {
      modelId: model.id,
      priority: model.priority,
      attempt: index + 1,
      store: store.kind,
    });
    let streamStarted = false;
    let buffered = "";
    let proactiveThrottle = null;

    const openStream = () => {
      if (streamStarted) return;
      streamStarted = true;
      if (buffered) {
        onDelta?.(buffered);
        buffered = "";
      }
    };
    const forwardDelta = (text) => {
      if (streamStarted) onDelta?.(text);
      else buffered += text;
      // Un appel sans onStreamStart explicite (double de test) ouvre le flux
      // dès le premier delta ; aucune erreur ultérieure ne provoquerait de rotation.
      openStream();
    };
    const onStreamStart = openStream;
    const onResponseHeaders = (headers) => {
      proactiveThrottle = analyzeSuccessHeaders(headers);
    };

    try {
      const result = await callModel({
        messages,
        tools,
        model,
        signal,
        onDelta: forwardDelta,
        onStreamStart,
        onResponseHeaders,
      });
      if (buffered) onDelta?.(buffered);

      await store.recordEvent({
        modelId: model.id,
        state: proactiveThrottle?.state ?? MODEL_STATES.AVAILABLE,
        limitType: proactiveThrottle?.limitType ?? null,
        resetAt: proactiveThrottle?.resetAt ?? null,
        errorCode: proactiveThrottle?.errorCode ?? null,
        markUsed: true,
      });
      logAiEvent("response_success", { modelId: model.id, priority: model.priority, store: store.kind });
      return { result, model, states };
    } catch (error) {
      if (error instanceof AiAbortedError) throw error;
      if (error instanceof AiUnavailableError) {
        logAiEvent("all_models_failed", { reason: "not_configured" });
        throw error;
      }

      const analysis = error instanceof GroqProviderError
        ? error.analysis
        : analyzeQuotaError({ status: error?.status, errorClass: error?.name, headers: error?.headers });
      const rotatable = !streamStarted && analysis.rotatable;
      // Un basculement n'est compté que s'il existe réellement un modèle
      // suivant à essayer (le dernier modèle échoué ne bascule nulle part).
      const willSwitch = rotatable && Boolean(next);

      if (analysis.state) {
        await store.recordEvent({
          modelId: model.id,
          state: analysis.state,
          limitType: analysis.limitType,
          resetAt: analysis.resetAt,
          errorCode: analysis.errorCode,
          countSwitch: willSwitch,
          markUsed: true,
        });
      }

      if (analysis.state === MODEL_STATES.RATE_LIMITED) {
        logAiEvent("quota_reached", {
          modelId: model.id,
          limitType: analysis.limitType,
          errorCode: analysis.errorCode,
          resetAt: analysis.resetAt,
          status: error?.status ?? 429,
        });
      } else if (analysis.state) {
        logAiEvent("model_error", {
          modelId: model.id,
          limitType: analysis.limitType,
          errorCode: analysis.errorCode,
          status: error?.status ?? null,
        });
      }

      // 401/403 : erreur d'authentification globale, aucune rotation justifiée.
      if (analysis.abortRotation) {
        logAiEvent("rotation_aborted", { modelId: model.id, reason: analysis.errorCode });
        throw new AiUnavailableError("Classora AI n'est pas configuré correctement côté serveur.");
      }

      if (!rotatable) {
        // Suffisamment de texte a déjà été diffusé, ou erreur de requête non
        // liée à un quota : on ne tente pas un autre modèle (risque de doublon).
        logAiEvent("all_models_failed", { modelId: model.id, reason: analysis.errorCode });
        throw new AiUnavailableError();
      }

      if (!next) {
        logAiEvent("all_models_failed", { reason: "exhausted", errorCode: analysis.errorCode });
        throw new AiUnavailableError("Le fournisseur IA est temporairement saturé. Réessayez dans quelques instants.");
      }
      logAiEvent("model_fallback", {
        fromModel: model.id,
        toModel: next.id,
        limitType: analysis.limitType,
        errorCode: analysis.errorCode,
      });
    }
  }

  logAiEvent("all_models_failed", { reason: "exhausted" });
  throw new AiUnavailableError("Le fournisseur IA est temporairement saturé. Réessayez dans quelques instants.");
}

/** Instantané sûr pour la console d'administration technique (3 modèles). */
export async function getModelSnapshot(svc) {
  const { states, reactivated } = await getStateStore(svc).readStates();
  for (const modelId of reactivated) {
    logAiEvent("model_reactivated", { modelId, reason: "reset_reached" });
  }
  const priorityModel = GROQ_MODELS.find((entry) => isSelectable(states.find((s) => s.modelId === entry.id)));
  return {
    models: states.map((row) => ({
      ...row,
      label: modelLabel(row.modelId),
      isCurrentPriority: priorityModel?.id === row.modelId,
    })),
    priorityModelId: priorityModel?.id ?? null,
    configured: isAiConfigured(),
    generatedAt: new Date().toISOString(),
  };
}
