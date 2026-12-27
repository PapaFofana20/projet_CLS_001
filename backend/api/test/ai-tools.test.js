/**
 * Tests de l'exécuteur d'outils Classora AI : anonymisation, périmètre RLS
 * appliqué via le JWT de l'appelant, et refus d'accès inter-classe / inter-rôle.
 */

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";

const CLASS_A = "11111111-1111-4111-8111-111111111111";
const CLASS_B = "22222222-2222-4222-8222-222222222222";
const SUB_MATH = "33333333-3333-4333-8333-333333333333";
const TEACH_1 = "44444444-4444-4444-8444-444444444444";

const audits = [];
let currentUser = { role: "directeur", teacherId: null, studentId: null, schoolId: "ecole-a" };

const CLASS_ROOMS = [
  { id: CLASS_A, name: "3e A", cycle: "secondaire", level_id: "terminale", series: "D", capacity: 40 },
  { id: CLASS_B, name: "3e B", cycle: "secondaire", level_id: "terminale", series: "C", capacity: 40 },
];
const SUBJECTS = [{ id: SUB_MATH, name: "Mathématiques", cycles: ["secondaire"] }];
const LEVELS = [{ id: "terminale", label: "Terminale", cycle: "secondaire" }];
const STUDENTS = [
  { id: "std-1", school_id: "ecole-a", matricule: "EC260001", class_id: CLASS_A, gender: "F", enrolled_at: "2026-09-01", first_name: "Amina", last_name: "DIALLO", birth_date: "2008-03-14" },
  { id: "std-2", school_id: "ecole-a", matricule: "EC260002", class_id: CLASS_A, gender: "M", enrolled_at: "2026-09-01", first_name: "Moussa", last_name: "NDIAYE", birth_date: "2008-01-20" },
];
const TEACHERS = [{ id: TEACH_1, school_id: "ecole-a", kind: "professeur", specialties: ["Mathématiques"], first_name: "Jean", last_name: "DUPONT", email: "jean@ecole.sn", phone: "+221771234567" }];
const REPORT_CARDS = [
  {
    student: { id: "std-1", matricule: "EC260001", firstName: "Amina", lastName: "DIALLO" },
    classSize: 2,
    generalAverage: 14.5,
    rank: 1,
    classAverage: 12.25,
    lines: [{ subjectId: SUB_MATH, subjectName: "Mathématiques", coefficient: 4, average: 14.5 }],
  },
  {
    student: { id: "std-2", matricule: "EC260002", firstName: "Moussa", lastName: "NDIAYE" },
    classSize: 2,
    generalAverage: 10,
    rank: 2,
    classAverage: 12.25,
    lines: [{ subjectId: SUB_MATH, subjectName: "Mathématiques", coefficient: 4, average: 10 }],
  },
];

/** Client Supabase factice qui applique les restrictions attendues de la RLS. */
function fakeSupabaseClient() {
  const table = (name) => {
    let filters = {};
    const source = () => ({
      class_rooms: CLASS_ROOMS,
      subjects: SUBJECTS,
      levels: LEVELS,
      students: STUDENTS,
      teachers: TEACHERS,
      school_settings: [{ current_period: "S1" }],
      report_metas: [{ school_id: "ecole-a", student_id: "std-1", period: "S1", absences: 2 }],
      absences: [],
    }[name] ?? []);
    const visible = (row) => {
      if (name === "class_rooms") {
        if (currentUser.role === "eleve" || currentUser.role === "professeur") return row.id === CLASS_A;
        return true;
      }
      if (name === "students") {
        if (currentUser.role === "eleve") return row.id === currentUser.studentId;
        if (currentUser.role === "professeur") return row.class_id === CLASS_A;
        return true;
      }
      return true;
    };
    const matching = () => source().filter((r) => visible(r) && Object.entries(filters).every(([k, v]) => r[k] === v));
    const q = {
      select: () => q,
      eq: (k, v) => { filters[k] = v; return q; },
      order: () => q,
      maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
      then: async (resolve) => resolve({ data: matching(), error: null, count: matching().length }),
    };
    return q;
  };
  return {
    from: table,
    rpc: async (fn, params) => {
      if (fn === "class_report_cards") {
        if (params.p_class_id === CLASS_B && currentUser.role === "professeur") {
          return { data: null, error: { message: "Vous n'avez pas accès aux bulletins de cette classe." } };
        }
        return { data: REPORT_CARDS, error: null };
      }
      return { data: null, error: null };
    },
  };
}

