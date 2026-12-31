/**
 * Tests de l'exécuteur d'outils Classora AI : accès nominatif pour le staff
 * dans le périmètre RLS, confidentialité de l'élève, et refus inter-classe /
 * inter-rôle.
 */

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";

const CLASS_A = "11111111-1111-4111-8111-111111111111";
const CLASS_B = "22222222-2222-4222-8222-222222222222";
const SUB_MATH = "33333333-3333-4333-8333-333333333333";
const TEACH_1 = "44444444-4444-4444-8444-444444444444";

const audits = [];
let currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };

const CLASS_ROOMS = [
  { id: CLASS_A, name: "3e A", cycle: "secondaire", level_id: "terminale", series: "D", capacity: 40 },
  { id: CLASS_B, name: "3e B", cycle: "secondaire", level_id: "terminale", series: "C", capacity: 40 },
];
const SUBJECTS = [{ id: SUB_MATH, name: "Mathématiques", cycles: ["secondaire"] }];
const LEVELS = [{ id: "terminale", label: "Terminale", cycle: "secondaire" }];
const STUDENTS = [
  { id: "std-1", school_id: "ecole-a", matricule: "EC260001", class_id: CLASS_A, gender: "F", enrolled_at: "2026-09-01", first_name: "Amina", last_name: "DIALLO", birth_date: "2008-03-14", parent_id: "par-1" },
  { id: "std-2", school_id: "ecole-a", matricule: "EC260002", class_id: CLASS_A, gender: "M", enrolled_at: "2026-09-01", first_name: "Moussa", last_name: "NDIAYE", birth_date: "2008-01-20", parent_id: "par-1" },
];
const PARENTS = [
  { id: "par-1", school_id: "ecole-a", first_name: "Alioune", last_name: "DIALLO", phone: "+221770000001", email: "alioune@example.sn", address: "Dakar" },
];
const TEACHING_ASSIGNMENTS = [
  { id: "ta-1", school_id: "ecole-a", teacher_id: TEACH_1, class_id: CLASS_A, subject_id: SUB_MATH },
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
    let range = null;
    const source = () => ({
      class_rooms: CLASS_ROOMS,
      subjects: SUBJECTS,
      levels: LEVELS,
      students: STUDENTS,
      parents: PARENTS,
      teaching_assignments: TEACHING_ASSIGNMENTS,
      teachers: TEACHERS,
      school_settings: [{ current_period: "S1" }],
      report_metas: [
        { school_id: "ecole-a", student_id: "std-1", period: "S1", absences: 2 },
        { school_id: "ecole-a", student_id: "std-2", period: "S1", absences: 1 },
      ],
      absences: [
        { id: "abs-1", school_id: "ecole-a", student_id: "std-1", absence_date: "2026-10-01", absence_type: "absence", justified: true },
        { id: "abs-2", school_id: "ecole-a", student_id: "std-1", absence_date: "2026-10-02", absence_type: "retard", justified: false },
        { id: "abs-3", school_id: "ecole-a", student_id: "std-2", absence_date: "2026-10-03", absence_type: "absence", justified: false },
      ],
    }[name] ?? []);
    const visible = (row) => {
      if (name === "class_rooms") {
        if (currentUser.role === "eleve" || currentUser.role === "professeur") return row.id === CLASS_A;
        return true;
      }
      if (name === "students") {
        if (currentUser.role === "eleve") return row.id === currentUser.studentId;
        if (currentUser.role === "parent") return row.parent_id === currentUser.parentId;
        if (currentUser.role === "professeur") return row.class_id === CLASS_A;
        return true;
      }
      if (name === "report_metas") {
        if (currentUser.role === "eleve") return row.student_id === currentUser.studentId;
        if (currentUser.role === "parent") {
          return STUDENTS.some((s) => s.id === row.student_id && s.parent_id === currentUser.parentId);
        }
        return true;
      }
      return true;
    };
    const matches = (r) =>
      Object.entries(filters).every(([k, v]) => {
        if (k === "__or") {
          const parts = String(v).split(",").map((part) => {
            const m = /^(\w+)\.ilike\.%(.*)%$/.exec(part.trim());
            return m ? { field: m[1], term: m[2].toLowerCase() } : null;
          }).filter(Boolean);
          return parts.some(({ field, term }) => String(r[field] ?? "").toLowerCase().includes(term));
        }
        if (v && typeof v === "object") {
          if (Array.isArray(v.__in)) return v.__in.includes(r[k]);
          if ("__gte" in v && !(String(r[k] ?? "") >= v.__gte)) return false;
          if ("__lt" in v && !(String(r[k] ?? "") < v.__lt)) return false;
          return true;
        }
        return r[k] === v;
      });
    const matching = () => source().filter((r) => visible(r) && matches(r));
    const q = {
      select: () => q,
      eq: (k, v) => { filters[k] = v; return q; },
      in: (k, v) => { filters[k] = { __in: v }; return q; },
      gte: (k, v) => { filters[k] = { ...(filters[k] ?? {}), __gte: v }; return q; },
      lt: (k, v) => { filters[k] = { ...(filters[k] ?? {}), __lt: v }; return q; },
      or: (expr) => { filters.__or = expr; return q; },
      order: () => q,
      limit: (n) => { range = [0, n - 1]; return q; },
      range: (from, to) => { range = [from, to]; return q; },
      maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
      then: async (resolve) => {
        const rows = matching();
        const data = range ? rows.slice(range[0], range[1] + 1) : rows;
        resolve({ data, error: null, count: rows.length });
      },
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
        // Les bulletins du stub appartiennent tous à CLASS_A.
        let cards = params.p_class_id === CLASS_A ? REPORT_CARDS : [];
        if (currentUser.role === "parent") {
          cards = cards.filter((card) => {
            const student = STUDENTS.find((s) => s.id === card.student.id);
            return student && student.parent_id === currentUser.parentId;
          });
        }
        if (currentUser.role === "eleve") {
          cards = cards.filter((card) => card.student.id === currentUser.studentId);
        }
        return { data: cards, error: null };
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
  teacherId: null, studentId: null, parentId: null, svc: { from: () => {} }, ...overrides,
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

test("get_student_information et get_teacher_information transmettent les données nominatives au staff", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, schoolId: "ecole-a" };
  const student = await executeTool(makeCtx(), req, tool("get_student_information"), { studentRef: "EC260001" });
  assert.equal(student.ok, true);
  assert.equal(student.data.studentRef, "EC260001");
  assert.equal(student.data.firstName, "Amina");
  assert.equal(student.data.lastName, "DIALLO");
  assert.equal(student.data.birthDate, "2008-03-14");
  assert.equal(student.data.parent?.fullName, "Alioune DIALLO");
  assert.equal(student.data.parent?.phone, "+221770000001");

  const teacher = await executeTool(makeCtx(), req, tool("get_teacher_information"), { teacherRef: TEACH_1 });
  assert.equal(teacher.ok, true);
  assert.equal(teacher.data.fullName, "Jean DUPONT");
  assert.equal(teacher.data.email, "jean@ecole.sn");
  assert.equal(teacher.data.phone, "+221771234567");
});

