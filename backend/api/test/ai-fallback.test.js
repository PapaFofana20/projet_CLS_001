/**
 * Tests de rotation automatique entre les trois modèles Groq de Classora AI.
 *
 * Couvre les 10 scénarios obligatoires :
 *  1. premier modèle répond normalement ;
 *  2. limite du 1er modèle → 2e modèle ;
 *  3. limites des 2 premiers → 3e modèle ;
 *  4. les 3 indisponibles → erreur propre ;
 *  5. retour automatique à la priorité 1 après réinitialisation ;
 *  6. 401 sans rotation injustifiée ;
 *  7. 429 avec limite temporaire correctement interprétée ;
 *  8. appel d'outil non répété après basculement ;
 *  9. contexte de conversation conservé ;
 * 10. permissions identiques après chaque changement de modèle.
 * (Les scénarios 8 à 10 sont vérifiés de bout en bout dans ai-fallback-route.test.js.)
 *
 * Exécution : node --test backend/api/test/ai-fallback.test.js
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { GROQ_MODELS, MODEL_STATES } from "../src/lib/ai/modelRegistry.js";
import { analyzeQuotaError, analyzeSuccessHeaders, extractSafeErrorHint, parseDurationMs, readRateLimitSignals } from "../src/lib/ai/quotaAnalysis.js";
import { createMemoryStore, getStateStore } from "../src/lib/ai/modelStateStore.js";
import { AiUnavailableError, GroqProviderError } from "../src/lib/ai/groq.js";
import { runWithFallback, selectModel } from "../src/lib/ai/modelManager.js";
import { groqToolDefinitions } from "../src/lib/ai/toolRegistry.js";

// Garde-fou : aucun module applicatif ne doit démarrer un serveur sur 3000.
Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "0",
});

const [PRIMARY, SECONDARY, TERTIARY] = GROQ_MODELS;
const MESSAGES = [{ role: "system", content: "Instructions système" }, { role: "user", content: "Bonjour" }];
const TOOLS = groqToolDefinitions({ group: "directeur" });

function providerError(status, headers = {}, errorClass = "RateLimitError", hint = "") {
  return new GroqProviderError({ status, headers, errorClass, hint });
}

function fakeCall(handler) {
  const calls = [];
  const fn = async (args) => {
    calls.push(args);
    return handler(args, calls.length);
  };
  return { fn, calls };
}

const okResult = { content: "Réponse", toolCalls: [], finishReason: "stop" };

/* ------------------------------------------------------------------ */
/* Parsing des en-têtes et classification (scénario 7)                   */
/* ------------------------------------------------------------------ */

test("parseDurationMs interprète les durées Groq et les dates HTTP", () => {
  const now = Date.parse("2026-12-27T12:00:00.000Z");
  assert.equal(parseDurationMs("45s", now), 45_000);
  assert.equal(parseDurationMs("1m12s", now), 72_000);
  assert.equal(parseDurationMs("2m 30s", now), 150_000);
  assert.equal(parseDurationMs("1h2m3s", now), 3_723_000);
  assert.equal(parseDurationMs("1d", now), 86_400_000);
  assert.equal(parseDurationMs("30", now), 30_000);
  assert.equal(parseDurationMs("500ms", now), 500);
  assert.equal(parseDurationMs("1.5s", now), 1_500);
  assert.equal(parseDurationMs("Sun, 27 Dec 2026 12:01:00 GMT", now), 60_000);
  assert.equal(parseDurationMs("indéfini", now), null);
});

test("scénario 7 — une 429 temporaire est interprétée via retry-after et x-ratelimit-*", () => {
  const headers = new Headers({
    "retry-after": "45",
    "x-ratelimit-remaining-requests": "0",
    "x-ratelimit-remaining-tokens": "8192",
    "x-ratelimit-reset-requests": "45s",
    "x-ratelimit-reset-tokens": "1m10s",
  });
  const signals = readRateLimitSignals(headers);
  assert.equal(signals.remainingRequests, 0);
  assert.equal(signals.remainingTokens, 8192);
  assert.equal(signals.retryAfterMs, 45_000);
  assert.equal(signals.resetRequestsMs, 45_000);
  assert.equal(signals.resetTokensMs, 70_000);

  const analysis = analyzeQuotaError({ status: 429, headers, errorClass: "RateLimitError", hint: "rate limit" });
  assert.equal(analysis.state, MODEL_STATES.RATE_LIMITED);
  assert.equal(analysis.limitType, "minute");
  assert.equal(analysis.rotatable, true);
  assert.ok(analysis.resetAt);
  assert.ok(Date.parse(analysis.resetAt) - Date.now() <= 75_000);
  assert.ok(!/rate limit/.test(analysis.errorCode));
});

