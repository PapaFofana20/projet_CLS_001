/**
 * Intégration bout-en-bout de la rotation Classora AI (scénarios 8, 9, 10).
 *
 * Le VRAI SDK Groq est utilisé contre un serveur HTTP local qui reproduit le
 * protocole Chat Completions en streaming : appel d'outil au 1er tour, 429
 * temporaire du modèle principal au 2e tour, réponse SSE du modèle de secours.
 * On vérifie ainsi le streaming réel, la lecture des en-têtes 429, l'absence
 * de double exécution d'outil, la conservation du contexte et des permissions.
 *
 * Exécution : node --experimental-test-module-mocks --test backend/api/test/ai-fallback-route.test.js
 */

import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { randomUUID } from "node:crypto";

import { GROQ_MODELS, modelLabel } from "../src/lib/ai/modelRegistry.js";

const [PRIMARY, SECONDARY] = GROQ_MODELS;
const groqRequests = [];
const toolCallsDone = [];
const conversations = new Map();
const messages = new Map();
let groqServer;
let server;
let baseUrl;

function makeQuery(table) {
  const rows = () => Array.from(table === "ai_conversations" ? conversations.values() : messages.values());
  let op = "select";
  const filters = {};
  let payload = null;
  let orderCol = null;
  let asc = true;
  let limit = null;
  let unique = false;
  const run = async () => {
    if (op === "insert") {
      const created = (Array.isArray(payload) ? payload : [payload]).map((row) => ({
        id: randomUUID(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...row,
      }));
      for (const row of created) (table === "ai_conversations" ? conversations : messages).set(row.id, row);
      return { data: unique ? created[0] ?? null : created, error: null };
    }
    let result = rows().filter((r) => Object.entries(filters).every(([k, v]) => r[k] === v));
    if (op === "delete") for (const r of result) (table === "ai_conversations" ? conversations : messages).delete(r.id);
    else if (orderCol) result.sort((a, b) => String(a[orderCol]).localeCompare(String(b[orderCol])) * (asc ? 1 : -1));
    if (limit) result = result.slice(0, limit);
    return { data: unique ? result[0] ?? null : result, error: null };
  };
  const q = {
    select: () => q,
    insert: (v) => { op = "insert"; payload = v; return q; },
    delete: () => { op = "delete"; return q; },
    eq: (k, v) => { filters[k] = v; return q; },
    order: (col, o) => { orderCol = col; asc = o?.ascending !== false; return q; },
    limit: (n) => { limit = n; return q; },
    maybeSingle: async () => { unique = true; return run(); },
    single: async () => { unique = true; return run(); },
    then: (resolve, reject) => run().then(resolve, reject),
  };
  return q;
}

function sendSse(res, model, chunks) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "x-ratelimit-limit-requests": "1000",
    "x-ratelimit-remaining-requests": "999",
    "x-ratelimit-limit-tokens": "100000",
    "x-ratelimit-remaining-tokens": "99000",
    "x-ratelimit-reset-requests": "1m",
    "x-ratelimit-reset-tokens": "1m",
  });
  for (const chunk of chunks) {
    const payload = {
      id: "chatcmpl-test",
      object: "chat.completion.chunk",
      created: Math.floor(Date.now() / 1000),
      model,
      ...chunk,
    };
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
  res.write("data: [DONE]\n\n");
  res.end();
}

function chunk(delta, finishReason = null) {
  return { choices: [{ index: 0, delta, finish_reason: finishReason }] };
}

