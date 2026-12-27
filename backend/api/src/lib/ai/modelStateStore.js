/**
 * Stockage partagé de l'état des modèles Groq.
 *
 * En production, l'état vit dans public.ai_model_states (PostgreSQL Supabase,
 * migration 00062) : toutes les instances Express voient le même état et les
 * mises à jour atomiques (RPC) évitent les pertes de compteurs sous concurrence.
 * Aucun Redis ni nouvelle infrastructure.
 *
 * Repli mémoire par processus UNIQUEMENT si la migration n'est pas encore
 * appliquée (même logique tolérante que platformSettings.js), afin de ne pas
 * rendre l'API indisponible lors d'un déploiement anticipé.
 */

import { GROQ_MODELS, MODEL_STATES } from "./modelRegistry.js";
import { logError } from "../http.js";

const TABLE_MISSING_RE = /does not exist|schema cache|relation .* not found|Could not find the table|function .* does not exist|permission denied/i;

/** Convertit une ligne SQL en objet applicatif (camelCase). */
export function mapStateRow(row) {
  if (!row) return null;
  return {
    modelId: row.model_id,
    priority: Number(row.priority),
    state: row.state,
    limitType: row.limit_type ?? null,
    lastError: row.last_error ?? null,
    lastUsedAt: row.last_used_at ?? null,
    resetAt: row.reset_at ?? null,
    switchCount: Number(row.switch_count ?? 0),
    updatedAt: row.updated_at ?? null,
  };
}

/** Magasin en mémoire (repli local / tests). */
export function createMemoryStore(now = () => Date.now()) {
  const rows = new Map(GROQ_MODELS.map((m) => [m.id, {
    modelId: m.id,
    priority: m.priority,
    state: MODEL_STATES.AVAILABLE,
    limitType: null,
    lastError: null,
    lastUsedAt: null,
    resetAt: null,
    switchCount: 0,
    updatedAt: null,
  }]));

  return {
    kind: "memory",
    async readStates() {
      const current = now();
      const reactivated = [];
      // Réactivation automatique dès que la fenêtre estimée est dépassée.
      for (const row of rows.values()) {
        if (
          row.state !== MODEL_STATES.DISABLED &&
          row.resetAt &&
          Date.parse(row.resetAt) <= current
        ) {
          row.state = MODEL_STATES.AVAILABLE;
          row.limitType = null;
          row.lastError = null;
          row.resetAt = null;
          reactivated.push(row.modelId);
        }
      }
      return { states: GROQ_MODELS.map((m) => ({ ...rows.get(m.id) })), reactivated };
    },
    async recordEvent({ modelId, state, limitType = null, resetAt = null, errorCode = null, countSwitch = false, markUsed = false, force = false }) {
      const row = rows.get(modelId);
      if (!row) return null;
      const currentMs = now();
      const isActiveLimit =
        row.state === MODEL_STATES.RATE_LIMITED ||
        row.state === MODEL_STATES.TEMPORARILY_UNAVAILABLE ||
        row.state === MODEL_STATES.AUTH_ERROR;
      // Une réponse réussie concurrente ne doit ni réactiver un modèle
      // désactivé par l'administration, ni effacer une limite encore active.
      const preserveDisabled = !force && row.state === MODEL_STATES.DISABLED && state !== MODEL_STATES.DISABLED;
      const preserveLimit =
        !force &&
        state === MODEL_STATES.AVAILABLE &&
        isActiveLimit &&
        Boolean(row.resetAt) &&
        Date.parse(row.resetAt) > currentMs;
      if (!preserveDisabled && !preserveLimit) {
        row.state = state;
        row.limitType = limitType;
        row.resetAt = resetAt;
        row.lastError = errorCode;
      }
      if (markUsed) row.lastUsedAt = new Date(currentMs).toISOString();
      if (countSwitch) row.switchCount += 1;
      row.updatedAt = new Date(currentMs).toISOString();
      return { ...row };
    },
  };
}

