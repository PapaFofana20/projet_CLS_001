/**
 * Tests du client unique Classora IA (ai-provider.js) : API CrowLLM officielle,
 * streaming SSE, modèles NVIDIA uniquement, erreurs normalisées.
 *
 * Exécution : node --test backend/api/test/ai-provider.test.js
 */

import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { streamChatCompletion } from "../src/lib/ai/ai-provider.js";
import {
  AI_CONFIG,
  CROWLLM_DEFAULT_BASE_URL,
  NVIDIA_FREE_MODELS,
  NVIDIA_MODELS,
  isAllowedModel,
  isNvidiaModel,
  resolveBaseUrl,
  resolveModel,
} from "../src/lib/ai/aiConfig.js";
import {
  AiAuthenticationError,
  AiUnavailableError,
} from "../src/lib/ai/baseProvider.js";

const realFetch = globalThis.fetch;
let lastRequest = null;

/** Remplace fetch par une réponse SSE construite à partir d'événements. */
function stubFetch({ status = 200, events = [], body = null } = {}) {
  lastRequest = null;
  globalThis.fetch = async (url, init) => {
    lastRequest = { url, init, json: JSON.parse(init.body) };
    if (body !== null) {
      return new Response(body, { status, headers: { "Content-Type": "text/html" } });
    }
    const sse = events.map((event) => `data: ${typeof event === "string" ? event : JSON.stringify(event)}\n\n`).join("");
    return new Response(sse, { status: 200, headers: { "Content-Type": "text/event-stream" } });
  };
}

function delta(value) {
  return { choices: [{ index: 0, delta: value, finish_reason: null }] };
}

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.CROWLLM_API_KEY;
  delete process.env.CROWLLM_BASE_URL;
  delete process.env.CROWLLM_MODEL;
  delete process.env.CROWLLM_MODEL_DEFAULT;
});