test("list_students renvoie noms et coordonnées au directeur, et seulement ses classes à un professeur", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, schoolId: "ecole-a" };
  const director = await executeTool(makeCtx(), req, tool("list_students"), {});
  assert.equal(director.ok, true);
  assert.equal(director.data.total, 2);
  assert.equal(director.data.students[0].fullName, "Amina DIALLO");
  assert.equal(director.data.students[0].parent?.phone, "+221770000001");

  currentUser = { role: "professeur", teacherId: TEACH_1, studentId: null, schoolId: "ecole-a" };
  const teacher = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("list_students"), { classId: CLASS_A });
  assert.equal(teacher.ok, true);
  assert.equal(teacher.data.total, 2);
  assert.equal(teacher.data.students[0].lastName, "DIALLO");

  const otherClass = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("list_students"), { classId: CLASS_B });
  assert.equal(otherClass.ok, false);
  assert.match(otherClass.error, /non autorisée/);

  const studentCtx = makeCtx({ role: "eleve", group: "eleve", studentId: "std-1" });
  const forbidden = await executeTool(studentCtx, req, tool("list_students"), {});
  assert.equal(forbidden.ok, false);
  assert.match(forbidden.error, /autorisé/);
});

test("list_teachers renvoie la liste nominative au staff", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx(), req, tool("list_teachers"), {});
  assert.equal(out.ok, true);
  assert.equal(out.data.total, 1);
  assert.equal(out.data.teachers[0].fullName, "Jean DUPONT");
  assert.equal(out.data.teachers[0].email, "jean@ecole.sn");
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
  currentUser = { role: "professeur", teacherId: TEACH_1, studentId: null, parentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("generate_lesson"), { classId: CLASS_A, subject: "Mathématiques", durationMinutes: 45 });
  assert.equal(out.ok, true);
  assert.equal(out.data.cadre.subject, "Mathématiques");
  assert.equal(out.data.cadre.cycle, "secondaire");
  assert.equal(out.data.cadre.levelLabel, "Terminale");
  assert.equal(out.data.cadre.durationMinutes, 45);
  assert.match(out.data.publication, /non publié/);
});