let TOOL_REGISTRY;
let executeTool;

before(async () => {
  Object.assign(process.env, { SUPABASE_URL: "https://test.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test-key" });
  const realAuth = await import("../src/lib/auth.js");
  mock.module("../src/lib/auth.js", { exports: { ...realAuth, audit: async (_svc, entry) => { audits.push(entry); } } });
  mock.module("@supabase/supabase-js", { exports: { createClient: () => fakeSupabaseClient() } });
  ({ TOOL_REGISTRY } = await import("../src/lib/ai/toolRegistry.js"));
  ({ executeTool } = await import("../src/lib/ai/toolExecutor.js"));
});

const tool = (name) => TOOL_REGISTRY.find((t) => t.name === name);
const makeCtx = (overrides = {}) => ({
  userId: "user-1", schoolId: "ecole-a", role: "directeur", group: "directeur",
  teacherId: null, studentId: null, svc: { from: () => {} }, ...overrides,
});
const req = { headers: { authorization: "Bearer fake-jwt" } };

test("get_class_results agrège les bulletins officiels sans aucun nom d'élève", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx(), req, tool("get_class_results"), { classId: CLASS_A, period: "S1" });
  assert.equal(out.ok, true);
  assert.equal(out.data.classAverage, 12.25);
  assert.equal(out.data.subjects[0].average, 12.25);
  const serialized = JSON.stringify(out.data);
  assert.ok(!serialized.includes("Amina") && !serialized.includes("DIALLO") && !serialized.includes("EC260001"));
  assert.equal(audits.at(-1).action, "ai_tool_called");
  assert.deepEqual(audits.at(-1).payload, { tool: "get_class_results" });
});

test("un professeur ne peut pas lire une classe hors de son affectation", async () => {
  currentUser = { role: "professeur", teacherId: TEACH_1, studentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("get_class_results"), { classId: CLASS_B });
  assert.equal(out.ok, false);
  assert.match(out.error, /non autorisée/);
});

test("get_student_information et get_teacher_information ne transmettent aucune donnée personnelle", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, schoolId: "ecole-a" };
  const student = await executeTool(makeCtx(), req, tool("get_student_information"), { studentRef: "EC260001" });
  assert.equal(student.ok, true);
  assert.equal(student.data.studentRef, "EC260001");
  const s = JSON.stringify(student.data);
  assert.ok(!s.includes("Amina") && !s.includes("DIALLO") && !s.includes("2008-03-14"));

  const teacher = await executeTool(makeCtx(), req, tool("get_teacher_information"), { teacherRef: TEACH_1 });
  assert.equal(teacher.ok, true);
  const t = JSON.stringify(teacher.data);
  assert.ok(!t.includes("Jean") && !t.includes("DUPONT") && !t.includes("jean@ecole.sn") && !t.includes("+221"));
});

test("l'élève ne reçoit que son propre suivi anonymisé et ses absences consolidées", async () => {
  currentUser = { role: "eleve", teacherId: null, studentId: "std-1", schoolId: "ecole-a" };
  const ctx = makeCtx({ role: "eleve", group: "eleve", studentId: "std-1" });
  const progress = await executeTool(ctx, req, tool("analyze_student_progress"), {});
  assert.equal(progress.ok, true);
  assert.equal(progress.data.generalAverage, 14.5);
  assert.ok(!JSON.stringify(progress.data).includes("Amina"));

  const absences = await executeTool(ctx, req, tool("get_my_absences"), {});
  assert.equal(absences.ok, true);
  assert.equal(absences.data.total, 2);

  const forbidden = await executeTool(ctx, req, tool("generate_exam"), {});
  assert.equal(forbidden.ok, false);
  assert.match(forbidden.error, /autorisé/);
});

test("les outils pédagogiques retournent un cadre vérifié et jamais de contenu publié", async () => {
  currentUser = { role: "professeur", teacherId: TEACH_1, studentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("generate_lesson"), { classId: CLASS_A, subject: "Mathématiques", durationMinutes: 45 });
  assert.equal(out.ok, true);
  assert.equal(out.data.cadre.subject, "Mathématiques");
  assert.equal(out.data.cadre.cycle, "secondaire");
  assert.equal(out.data.cadre.levelLabel, "Terminale");
  assert.equal(out.data.cadre.durationMinutes, 45);
  assert.match(out.data.publication, /non publié/);
});
