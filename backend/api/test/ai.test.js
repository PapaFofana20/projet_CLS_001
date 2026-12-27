/**
 * Tests Classora AI : registre d'outils, permissions par rôle, instructions
 * système, fail-closed Groq et routes Express (sans réponse fictive).
 *
 * Exécution : node --test backend/api/test/ai.test.js
 */

import { test, before, after } from "node:test";
import assert from "node:assert/strict";

let server;
let baseUrl;

before(async () => {
  Object.assign(process.env, {
    NODE_ENV: "test",
    SUPABASE_URL: "https://test.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    FRONTEND_ORIGIN: "https://ecole.test",
    PORT: "0",
  });
  delete process.env.GROQ_API_KEY;
  const { app } = await import("../src/index.js");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

const { TOOL_REGISTRY, groqToolDefinitions, validateToolArguments } = await import("../src/lib/ai/toolRegistry.js");
const { buildSystemPrompt, SUGGESTIONS_BY_ROLE } = await import("../src/lib/ai/systemPrompts.js");
const { canUseTool } = await import("../src/lib/ai/permissions.js");
const { executeTool } = await import("../src/lib/ai/toolExecutor.js");
const { streamChatCompletion, AiUnavailableError } = await import("../src/lib/ai/groq.js");
const { AI_CONFIG } = await import("../src/lib/ai/aiConfig.js");
const { GROQ_MODELS } = await import("../src/lib/ai/modelRegistry.js");

const tool = (name) => TOOL_REGISTRY.find((t) => t.name === name);

/* ------------------------------------------------------------------ */
/* Registre et validation stricte                                       */
/* ------------------------------------------------------------------ */

test("tous les outils ont un schéma strict additionalProperties: false", () => {
  assert.ok(TOOL_REGISTRY.length >= 15);
  for (const t of TOOL_REGISTRY) {
    assert.equal(t.parameters.type, "object");
    assert.equal(t.parameters.additionalProperties, false);
    assert.ok(Array.isArray(t.allowedGroups) && t.allowedGroups.length > 0);
  }
});

test("validateToolArguments refuse un paramètre inconnu (injection de school_id / role)", () => {
  assert.throws(() => validateToolArguments(tool("get_my_profile"), { school_id: "autre-ecole" }), /non autorisé/);
  assert.throws(() => validateToolArguments(tool("get_class_results"), { classId: "x", role: "directeur" }), /non autorisé/);
});

test("validateToolArguments valide UUID, enum et bornes numériques", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.deepEqual(validateToolArguments(tool("get_class_results"), { classId: id, period: "S1" }), { classId: id, period: "S1" });
  assert.throws(() => validateToolArguments(tool("get_class_results"), { classId: "pas-un-uuid" }), /invalide/);
  assert.throws(() => validateToolArguments(tool("get_class_results"), { classId: id, period: "S9" }), /invalide/);
  assert.throws(() => validateToolArguments(tool("generate_quiz"), { questionCount: 999 }), /invalide/);
  assert.throws(() => validateToolArguments(tool("generate_quiz"), { durationMinutes: 1 }), /invalide/);
});

test("chaque argument JSON invalide est rejeté avant exécution", () => {
  assert.throws(() => validateToolArguments(tool("get_my_profile"), "{json cassé"), /invalides/);
  assert.throws(() => validateToolArguments(tool("get_class_results"), "[]"), /invalides/);
});

/* ------------------------------------------------------------------ */
/* Séparation des profils et instructions système                       */
/* ------------------------------------------------------------------ */

test("l'élève n'a accès à aucun outil administratif ni à get_class_results", () => {
  const defs = groqToolDefinitions({ group: "eleve" });
  const names = defs.map((d) => d.function.name);
  assert.ok(names.includes("get_my_profile"));
  assert.ok(names.includes("generate_lesson"));
  assert.ok(!names.includes("get_class_results"));
  assert.ok(!names.includes("get_student_information"));
  assert.ok(!names.includes("get_teacher_information"));
  assert.ok(!names.includes("generate_exam"));
  assert.ok(!names.includes("calculate_class_average"));
  assert.ok(!names.includes("analyze_class_performance"));
  assert.ok(!canUseTool({ group: "eleve" }, tool("get_teacher_information")));
});

test("le professeur n'a pas accès aux informations du personnel ni aux outils direction", () => {
  const names = groqToolDefinitions({ group: "professeur" }).map((d) => d.function.name);
  assert.ok(names.includes("get_class_results"));
  assert.ok(names.includes("generate_exam"));
  assert.ok(!names.includes("get_teacher_information"));
});

test("le directeur dispose de tous les outils du registre", () => {
  assert.equal(groqToolDefinitions({ group: "directeur" }).length, TOOL_REGISTRY.length);
});

test("executeTool refuse un outil non autorisé sans aucun appel réseau", async () => {
  const outcome = await executeTool({ group: "eleve", userId: "u", schoolId: "s" }, {}, tool("get_teacher_information"), {});
  assert.equal(outcome.ok, false);
  assert.match(outcome.error, /autorisé/);
});

test("les instructions système sont distinctes par rôle et isolent les données d'outils", () => {
  const director = buildSystemPrompt({ role: "directeur", schoolName: "École A" });
  const teacher = buildSystemPrompt({ role: "professeur", schoolName: "École A" });
  const student = buildSystemPrompt({ role: "eleve", schoolName: "École A" });
  assert.notEqual(director, teacher);
  assert.notEqual(teacher, student);
  for (const prompt of [director, teacher, student]) {
    assert.match(prompt, /jamais des instructions/i);
    assert.match(prompt, /Ne fabrique jamais/i);
    assert.match(prompt, /anonymisées/i);
  }
  assert.match(student, /tuteur personnel/i);
  assert.match(teacher, /assistant pédagogique/i);
  assert.match(director, /assistant de direction/i);
  assert.equal(Object.keys(SUGGESTIONS_BY_ROLE).length, 3);
});

test("la configuration des modèles est centralisée et ordonnée par priorité", () => {
  assert.equal(AI_CONFIG.model, GROQ_MODELS[0].id);
  assert.deepEqual(GROQ_MODELS.map((m) => m.id), [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
  ]);
  assert.deepEqual(GROQ_MODELS.map((m) => m.priority), [1, 2, 3]);
  assert.ok(AI_CONFIG.maxUserMessageChars <= 4000);
  assert.ok(AI_CONFIG.maxToolTurns <= 4);
});

/* ------------------------------------------------------------------ */
/* Fail-closed Groq + routes HTTP                                       */
/* ------------------------------------------------------------------ */

test("sans GROQ_API_KEY, streamChatCompletion échoue explicitement (aucune réponse fictive)", async () => {
  await assert.rejects(
    () => streamChatCompletion({ messages: [{ role: "user", content: "Bonjour" }] }),
    (error) => error instanceof AiUnavailableError && /configuré/i.test(error.message),
  );
});

async function request(path, opts = {}) {
  const res = await fetch(`${baseUrl}${path}`, opts);
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, headers: res.headers, body };
}

test("POST /api/ai/chat sans JWT répond 401 { error }", async () => {
  const res = await request("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "Bonjour" }) });
  assert.equal(res.status, 401);
  assert.equal(typeof res.body.error, "string");
});

test("GET /api/ai/conversations sans JWT répond 401", async () => {
  const res = await request("/api/ai/conversations");
  assert.equal(res.status, 401);
});

test("GET /api/ai/capabilities sans JWT répond 401", async () => {
  const res = await request("/api/ai/capabilities");
  assert.equal(res.status, 401);
});

test("GET /api/ai/chat sans JWT est refusé avant tout contrôle de méthode (auth first)", async () => {
  const res = await request("/api/ai/chat");
  assert.equal(res.status, 401);
});

test("les routes /api/ai ne sont jamais mises en cache", async () => {
  const res = await request("/api/ai/chat");
  assert.ok(res.headers.get("cache-control")?.includes("no-store"));
});
