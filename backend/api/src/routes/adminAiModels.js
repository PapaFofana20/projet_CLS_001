/**
 * Supervision technique des modèles Groq de Classora AI (console admin).
 *
 * Expose uniquement l'état opérationnel (3 modèles, état, priorité active,
 * nombre de basculements, code de dernière erreur, réinitialisation estimée).
 * Aucune clé API, donnée scolaire ni information de consommation n'est exposée
 * aux élèves et aux professeurs : cette route est réservée aux agents admin.
 */

import { auditAdmin, requireAdminRole, requireSuperAdmin, serviceClient } from "../lib/authAdmin.js";
import { badRequest, methodNotAllowed, ok, route, serverError } from "../lib/http.js";
import { enforceRateLimit } from "../lib/rateLimit.js";
import { expectObject, requireString, ValidationError } from "../lib/validate.js";
import { isRegisteredModel, MODEL_STATES } from "../lib/ai/modelRegistry.js";
import { getModelSnapshot, logAiEvent } from "../lib/ai/modelManager.js";
import { getStateStore } from "../lib/ai/modelStateStore.js";

export default route(async (req, res) => {
  const svc = serviceClient();

  if (req.method === "GET") {
    const admin = await requireAdminRole(svc, req, res, ["admin", "superadmin"]);
    if (!admin) return;
    await enforceRateLimit(svc, `admin-ai-models-read:${admin.caller.id}`, 60, 300);
    return ok(res, await getModelSnapshot(svc));
  }

  if (req.method === "POST") {
    const admin = await requireSuperAdmin(svc, req, res);
    if (!admin) return;
    await enforceRateLimit(svc, `admin-ai-models-write:${admin.caller.id}`, 20, 300);

    let body;
    try {
      body = expectObject(req.body);
      const modelId = requireString(body, "modelId", "Le modèle", { min: 3, max: 80 });
      const action = requireString(body, "action", "L'action", { min: 1, max: 24 });
      if (!isRegisteredModel(modelId)) throw new ValidationError("Modèle inconnu du registre.");
      if (action !== "reactivate" && action !== "disable") throw new ValidationError("Action non autorisée.");

      const state = action === "reactivate" ? MODEL_STATES.AVAILABLE : MODEL_STATES.DISABLED;
      await getStateStore(svc).recordEvent({
        modelId,
        state,
        limitType: null,
        resetAt: null,
        errorCode: null,
        // La réactivation manuelle doit aussi effacer une limite encore active.
        force: action === "reactivate",
      });
      logAiEvent("model_state_changed", { modelId, reason: `admin_${action}` });
      await auditAdmin(svc, {
        actorId: admin.caller.id,
        actorRole: admin.agent.role,
        action: "ai_model_state_changed",
        entity: "ai",
        entityId: modelId,
        payload: { state },
      });
      return ok(res, await getModelSnapshot(svc));
    } catch (e) {
      if (e instanceof ValidationError) return badRequest(res, e.message);
      throw e;
    }
  }

  return methodNotAllowed(res);
});