test("list_students filtre par recherche, sexe et année d'inscription", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };
  const bySearch = await executeTool(makeCtx(), req, tool("list_students"), { search: "Amina" });
  assert.equal(bySearch.ok, true);
  assert.equal(bySearch.data.total, 1);
  assert.equal(bySearch.data.students[0].matricule, "EC260001");
  assert.equal(bySearch.data.students[0].enrolledYear, "2026");

  const byGender = await executeTool(makeCtx(), req, tool("list_students"), { gender: "F" });
  assert.equal(byGender.ok, true);
  assert.equal(byGender.data.total, 1);
  assert.equal(byGender.data.students[0].fullName, "Amina DIALLO");

  const byYear = await executeTool(makeCtx(), req, tool("list_students"), { enrolledYear: 2026 });
  assert.equal(byYear.ok, true);
  assert.equal(byYear.data.total, 2);
});

test("list_students_by_results classe et filtre les élèves par moyenne", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };
  const all = await executeTool(makeCtx(), req, tool("list_students_by_results"), { period: "S1" });
  assert.equal(all.ok, true);
  assert.equal(all.data.students[0].matricule, "EC260001");
  assert.equal(all.data.students[0].generalAverage, 14.5);
  assert.equal(all.data.students[1].matricule, "EC260002");

  const below = await executeTool(makeCtx(), req, tool("list_students_by_results"), { period: "S1", maxAverage: 12 });
  assert.equal(below.ok, true);
  assert.equal(below.data.matchedCount, 1);
  assert.ok(below.data.students.every((s) => s.generalAverage <= 12));
  assert.equal(below.data.students[0].matricule, "EC260002");

  const invalid = await executeTool(makeCtx(), req, tool("list_students_by_results"), { period: "S1", minAverage: 25 });
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /invalide/i);

  currentUser = { role: "professeur", teacherId: TEACH_1, studentId: null, parentId: null, schoolId: "ecole-a" };
  const forbidden = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("list_students_by_results"), { classId: CLASS_B });
  assert.equal(forbidden.ok, false);
  assert.match(forbidden.error, /non autorisée/);
});

test("get_school_statistics retourne les agrégats de l'établissement sans nom d'élève", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx(), req, tool("get_school_statistics"), {});
  assert.equal(out.ok, true);
  assert.deepEqual(out.data.totals, { students: 2, teachers: 1, classes: 2, subjects: 1 });
  assert.deepEqual(out.data.genderCounts, { F: 1, M: 1 });
  assert.equal(out.data.enrollmentsByYear["2026"], 2);
  assert.equal(JSON.stringify(out.data).includes("Amina"), false);
  assert.equal(JSON.stringify(out.data).includes("DIALLO"), false);

  const forbidden = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("get_school_statistics"), {});
  assert.equal(forbidden.ok, false);
  assert.match(forbidden.error, /autorisé/);
});

test("compare_classes compare les classes autorisées de l'établissement", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };
  const out = await executeTool(makeCtx(), req, tool("compare_classes"), { period: "S1" });
  assert.equal(out.ok, true);
  assert.equal(out.data.classCount, 2);
  assert.equal(out.data.classes.length, 2);
  assert.ok(out.data.bestClass);
  assert.ok(out.data.weakestClass);
  assert.equal(out.data.classes[0].classAverage, 12.25);
  assert.equal(JSON.stringify(out.data).includes("Amina"), false);
});

test("get_attendance_ranking classe les élèves par absences dans le périmètre autorisé", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };
  const all = await executeTool(makeCtx(), req, tool("get_attendance_ranking"), {});
  assert.equal(all.ok, true);
  assert.equal(all.data.totalEvents, 3);
  assert.equal(all.data.students[0].fullName, "Amina DIALLO");
  assert.equal(all.data.students[0].count, 2);

  const retards = await executeTool(makeCtx(), req, tool("get_attendance_ranking"), { kind: "retard" });
  assert.equal(retards.ok, true);
  assert.equal(retards.data.totalEvents, 1);
  assert.equal(retards.data.students[0].matricule, "EC260001");

  currentUser = { role: "professeur", teacherId: TEACH_1, studentId: null, parentId: null, schoolId: "ecole-a" };
  const teacher = await executeTool(makeCtx({ role: "professeur", group: "professeur", teacherId: TEACH_1 }), req, tool("get_attendance_ranking"), { classId: CLASS_A });
  assert.equal(teacher.ok, true);
  assert.equal(teacher.data.totalEvents, 3);

  const parentForbidden = await executeTool(makeCtx({ role: "parent", group: "parent", parentId: "par-1" }), req, tool("get_attendance_ranking"), {});
  assert.equal(parentForbidden.ok, false);
  assert.match(parentForbidden.error, /autorisé/);
});