function startFakeGroq() {
  return new Promise((resolve) => {
    groqServer = http.createServer(async (req, res) => {
      if (req.method !== "POST") {
        res.writeHead(404).end();
        return;
      }
      let raw = "";
      for await (const part of req) raw += part;
      let body = {};
      try { body = JSON.parse(raw); } catch { /* requête invalide simulée */ }
      const requestMessages = Array.isArray(body.messages) ? body.messages : [];
      groqRequests.push({
        model: body.model,
        messages: structuredClone(requestMessages),
        tools: structuredClone(body.tools ?? []),
      });
      const last = requestMessages[requestMessages.length - 1];

      // 1er tour : appel d'outil streamé, fragments comme le fait un vrai modèle.
      if (last?.role !== "tool") {
        sendSse(res, body.model, [
          chunk({
            role: "assistant",
            content: null,
            tool_calls: [{ index: 0, id: "call-unique", type: "function", function: { name: "get_my_profile", arguments: "" } }],
          }),
          chunk({ tool_calls: [{ index: 0, function: { arguments: "{}" } }] }),
          chunk({}, "tool_calls"),
        ]);
        return;
      }

      // 2e tour : le modèle principal dépasse sa limite par minute.
      if (body.model === PRIMARY.id) {
        res.writeHead(429, {
          "Content-Type": "application/json",
          "retry-after": "20",
          "x-ratelimit-remaining-requests": "0",
          "x-ratelimit-reset-requests": "20s",
          "x-ratelimit-remaining-tokens": "100",
          "x-ratelimit-reset-tokens": "20s",
        });
        res.end(JSON.stringify({
          error: {
            message: "Rate limit reached for model on requests per minute (RPM): Limit 1000, Used 1000.",
            type: "rate_limit_error",
          },
        }));
        return;
      }

      // 2e tour : réponse progressive du modèle de secours.
      sendSse(res, body.model, [
        chunk({ role: "assistant", content: "Réponse " }),
        chunk({ content: "après outil." }),
        chunk({}, "stop"),
      ]);
    });
    groqServer.listen(0, "127.0.0.1", () => {
      const address = groqServer.address();
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

before(async () => {
  const groqBaseUrl = await startFakeGroq();
  Object.assign(process.env, {
    NODE_ENV: "test",
    PORT: "0",
    SUPABASE_URL: "https://test.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    FRONTEND_ORIGIN: "https://ecole.test",
    GROQ_API_KEY: "test-groq-key",
    GROQ_BASE_URL: groqBaseUrl,
  });

  const realAuth = await import("../src/lib/auth.js");
  mock.module("../src/lib/auth.js", { exports: { ...realAuth, audit: async () => {} } });
  const realRateLimit = await import("../src/lib/rateLimit.js");
  mock.module("../src/lib/rateLimit.js", { exports: { ...realRateLimit, enforceRateLimit: async () => {} } });

  const realPermissions = await import("../src/lib/ai/permissions.js");
  const ctx = {
    userId: "prof-1", schoolId: "ecole-a", role: "professeur", group: "professeur",
    teacherId: null, studentId: null, parentId: null, schoolName: "École Test",
    svc: { from: makeQuery },
  };
  mock.module("../src/lib/ai/permissions.js", {
    exports: {
      ...realPermissions,
      resolveAiContext: async (req, res, helpers) => {
        if (req.headers["x-test-user"] !== "prof-1") { helpers.unauthorized(res); return null; }
        return ctx;
      },
    },
  });

  const realExecutor = await import("../src/lib/ai/toolExecutor.js");
  mock.module("../src/lib/ai/toolExecutor.js", {
    exports: {
      ...realExecutor,
      executeTool: async (callCtx, _req, tool, raw) => {
        toolCallsDone.push({ tool: tool.name, group: callCtx.group, schoolId: callCtx.schoolId, raw });
        return { ok: true, data: { role: callCtx.group, schoolId: callCtx.schoolId } };
      },
    },
  });

  const { app } = await import("../src/index.js");
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (groqServer) await new Promise((resolve) => groqServer.close(resolve));
});

test("scénarios 8, 9, 10 — vrai streaming Groq : basculement après outil sans doublon, contexte et permissions conservés", async () => {
  const res = await fetch(`${baseUrl}/api/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-test-user": "prof-1" },
    body: JSON.stringify({ message: "Quel est mon profil ?" }),
  });
  const events = (await res.text()).split("\n").filter(Boolean).map((l) => JSON.parse(l));

  assert.equal(res.status, 200);
  const types = events.map((e) => e.type);
  assert.equal(types[0], "conversation");
  assert.equal(types[1], "user_message");
  assert.ok(types.includes("tool_start") && types.includes("tool_result"));
  const done = events.find((e) => e.type === "done");
  assert.ok(done);

  // Scénario 8 : un seul appel d'outil, exécuté une seule fois malgré la
  // bascule après le tour d'outil ; aucune réponse partielle dupliquée.
  assert.equal(toolCallsDone.length, 1);
  assert.equal(toolCallsDone[0].tool, "get_my_profile");
  assert.equal(toolCallsDone[0].raw, "{}");
  assert.equal(events.filter((e) => e.type === "tool_result").length, 1);
  assert.equal(events.filter((e) => e.type === "tool_start").length, 1);
  assert.equal(events.filter((e) => e.type === "delta").map((e) => e.text).join(""), "Réponse après outil.");
  assert.equal(done.content, "Réponse après outil.");
  assert.equal(done.model, modelLabel(SECONDARY.id));

  // Le vrai SDK a bien appelé le principal (outil), puis le principal (429)
  // et enfin le modèle de secours (réponse).
  assert.deepEqual(groqRequests.map((r) => r.model), [PRIMARY.id, PRIMARY.id, SECONDARY.id]);
  const rejected = groqRequests[1];
  const fallback = groqRequests[2];

  // Scénario 9 : contexte strictement identique avant/après bascule.
  assert.deepEqual(rejected.messages, fallback.messages);
  assert.match(fallback.messages[0].content, /Classora/);
  assert.equal(fallback.messages[1].content, "Quel est mon profil ?");
  assert.equal(fallback.messages[2].role, "assistant");
  assert.equal(fallback.messages[2].tool_calls[0].id, "call-unique");
  assert.equal(fallback.messages[2].tool_calls[0].function.name, "get_my_profile");
  assert.equal(fallback.messages[3].role, "tool");
  assert.equal(fallback.messages[3].tool_call_id, "call-unique");
  assert.match(fallback.messages[3].content, /"schoolId":"ecole-a"/);

  // Scénario 10 : mêmes définitions d'outils et mêmes permissions pour tous.
  for (const request of groqRequests) {
    assert.deepEqual(request.tools, groqRequests[0].tools);
    assert.ok(request.tools.some((t) => t.function?.name === "get_my_profile"));
    assert.ok(!request.tools.some((t) => t.function?.name === "get_teacher_information"));
  }
  assert.equal(toolCallsDone[0].group, "professeur");
  assert.equal(toolCallsDone[0].schoolId, "ecole-a");
});