/**
 * Magasin PostgreSQL partagé. Si la RPC manque (migration non appliquée),
 * signale un avertissement unique et bascule sur le repli mémoire local.
 */
function createSharedStore(svc, memoryFallback) {
  let degraded = false;
  const store = {
    kind: "postgres",
    async readStates() {
      if (degraded) return memoryFallback.readStates();
      if (typeof svc?.rpc !== "function") {
        degrade("ai_model_states indisponible : repli mémoire local (migration 00062 à appliquer).");
        return memoryFallback.readStates();
      }
      try {
        // Une seule RPC atomique : réactivation des échéances + lecture triée.
        const nowIso = new Date().toISOString();
        const { data, error } = await svc.rpc("ai_reactivate_due_models");
        if (error) throw error;
        const rows = Array.isArray(data) ? data : data ? [data] : [];
        const byId = new Map(rows.map((r) => [r.model_id, mapStateRow(r)]));
        const rawById = new Map(rows.map((r) => [r.model_id, r]));
        const reactivated = rows.filter((r) => r.reactivated === true).map((r) => r.model_id);
        // Le registre reste la source de vérité pour l'ordre et l'ensemble des modèles.
        // Une ligne réactivée par la RPC vient de passer à l'état AVAILABLE.
        return {
          states: GROQ_MODELS.map((model) => {
            const row = byId.get(model.id);
            const raw = rawById.get(model.id);
            if (!row) {
              return {
                modelId: model.id,
                priority: model.priority,
                state: MODEL_STATES.AVAILABLE,
                limitType: null,
                lastError: null,
                lastUsedAt: null,
                resetAt: null,
                switchCount: 0,
                updatedAt: nowIso,
              };
            }
            return raw?.reactivated === true
              ? { ...row, state: MODEL_STATES.AVAILABLE }
              : row;
          }),
          reactivated,
        };
      } catch (e) {
        if (!TABLE_MISSING_RE.test(e?.message ?? "")) throw e;
        degrade("ai_model_states indisponible : repli mémoire local (migration 00062 à appliquer).");
        return memoryFallback.readStates();
      }
    },

    async recordEvent(event) {
      if (degraded || typeof svc?.rpc !== "function") return memoryFallback.recordEvent(event);
      try {
        const { data, error } = await svc.rpc("ai_record_model_event", {
          p_model_id: event.modelId,
          p_state: event.state,
          p_limit_type: event.limitType ?? null,
          p_reset_at: event.resetAt ?? null,
          p_error_code: event.errorCode ?? null,
          p_count_switch: Boolean(event.countSwitch),
          p_mark_used: Boolean(event.markUsed),
          p_force: Boolean(event.force),
        });
        if (error) throw error;
        return mapStateRow(Array.isArray(data) ? data[0] : data);
      } catch (e) {
        if (!TABLE_MISSING_RE.test(e?.message ?? "")) throw e;
        degrade("ai_record_model_event indisponible : repli mémoire local (migration 00062 à appliquer).");
        return memoryFallback.recordEvent(event);
      }
    },
  };

  function degrade(reason) {
    if (degraded) return;
    degraded = true;
    store.kind = "memory";
    // Message sanitisé : aucun secret ni contenu de conversation.
    logError("ai:model_state", new Error(reason));
  }
  return store;
}

/**
 * Repli mémoire par processus : UNE seule instance partagée entre les appels
 * d'un même processus Express (sinon un 429 sur un tour d'outil serait perdu
 * au tour suivant). En production multi-instances, PostgreSQL reste la source
 * de vérité partagée dès que la migration 00062 est appliquée.
 */
const processMemoryStore = createMemoryStore();

/** Sélectionne le magasin adapté (partagé si service Supabase fourni). */
export function getStateStore(svc) {
  return svc ? createSharedStore(svc, processMemoryStore) : processMemoryStore;
}