test("distingue limite journalière, limite de tokens et indisponibilité fournisseur", () => {
  const daily = analyzeQuotaError({
    status: 429,
    headers: { "x-ratelimit-remaining-requests": "0", "x-ratelimit-reset-requests": "1d2h" },
  });
  assert.equal(daily.limitType, "daily");
  assert.equal(daily.state, MODEL_STATES.RATE_LIMITED);

  const tokens = analyzeQuotaError({
    status: 429,
    headers: { "x-ratelimit-remaining-tokens": "0", "x-ratelimit-reset-tokens": "2m" },
  });
  assert.equal(tokens.limitType, "tokens");

  const provider = analyzeQuotaError({ status: 503, errorClass: "InternalServerError" });
  assert.equal(provider.state, MODEL_STATES.TEMPORARILY_UNAVAILABLE);
  assert.equal(provider.limitType, "provider");
  assert.equal(provider.rotatable, true);

  const modelMissing = analyzeQuotaError({ status: 404, hint: "model does not exist" });
  assert.equal(modelMissing.limitType, "model_not_found");
  assert.equal(modelMissing.rotatable, true);

  // Le corps 429 est résumé en indicateurs génériques, jamais recopié.
  const dailyTokens = analyzeQuotaError({ status: 429, hint: extractSafeErrorHint("Rate limit reached: tokens per day (TPD) exceeded for model") });
  assert.equal(dailyTokens.limitType, "daily");
  assert.equal(dailyTokens.resetAt !== null, true);
  assert.equal(extractSafeErrorHint("secret conversation content"), "");

  const badRequest = analyzeQuotaError({ status: 400, errorClass: "BadRequestError", hint: "invalid arguments" });
  assert.equal(badRequest.rotatable, false);
  assert.equal(badRequest.state, null);
});

test("les en-têtes d'une réponse réussie permettent d'anticiper une limite épuisée", () => {
  assert.equal(analyzeSuccessHeaders({ "x-ratelimit-remaining-requests": "12" }), null);
  const throttled = analyzeSuccessHeaders({
    "x-ratelimit-remaining-requests": "0",
    "x-ratelimit-reset-requests": "30s",
  });
  assert.equal(throttled.state, MODEL_STATES.RATE_LIMITED);
  assert.equal(throttled.limitType, "requests");
});

/* ------------------------------------------------------------------ */
/* Scénarios 1 à 6 : sélection et basculement                            */
/* ------------------------------------------------------------------ */

test("scénario 1 — le premier modèle répond normalement", async () => {
  const store = createMemoryStore();
  const { fn, calls } = fakeCall(async () => okResult);
  const { result, model } = await runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn });
  assert.deepEqual(result, okResult);
  assert.equal(model.id, PRIMARY.id);
  assert.equal(calls.length, 1);
  const state = (await store.readStates()).states[0];
  assert.equal(state.state, MODEL_STATES.AVAILABLE);
  assert.ok(state.lastUsedAt);
});

test("scénario 2 — le premier modèle atteint sa limite : passage au deuxième", async () => {
  const store = createMemoryStore();
  const { fn, calls } = fakeCall(async ({ model }, attempt) => {
    if (model.id === PRIMARY.id) {
      throw providerError(429, { "retry-after": "12s", "x-ratelimit-remaining-requests": "0" });
    }
    return { ...okResult, content: `Réponse ${attempt}` };
  });
  const { result, model } = await runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn });
  assert.equal(model.id, SECONDARY.id);
  assert.equal(result.content, "Réponse 2");
  assert.deepEqual(calls.map((c) => c.model.id), [PRIMARY.id, SECONDARY.id]);
  const states = (await store.readStates()).states;
  assert.equal(states[0].state, MODEL_STATES.RATE_LIMITED);
  assert.equal(states[0].limitType, "minute");
  assert.equal(states[0].switchCount, 1);
  assert.ok(states[0].resetAt);
  assert.equal(states[1].state, MODEL_STATES.AVAILABLE);
});

