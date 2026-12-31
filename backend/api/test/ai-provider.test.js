/**
 * Tests du routeur IA CrowLLM → Groq (ai-provider.js).
 *
 * Vérifie que :
 * - CrowLLM est utilisé en priorité quand il est configuré et disponible ;
 * - le basculement sur Groq n'a lieu que si CrowLLM échoue avant tout contenu ;
 * - si CrowLLM a déjà délivré du contenu, aucune bascule n'a lieu (re-lève) ;
 * - si aucun fournisseur n'est configuré, une erreur explicite est levée ;
 * - Groq est utilisé seul si seul GROQ_API_KEY est présent.
 *
 * Exécution : node --test backend/api/test/ai-provider.test.js
 */

import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import { AiUnavailableError } from "../src/lib/ai/baseProvider.js";

let crowllmCalls = 0;
let groqCalls = 0;
let crowllmShouldFail = false;
let crowllmDeliversContent = true;
let groqShouldFail = false;

let streamChatCompletion;

before(async () => {
  // Doubles des fournisseurs (posés AVANT l'import de ai-provider.js).
  mock.module("../src/lib/ai/crowllm-provider.js", {
    exports: {
      streamChatCompletion: async ({ onDelta }) => {
        crowllmCalls++;
        if (crowllmShouldFail) {
          if (crowllmDeliversContent && onDelta) onDelta("contenu partiel ");
          throw new AiUnavailableError("CrowLLM down", "crowllm");
        }
        if (onDelta) onDelta("réponse CrowLLM ");
        return { content: "réponse CrowLLM", toolCalls: [], finishReason: "stop" };
      },
    },
  });

  mock.module("../src/lib/ai/groq-provider.js", {
    exports: {
      streamChatCompletion: async ({ onDelta }) => {
        groqCalls++;
        if (groqShouldFail) throw new AiUnavailableError("Groq down", "groq");
        if (onDelta) onDelta("réponse Groq ");
        return { content: "réponse Groq", toolCalls: [], finishReason: "stop" };
      },
    },
  });

  const mod = await import("../src/lib/ai/ai-provider.js");
  streamChatCompletion = mod.streamChatCompletion;
});

after(() => {
  crowllmShouldFail = false;
  crowllmDeliversContent = true;
  groqShouldFail = false;
  crowllmCalls = 0;
  groqCalls = 0;
  delete process.env.CROWLLM_API_KEY;
  delete process.env.GROQ_API_KEY;
});

function envWith({ crowllmKey = "crowllm-test-key", groqKey = "groq-test-key" } = {}) {
  if (crowllmKey === null) delete process.env.CROWLLM_API_KEY;
  else process.env.CROWLLM_API_KEY = crowllmKey;
  if (groqKey === null) delete process.env.GROQ_API_KEY;
  else process.env.GROQ_API_KEY = groqKey;
  crowllmCalls = 0;
  groqCalls = 0;
}

test("CrowLLM est utilisé en priorité (aucun appel à Groq)", async () => {
  envWith();
  const result = await streamChatCompletion({
    messages: [{ role: "user", content: "Bonjour" }],
  });
  assert.equal(crowllmCalls, 1);
  assert.equal(groqCalls, 0);
  assert.equal(result.content, "réponse CrowLLM");
});

test("si CrowLLM échoue avant tout contenu, bascule sur Groq", async () => {
  envWith();
  crowllmShouldFail = true;
  crowllmDeliversContent = false;
  const result = await streamChatCompletion({
    messages: [{ role: "user", content: "Bonjour" }],
  });
  assert.equal(crowllmCalls, 1);
  assert.equal(groqCalls, 1);
  assert.equal(result.content, "réponse Groq");
});

test("si CrowLLM a déjà délivré du contenu, aucune bascule (re-lève l'erreur)", async () => {
  envWith();
  crowllmShouldFail = true;
  crowllmDeliversContent = true;
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiUnavailableError && error.message === "CrowLLM down"
  );
  assert.equal(crowllmCalls, 1);
  assert.equal(groqCalls, 0);
});

test("si aucun fournisseur n'est configuré, erreur explicite", async () => {
  envWith({ crowllmKey: null, groqKey: null });
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiUnavailableError && /Aucun fournisseur IA/.test(error.message)
  );
  assert.equal(crowllmCalls, 0);
  assert.equal(groqCalls, 0);
});

test("si seul Groq est configuré, Groq est utilisé", async () => {
  envWith({ crowllmKey: null });
  const result = await streamChatCompletion({
    messages: [{ role: "user", content: "Bonjour" }],
  });
  assert.equal(crowllmCalls, 0);
  assert.equal(groqCalls, 1);
  assert.equal(result.content, "réponse Groq");
});

test("si CrowLLM et Groq échouent tous deux, l'erreur Groq est remontée", async () => {
  envWith();
  crowllmShouldFail = true;
  crowllmDeliversContent = false;
  groqShouldFail = true;
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiUnavailableError && error.message === "Groq down"
  );
  assert.equal(crowllmCalls, 1);
  assert.equal(groqCalls, 1);
});