test("utilise l'API et l'URL officielles CrowLLM avec un modèle NVIDIA par défaut", async () => {
  process.env.CROWLLM_API_KEY = "cl_test_key";
  stubFetch({
    events: [
      delta({ role: "assistant", reasoning_content: "réflexion interne" }),
      delta({ content: "Bonjour" }),
      delta({ content: " !" }),
      { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
      "[DONE]",
    ],
  });

  const chunks = [];
  const result = await streamChatCompletion({
    messages: [{ role: "user", content: "Bonjour" }],
    onDelta: (text) => chunks.push(text),
  });

  assert.equal(lastRequest.url, `${CROWLLM_DEFAULT_BASE_URL}/chat/completions`);
  assert.equal(lastRequest.init.headers.Authorization, "Bearer cl_test_key");
  assert.equal(lastRequest.json.model, AI_CONFIG.model);
  assert.ok(isNvidiaModel(lastRequest.json.model));
  assert.equal(lastRequest.json.stream, true);
  assert.equal(lastRequest.json.temperature, 0.5);
  assert.equal(lastRequest.json.max_tokens, AI_CONFIG.maxTokens);
  assert.deepEqual(chunks, ["Bonjour", " !"]);
  assert.equal(result.content, "Bonjour !");
  assert.deepEqual(result.toolCalls, []);
  assert.equal(result.finishReason, "stop");
});

test("CROWLLM_BASE_URL et CROWLLM_MODEL (NVIDIA) sont respectés", async () => {
  process.env.CROWLLM_API_KEY = "cl_test_key";
  process.env.CROWLLM_BASE_URL = "https://api.exemple.test/v1/";
  process.env.CROWLLM_MODEL = "nemotron-3.5-lightning-30b-a3b:free";
  stubFetch({ events: [delta({ content: "OK" })] });

  await streamChatCompletion({ messages: [{ role: "user", content: "Test" }] });

  assert.equal(lastRequest.url, "https://api.exemple.test/v1/chat/completions");
  assert.equal(lastRequest.json.model, "nemotron-3.5-lightning-30b-a3b:free");
});

test("un modèle non NVIDIA ou hors liste blanche est refusé : repli sur le modèle NVIDIA par défaut", () => {
  assert.equal(resolveModel({ CROWLLM_MODEL: "gpt-4o" }), AI_CONFIG.model);
  assert.equal(resolveModel({ CROWLLM_MODEL: "deepseek-v4-flash-0731:free" }), AI_CONFIG.model);
  // NVIDIA mais non gratuit (sans :free) ou variante exclue (uncensored)
  assert.equal(resolveModel({ CROWLLM_MODEL: "nemotron-3-ultra-550b-a55b" }), AI_CONFIG.model);
  assert.equal(resolveModel({ CROWLLM_MODEL: "nemotron-3.5-bolt-e4b:free" }), AI_CONFIG.model);
  assert.equal(resolveModel({ CROWLLM_MODEL: "nemotron-3-ultra-550b-a55b-uncensored:free" }), AI_CONFIG.model);
  assert.equal(resolveModel({}), AI_CONFIG.model);
  assert.equal(isNvidiaModel("nemotron-3-ultra-550b-a55b:free"), true);
  assert.equal(isNvidiaModel("nvidia/nemotron-3-ultra-550b-a55b:free"), true);
  assert.equal(isNvidiaModel("nemotron-3-ultra-550b-a55b"), false);
  assert.equal(isNvidiaModel("llama-3.1-8b-instant"), false);
  assert.equal(isAllowedModel("nemotron-3-ultra-550b-a55b-uncensored:free"), false);
  assert.equal(resolveBaseUrl({}), CROWLLM_DEFAULT_BASE_URL);
});

test("seuls les modèles NVIDIA gratuits autorisés figurent dans la configuration", () => {
  // Les modèles autorisés sont un sous-ensemble du catalogue NVIDIA gratuit.
  for (const model of Object.values(NVIDIA_MODELS)) {
    assert.ok(NVIDIA_FREE_MODELS.includes(model), `${model} doit être un modèle NVIDIA gratuit du catalogue`);
    assert.ok(model.endsWith(":free"));
    assert.ok(isAllowedModel(model));
  }
  assert.equal(NVIDIA_MODELS.default, "nemotron-3.5-lightning-30b-a3b:free");
  assert.equal(Object.keys(NVIDIA_MODELS).length, 3);
  assert.equal(isAllowedModel("nemotron-3.5-bolt-e4b:free"), false);
});

test("un modèle passé explicitement par l'appelant est ignoré s'il n'est pas autorisé", async () => {
  process.env.CROWLLM_API_KEY = "cl_test_key";
  stubFetch({ events: [delta({ content: "OK" })] });

  await streamChatCompletion({ messages: [{ role: "user", content: "Test" }], model: "gpt-4o" });
  assert.equal(lastRequest.json.model, AI_CONFIG.model);

  await streamChatCompletion({
    messages: [{ role: "user", content: "Test" }],
    model: "nemotron-3.5-lightning-30b-a3b-uncensored:free",
  });
  assert.equal(lastRequest.json.model, AI_CONFIG.model);
});

test("assemble les appels d'outils streamés dans l'ordre", async () => {
  process.env.CROWLLM_API_KEY = "cl_test_key";
  stubFetch({
    events: [
      delta({ tool_calls: [{ index: 0, id: "call_1", type: "function", function: { name: "get_my_", arguments: "{" } }] }),
      delta({ tool_calls: [{ index: 0, function: { name: "profile", arguments: '"x":1}' } }] }),
      { choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] },
      "[DONE]",
    ],
  });

  const result = await streamChatCompletion({
    messages: [{ role: "user", content: "Profil ?" }],
    tools: [{ type: "function", function: { name: "get_my_profile", parameters: { type: "object", properties: {} } } }],
  });

  assert.equal(lastRequest.json.tools.length, 1);
  assert.equal(lastRequest.json.tool_choice, "auto");
  assert.deepEqual(result.toolCalls, [
    {
      id: "call_1",
      type: "function",
      function: { name: "get_my_profile", arguments: '{"x":1}' },
    },
  ]);
  assert.equal(result.finishReason, "tool_calls");
});

test("sans CROWLLM_API_KEY, échoue explicitement sans appel réseau", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("ne doit pas être appelé"); };
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiUnavailableError && /configuré/i.test(error.message),
  );
  assert.equal(called, false);
});

test("une erreur 401 devient une erreur d'authentification explicite", async () => {
  process.env.CROWLLM_API_KEY = "cl_mauvaise_cle";
  stubFetch({ status: 401, body: "Unauthorized" });
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiAuthenticationError && /CROWLLM_API_KEY/.test(error.message),
  );
});

test("une erreur 502 (HTML) devient une indisponibilité normalisée", async () => {
  process.env.CROWLLM_API_KEY = "cl_test_key";
  stubFetch({ status: 502, body: "<html>Bad gateway</html>" });
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiUnavailableError && !/Bad gateway/.test(error.message),
  );
});