test("le parent ne voit que ses enfants et leurs bulletins", async () => {
  currentUser = { role: "parent", teacherId: null, studentId: null, parentId: "par-1", schoolId: "ecole-a" };
  const ctx = makeCtx({ role: "parent", group: "parent", parentId: "par-1" });
  const children = await executeTool(ctx, req, tool("get_parent_children"), {});
  assert.equal(children.ok, true);
  assert.equal(children.data.count, 2);
  assert.equal(children.data.children[0].matricule, "EC260001");
  assert.equal(children.data.children[0].className, "3e A");
  assert.equal("studentId" in children.data.children[0], false);

  const classes = await executeTool(ctx, req, tool("get_my_classes"), {});
  assert.equal(classes.ok, true);
  assert.equal(classes.data.classes.length, 1);
  assert.equal(classes.data.classes[0].ref ?? classes.data.classes[0].classRef, CLASS_A);

  const absences = await executeTool(ctx, req, tool("get_my_absences"), {});
  assert.equal(absences.ok, true);
  assert.equal(absences.data.total, 3);
  assert.equal(absences.data.children.length, 2);

  const ambiguous = await executeTool(ctx, req, tool("get_child_school_report"), { period: "S1" });
  assert.equal(ambiguous.ok, false);
  assert.match(ambiguous.error, /Précisez le matricule/);
  assert.equal(ambiguous.data, undefined);

  const child = await executeTool(ctx, req, tool("get_child_school_report"), { studentRef: "EC260001", period: "S1" });
  assert.equal(child.ok, true);
  assert.equal(child.data.count, 1);
  assert.equal(child.data.reports[0].generalAverage, 14.5);
  assert.equal(child.data.reports[0].subjects[0].subjectName, "Mathématiques");
  assert.equal(child.data.reports[0].fullName, "Amina DIALLO");

  const otherParentCtx = makeCtx({ role: "parent", group: "parent", parentId: "par-2" });
  const noChild = await executeTool(otherParentCtx, req, tool("get_child_school_report"), { studentRef: "EC260001", period: "S1" });
  assert.equal(noChild.ok, false);
  assert.match(noChild.error, /Aucun enfant/);

  const forbiddenList = await executeTool(ctx, req, tool("list_students"), {});
  assert.equal(forbiddenList.ok, false);
  assert.match(forbiddenList.error, /autorisé/);
});

test("l'isolation inter-établissement et l'escalade de rôle restent refusées côté serveur", async () => {
  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-b" };
  const otherSchoolCtx = makeCtx({ schoolId: "ecole-b" });
  const students = await executeTool(otherSchoolCtx, req, tool("list_students"), {});
  assert.equal(students.ok, true);
  assert.equal(students.data.total, 0);
  const stats = await executeTool(otherSchoolCtx, req, tool("get_school_statistics"), {});
  assert.equal(stats.ok, true);
  assert.equal(stats.data.totals.students, 0);

  currentUser = { role: "eleve", teacherId: null, studentId: "std-1", parentId: null, schoolId: "ecole-a" };
  const eleveCtx = makeCtx({ role: "eleve", group: "eleve", studentId: "std-1" });
  const statsForbidden = await executeTool(eleveCtx, req, tool("get_school_statistics"), {});
  assert.equal(statsForbidden.ok, false);
  assert.match(statsForbidden.error, /autorisé/);
  const parentToolForbidden = await executeTool(eleveCtx, req, tool("get_parent_children"), {});
  assert.equal(parentToolForbidden.ok, false);
  assert.match(parentToolForbidden.error, /autorisé/);

  currentUser = { role: "directeur", teacherId: null, studentId: null, parentId: null, schoolId: "ecole-a" };
  const directorParentTool = await executeTool(makeCtx(), req, tool("get_child_school_report"), {});
  assert.equal(directorParentTool.ok, false);
  assert.match(directorParentTool.error, /autorisé/);
});