test("scénario 3 — les deux premiers modèles sont limités : passage au troisième", async () => {
  const store = createMemoryStore();
  const { fn, calls } = fakeCall(async ({ model }) => {
    if (model.id === TERTIARY.id) return okResult;
    throw providerError(429, { "x-ratelimit-remaining-requests": "0", "x-ratelimit-reset-requests": "2m" });
  });
  const { model } = await runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn });
  assert.equal(model.id, TERTIARY.id);
  assert.deepEqual(calls.map((c) => c.model.id), GROQ_MODELS.map((m) => m.id));
  const states = (await store.readStates()).states;
  assert.equal(states[0].switchCount, 1);
  assert.equal(states[1].switchCount, 1);
  assert.equal(states[2].switchCount, 0);
});

test("scénario 4 — les trois modèles sont indisponibles : message d'erreur propre", async () => {
  const store = createMemoryStore();
  const { fn, calls } = fakeCall(async () => {
    throw providerError(429, { "retry-after": "10s" });
  });
  await assert.rejects(
    () => runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn }),
    (e) => e instanceof AiUnavailableError && /saturé|indisponible/i.test(e.message) && !/429|key|groq/i.test(e.message),
  );
  assert.equal(calls.length, 3, "aucune boucle infinie de tentatives");
  const rows = (await store.readStates()).states;
  for (const row of rows) {
    assert.equal(row.state, MODEL_STATES.RATE_LIMITED);
  }
  // Seuls les deux premiers modèles ont réellement basculé vers un suivant.
  assert.deepEqual(rows.map((r) => r.switchCount), [1, 1, 0]);
});

test("une indisponibilité fournisseur (503) bascule vers le modèle suivant", async () => {
  const store = createMemoryStore();
  const { fn, calls } = fakeCall(async ({ model }) => {
    if (model.id === PRIMARY.id) throw providerError(503, {}, "InternalServerError");
    return okResult;
  });
  const { model } = await runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn });
  assert.equal(model.id, SECONDARY.id);
  assert.equal(calls.length, 2);
  const states = (await store.readStates()).states;
  assert.equal(states[0].state, MODEL_STATES.TEMPORARILY_UNAVAILABLE);
  assert.equal(states[0].limitType, "provider");
  assert.equal(states[0].switchCount, 1);
});

test("un flux déjà partiellement diffusé ne déclenche pas de rotation (pas de doublon)", async () => {
  const store = createMemoryStore();
  const deltas = [];
  const { fn, calls } = fakeCall(async ({ onDelta, onStreamStart }) => {
    onStreamStart?.();
    onDelta?.("Début de réponse");
    throw providerError(429, { "retry-after": "5s" });
  });
  await assert.rejects(
    () => runWithFallback({ store, messages: MESSAGES, tools: TOOLS, onDelta: (t) => deltas.push(t), callModel: fn }),
    (e) => e instanceof AiUnavailableError,
  );
  assert.equal(calls.length, 1);
  assert.deepEqual(deltas, ["Début de réponse"]);
  const states = (await store.readStates()).states;
  assert.equal(states[0].state, MODEL_STATES.RATE_LIMITED);
  assert.equal(states[0].switchCount, 0);
});

test("une réponse concurrente ne réactive ni un modèle DISABLED ni une limite active", async () => {
  const store = createMemoryStore();
  await store.recordEvent({ modelId: PRIMARY.id, state: MODEL_STATES.DISABLED });
  await store.recordEvent({ modelId: PRIMARY.id, state: MODEL_STATES.AVAILABLE, markUsed: true });
  assert.equal((await store.readStates()).states[0].state, MODEL_STATES.DISABLED);
  await store.recordEvent({ modelId: PRIMARY.id, state: MODEL_STATES.AVAILABLE, force: true });
  assert.equal((await store.readStates()).states[0].state, MODEL_STATES.AVAILABLE);

  const future = new Date(Date.now() + 60_000).toISOString();
  await store.recordEvent({ modelId: SECONDARY.id, state: MODEL_STATES.RATE_LIMITED, limitType: "minute", resetAt: future, errorCode: "quota_minute" });
  await store.recordEvent({ modelId: SECONDARY.id, state: MODEL_STATES.AVAILABLE, markUsed: true });
  assert.equal((await store.readStates()).states[1].state, MODEL_STATES.RATE_LIMITED);
  await store.recordEvent({ modelId: SECONDARY.id, state: MODEL_STATES.AVAILABLE, force: true });
  assert.equal((await store.readStates()).states[1].state, MODEL_STATES.AVAILABLE);
});

test("scénario 5 — le premier modèle retrouve son quota : retour automatique à la priorité 1", async () => {
  const store = createMemoryStore();
  const resetAt = new Date(Date.now() - 1000).toISOString();
  await store.recordEvent({ modelId: PRIMARY.id, state: MODEL_STATES.RATE_LIMITED, limitType: "daily", resetAt, errorCode: "quota_daily", countSwitch: true });
  await store.recordEvent({ modelId: SECONDARY.id, state: MODEL_STATES.RATE_LIMITED, limitType: "daily", resetAt, errorCode: "quota_daily", countSwitch: true });

  const { fn, calls } = fakeCall(async () => okResult);
  const { model, states } = await runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn });
  assert.equal(model.id, PRIMARY.id, "le modèle prioritaire est réintégré sans intervention");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model.id, PRIMARY.id);
  assert.deepEqual(states.map((s) => s.state), [MODEL_STATES.AVAILABLE, MODEL_STATES.AVAILABLE, MODEL_STATES.AVAILABLE]);

  const selected = await selectModel({ store });
  assert.equal(selected.model.id, PRIMARY.id);
});

test("scénario 6 — une erreur 401 ne déclenche pas une rotation injustifiée", async () => {
  const store = createMemoryStore();
  const { fn, calls } = fakeCall(async () => {
    throw providerError(401, {}, "AuthenticationError");
  });
  await assert.rejects(
    () => runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn }),
    (e) => e instanceof AiUnavailableError && /configuré/i.test(e.message),
  );
  assert.equal(calls.length, 1, "aucune rotation après 401");
  const state = (await store.readStates()).states[0];
  assert.equal(state.state, MODEL_STATES.AUTH_ERROR);
  assert.equal(state.switchCount, 0);
  assert.ok(state.resetAt, "réactivation automatique après fenêtre courte");
});

test("un modèle DISABLED par l'administration est ignoré", async () => {
  const store = createMemoryStore();
  await store.recordEvent({ modelId: PRIMARY.id, state: MODEL_STATES.DISABLED });
  const { fn, calls } = fakeCall(async () => okResult);
  const { model } = await runWithFallback({ store, messages: MESSAGES, tools: TOOLS, callModel: fn });
  assert.equal(model.id, SECONDARY.id);
  assert.equal(calls.length, 1);
});

/* ------------------------------------------------------------------ */
/* État partagé multi-instances (PostgreSQL)                            */
/* ------------------------------------------------------------------ */

test("l'état partagé utilise les RPC PostgreSQL atomiques et réactive les échéances", async () => {
  const rows = GROQ_MODELS.map((m, i) => ({
    model_id: m.id,
    priority: m.priority,
    state: i === 0 ? MODEL_STATES.RATE_LIMITED : MODEL_STATES.AVAILABLE,
    limit_type: i === 0 ? "daily" : null,
    last_error: i === 0 ? "quota_daily" : null,
    last_used_at: null,
    reset_at: i === 0 ? new Date(Date.now() - 1000).toISOString() : null,
    switch_count: i === 0 ? 4 : 0,
    created_at: null,
    updated_at: null,
    reactivated: i === 0,
  }));
  const calls = [];
  const svc = {
    rpc: async (name, params) => {
      calls.push({ name, params });
      if (name === "ai_reactivate_due_models") return { data: rows, error: null };
      if (name === "ai_record_model_event") return { data: rows[0], error: null };
      return { data: null, error: { message: "unknown rpc" } };
    },
  };
  const store = getStateStore(svc);
  assert.equal(store.kind, "postgres");
  const { states, reactivated } = await store.readStates();
  assert.deepEqual(reactivated, [PRIMARY.id]);
  assert.equal(states[0].state, MODEL_STATES.AVAILABLE);
  assert.equal(states[0].switchCount, 4);
  await store.recordEvent({ modelId: PRIMARY.id, state: MODEL_STATES.RATE_LIMITED, limitType: "minute", resetAt: new Date(Date.now() + 60_000).toISOString(), errorCode: "quota_minute", countSwitch: true, markUsed: true });
  assert.equal(calls[1].name, "ai_record_model_event");
  assert.equal(calls[1].params.p_count_switch, true);
});


test("le registre reste la source unique des trois modèles dans l'ordre de priorité", () => {
  assert.equal(GROQ_MODELS.length, 3);
  assert.deepEqual(GROQ_MODELS.map((m) => m.priority), [1, 2, 3]);
  assert.ok(!GROQ_MODELS[2].supportsReasoningControls);
  assert.ok(GROQ_MODELS[0].supportsReasoningControls);
});
