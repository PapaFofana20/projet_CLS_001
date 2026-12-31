/**
 * Exécution des outils métier de Classora AI.
 *
 * Sécurité :
 * - les lectures sont effectuées avec un client Supabase authentifié par le
 *   JWT de l'utilisateur (RLS existante intégralement appliquée), jamais avec
 *   un accès direct non scopé du modèle ;
 * - les calculs réutilisent les RPC métier existantes (class_report_cards,
 *   grade_subject_average, weighted_average via les bulletins) ;
 * - les données nominatives sont retournées uniquement dans le périmètre RLS du rôle
 *   (direction : établissement ; enseignant : classes affectées ; élève : lui-même) ;
 * - aucune écriture sur les tables scolaires n'est possible depuis ces outils.
 */

import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, SERVICE_KEY, SUPABASE_URL } from "../../config.js";
import { audit } from "../auth.js";
import { logError } from "../http.js";
import { canUseTool } from "./permissions.js";
import { validateToolArguments } from "./toolRegistry.js";
import { ROLE_LABELS } from "./systemPrompts.js";

const SENSITIVE_TOOLS = new Set([
  "get_class_results", "get_my_absences", "list_students", "list_teachers",
  "get_student_information", "get_teacher_information", "calculate_class_average",
  "analyze_class_performance", "analyze_student_progress", "analyze_attendance",
  "list_students_by_results", "get_attendance_ranking", "get_school_statistics",
  "compare_classes", "get_parent_children", "get_child_school_report",
]);

const APPRECIATION_THRESHOLDS = [
  [16, "Excellent"],
  [14, "Très bien"],
  [12, "Bien"],
  [10, "Assez bien"],
  [8, "Passable"],
  [0, "Insuffisant"],
];

function appreciationOf(average) {
  if (typeof average !== "number" || !Number.isFinite(average)) return null;
  return APPRECIATION_THRESHOLDS.find(([min]) => average >= min)?.[1] ?? "Insuffisant";
}

/**
 * Client PostgREST portant le JWT de l'appelant : `auth.uid()` et
 * `current_school_id()` sont donc ceux de l'utilisateur connecté, et toutes
 * les politiques RLS existantes s'appliquent (ainsi que les RPC security definer
 * qui contrôlent elles-mêmes la portée).
 */
function userScopedClient(req) {
  const jwt = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  return createClient(SUPABASE_URL, ANON_KEY || SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
}

async function currentPeriod(userClient, requested) {
  if (requested) return requested;
  const { data } = await userClient.from("school_settings").select("current_period").maybeSingle();
  const value = String(data?.current_period ?? "S1").toUpperCase();
  return ["S1", "S2", "T1", "T2", "T3"].includes(value) ? value : "S1";
}

async function authorizedClasses(ctx, userClient) {
  const { data, error } = await userClient
    .from("class_rooms")
    .select("id, name, cycle, level_id, series, capacity")
    .order("name");
  if (error) throw new Error("Impossible de consulter les classes autorisées.");
  const all = data ?? [];
  if (ctx.group !== "professeur" || !ctx.teacherId) return all;
  // Un enseignant ne voit que ses classes affectées ou dont il est titulaire.
  const [{ data: assignments }, { data: headed }] = await Promise.all([
    userClient.from("teaching_assignments").select("class_id").eq("teacher_id", ctx.teacherId),
    userClient.from("class_rooms").select("id").eq("head_teacher_id", ctx.teacherId),
  ]);
  const allowed = new Set([
    ...(assignments ?? []).map((a) => a.class_id),
    ...(headed ?? []).map((c) => c.id),
  ]);
  return all.filter((c) => allowed.has(c.id));
}

async function authorizedSubjects(userClient) {
  const { data, error } = await userClient.from("subjects").select("id, name, cycles").order("name");
  if (error) throw new Error("Impossible de consulter les matières autorisées.");
  return data ?? [];
}

async function classLevels(userClient) {
  const { data } = await userClient.from("levels").select("id, label, cycle");
  return new Map((data ?? []).map((l) => [l.id, l.label]));
}

/** Anonymise les cartes de bulletins : agrégats uniquement, aucun nom ni matricule. */
function summarizeCards(cards) {
  const rows = Array.isArray(cards) ? cards : [];
  const subjectMap = new Map();
  const distribution = { "<8": 0, "8-9.99": 0, "10-11.99": 0, "12-13.99": 0, "14-15.99": 0, ">=16": 0 };
  let sum = 0;
  let count = 0;

  for (const card of rows) {
    const avg = typeof card.generalAverage === "number" ? card.generalAverage : null;
    if (avg !== null) {
      sum += avg;
      count += 1;
      const bucket = avg < 8 ? "<8" : avg < 10 ? "8-9.99" : avg < 12 ? "10-11.99" : avg < 14 ? "12-13.99" : avg < 16 ? "14-15.99" : ">=16";
      distribution[bucket] += 1;
    }
    for (const line of card.lines ?? []) {
      if (typeof line.average !== "number") continue;
      const entry = subjectMap.get(line.subjectId) ?? {
        subjectName: line.subjectName,
        coefficient: Number(line.coefficient ?? 1),
        sum: 0,
        count: 0,
      };
      entry.sum += line.average;
      entry.count += 1;
      subjectMap.set(line.subjectId, entry);
    }
  }

  const subjects = Array.from(subjectMap.values())
    .map((s) => ({ subjectName: s.subjectName, coefficient: s.coefficient, average: Math.round((s.sum / s.count) * 100) / 100, gradedCount: s.count }))
    .sort((a, b) => a.average - b.average);

  return {
    classSize: Number(rows[0]?.classSize ?? rows.length),
    gradedCount: count,
    classAverage: count ? Math.round((sum / count) * 100) / 100 : null,
    distribution,
    subjects,
  };
}

async function getReportCards(userClient, classId, period) {
  const { data, error } = await userClient.rpc("class_report_cards", { p_class_id: classId, p_period: period });
  if (error) {
    throw new Error(error.message?.includes(" bulletins") ? "Bulletins temporairement indisponibles pour ce périmètre." : "Résultats indisponibles pour cette classe.");
  }
  return Array.isArray(data) ? data : [];
}

async function getReportSummary(userClient, classId, period) {
  return summarizeCards(await getReportCards(userClient, classId, period));
}

/** Charge les enfants rattachés au parent authentifié (RLS : uniquement les siens). */
async function loadParentChildren(userClient, ctx) {
  if (ctx.group !== "parent" || !ctx.parentId) return [];
  const { data, error } = await userClient
    .from("students")
    .select("id, matricule, first_name, last_name, class_id, gender, birth_date, enrolled_at")
    .eq("school_id", ctx.schoolId)
    .eq("parent_id", ctx.parentId)
    .order("last_name", { ascending: true });
  if (error) throw new Error("Liste des enfants indisponible.");
  return data ?? [];
}

function mapChildren(children, classes) {
  return children.map((child) => {
    const cls = classes.find((c) => c.id === child.class_id);
    return {
      studentRef: child.matricule,
      matricule: child.matricule,
      studentId: child.id,
      firstName: child.first_name ?? "",
      lastName: child.last_name ?? "",
      fullName: `${child.first_name ?? ""} ${child.last_name ?? ""}`.trim(),
      className: cls?.name ?? null,
      classRef: child.class_id ?? null,
      cycle: cls?.cycle ?? null,
      gender: child.gender ?? null,
      birthDate: child.birth_date ?? null,
      enrolledYear: child.enrolled_at ? String(child.enrolled_at).slice(0, 4) : null,
    };
  });
}

function formatChildCard({ child, cls, card, period, className }) {
  if (!card) {
    return {
      studentRef: child.matricule,
      matricule: child.matricule,
      firstName: child.first_name ?? "",
      lastName: child.last_name ?? "",
      fullName: `${child.first_name ?? ""} ${child.last_name ?? ""}`.trim(),
      className: className ?? cls?.name ?? null,
      period,
      available: false,
      note: "Aucun bulletin calculé pour cette période.",
    };
  }
  const lines = Array.isArray(card.lines) ? card.lines : [];
  return {
    studentRef: child.matricule,
    matricule: child.matricule,
    firstName: child.first_name ?? "",
    lastName: child.last_name ?? "",
    fullName: `${child.first_name ?? ""} ${child.last_name ?? ""}`.trim(),
    className: className ?? cls?.name ?? null,
    period,
    available: true,
    generalAverage: card.generalAverage ?? null,
    appreciation: appreciationOf(card.generalAverage),
    rank: card.rank ?? null,
    classSize: Number(card.classSize ?? 0),
    classAverage: card.classAverage ?? null,
    subjects: lines.map((line) => ({
      subjectName: line.subjectName,
      coefficient: Number(line.coefficient ?? 1),
      devoir1: line.devoir1 ?? null,
      devoir2: line.devoir2 ?? null,
      composition: line.composition ?? null,
      average: line.average ?? null,
      appreciation: line.appreciation ?? appreciationOf(line.average),
      rank: line.rank ?? null,
      teacherName: line.teacherName ?? null,
    })),
    meta: card.meta ?? { conduct: null, absences: null, comment: null },
    source: "class_report_cards (calcul officiel des bulletins)",
  };
}

async function getScopedAbsences(userClient, ctx, args) {
  if (ctx.group === "eleve") {
    const { data, error } = await userClient
      .from("report_metas")
      .select("period, absences")
      .eq("school_id", ctx.schoolId)
      .eq("student_id", ctx.studentId);
    if (error) throw new Error("Absences indisponibles.");
    const byPeriod = {};
    for (const row of data ?? []) byPeriod[row.period] = Number(row.absences ?? 0);
    return {
      scope: "Mes absences consolidées (bulletins)",
      byPeriod,
      total: Object.values(byPeriod).reduce((a, b) => a + b, 0),
    };
  }

  if (ctx.group === "parent") {
    const children = await loadParentChildren(userClient, ctx);
    if (!children.length) {
      return { scope: "Absences consolidées de mes enfants (bulletins)", children: [], total: 0 };
    }
    const classes = await authorizedClasses(ctx, userClient);
    const mapped = mapChildren(children, classes);
    const byId = new Map(mapped.map((child) => [child.studentId, child]));
    const ids = children.map((child) => child.id);
    const { data, error } = await userClient
      .from("report_metas")
      .select("student_id, period, absences")
      .eq("school_id", ctx.schoolId)
      .in("student_id", ids);
    if (error) throw new Error("Absences indisponibles.");
    const grouped = new Map();
    for (const row of data ?? []) {
      const child = byId.get(row.student_id);
      if (!child) continue;
      const entry = grouped.get(row.student_id) ?? {
        studentRef: child.studentRef,
        fullName: child.fullName,
        className: child.className,
        byPeriod: {},
        total: 0,
      };
      const value = Number(row.absences ?? 0);
      entry.byPeriod[row.period] = value;
      entry.total += value;
      grouped.set(row.student_id, entry);
    }
    const resultChildren = mapped.map((child) => grouped.get(child.studentId) ?? {
      studentRef: child.studentRef,
      fullName: child.fullName,
      className: child.className,
      byPeriod: {},
      total: 0,
    });
    return {
      scope: "Absences consolidées de mes enfants (bulletins)",
      children: resultChildren,
      total: resultChildren.reduce((sum, child) => sum + child.total, 0),
    };
  }

  let query = userClient.from("absences").select("student_id, absence_date, absence_type, justified, subject_id").eq("school_id", ctx.schoolId).limit(2000);
  if (args.classId) {
    const { data: classStudents } = await userClient.from("students").select("id").eq("school_id", ctx.schoolId).eq("class_id", args.classId);
    const ids = (classStudents ?? []).map((s) => s.id);
    if (!ids.length) return { scope: "Classe", total: 0, byType: { absence: 0, retard: 0, discipline: 0 }, byClass: [] };
    query = query.in("student_id", ids);
  }
  const { data, error } = await query;
  if (error) throw new Error("Absences indisponibles pour votre périmètre.");

  const byType = { absence: 0, retard: 0, discipline: 0 };
  for (const row of data ?? []) {
    if (byType[row.absence_type] !== undefined) byType[row.absence_type] += 1;
  }
  return {
    scope: args.classId ? "Classe demandée" : "Périmètre autorisé",
    total: (data ?? []).length,
    byType,
    justifiedCount: (data ?? []).filter((r) => r.justified).length,
    note: args.period
      ? "Les absences ne sont pas indexées par période : agrégats sur l'historique disponible, sans identité d'élève."
      : "Agrégats anonymisés ; aucune identité d'élève n'est transmise.",
  };
}

async function studentOwnCard(userClient, ctx, studentId, label, requestedPeriod, includeIdentity = false) {
  const { data: student } = await userClient
    .from("students")
    .select("id, class_id, matricule, first_name, last_name")
    .eq("id", studentId)
    .maybeSingle();
  if (!student) return { error: "Aucun dossier d'élève rattaché à votre compte." };
  const period = await currentPeriod(userClient, requestedPeriod);
  const { data, error } = await userClient.rpc("class_report_cards", { p_class_id: student.class_id, p_period: period });
  if (error) throw new Error("Résultats indisponibles pour votre dossier.");
  const card = (Array.isArray(data) ? data : []).find((c) => c.student?.id === student.id);
  if (!card) return { studentRef: label, period, available: false, note: "Aucun bulletin calculé pour cette période." };
  return {
    studentRef: label,
    ...(includeIdentity
      ? { studentName: `${student.first_name ?? ""} ${student.last_name ?? ""}`.trim() || label }
      : {}),
    period,
    generalAverage: card.generalAverage ?? null,
    rank: card.rank ?? null,
    classSize: Number(card.classSize ?? 0),
    classAverage: card.classAverage ?? null,
    appreciation: card.generalAverage == null ? null : (card.generalAverage >= 16 ? "Excellent" : card.generalAverage >= 14 ? "Très bien" : card.generalAverage >= 12 ? "Bien" : card.generalAverage >= 10 ? "Assez bien" : card.generalAverage >= 8 ? "Passable" : "Insuffisant"),
    subjects: (card.lines ?? []).map((l) => ({ subjectName: l.subjectName, average: l.average, coefficient: Number(l.coefficient ?? 1) })),
  };
}

/** Exécute un outil validé ; renvoie toujours { ok, data } ou { ok:false, error }. */
export async function executeTool(ctx, req, tool, rawArguments) {
  if (!canUseTool(ctx, tool)) {
    return { ok: false, error: "Cet outil n'est pas autorisé pour votre profil." };
  }
  let args;
  try {
    args = validateToolArguments(tool, rawArguments);
  } catch (e) {
    return { ok: false, error: e.message };
  }

  try {
    const userClient = userScopedClient(req);
    const data = await runTool(ctx, userClient, tool.name, args);
    if (data?.error) return { ok: false, error: data.error };
    if (SENSITIVE_TOOLS.has(tool.name)) {
      await audit(ctx.svc, {
        schoolId: ctx.schoolId,
        actorId: ctx.userId,
        actorRole: ctx.role,
        action: "ai_tool_called",
        entity: "ai",
        payload: { tool: tool.name }, // jamais d'arguments ni de données scolaires
      });
    }
    return { ok: true, data };
  } catch (e) {
    logError("ai:tool", new Error(`${tool.name}: ${e?.message ?? String(e)}`));
    return { ok: false, error: "Données momentanément indisponibles pour cet outil." };
  }
}

async function runTool(ctx, userClient, name, args) {
  const classes = await authorizedClasses(ctx, userClient);
  const subjects = await authorizedSubjects(userClient);
  const classIds = new Set(classes.map((c) => c.id));

  switch (name) {
    case "get_my_profile": {
      const { data: me } = await userClient
        .from("profiles")
        .select("first_name, last_name, email, phone")
        .eq("id", ctx.userId)
        .maybeSingle();
      return {
        role: ROLE_LABELS[ctx.role] ?? ctx.role,
        identity: me
          ? {
              firstName: me.first_name ?? "",
              lastName: me.last_name ?? "",
              fullName: `${me.first_name ?? ""} ${me.last_name ?? ""}`.trim(),
              email: me.email ?? "",
              phone: me.phone ?? "",
            }
          : null,
        schoolName: ctx.schoolName,
        perimetre: ctx.group === "directeur"
          ? "Établissement (données autorisées par la RLS)"
          : ctx.group === "professeur"
            ? "Mes classes et mes élèves"
            : ctx.group === "parent"
              ? "Mes enfants rattachés et leurs informations scolaires"
              : "Mon dossier personnel",
        actionsPermises: ["consultation autorisée", "génération de contenus pédagogiques non publiés"],
        actionsInterdites: ["modification des notes officielles", "données d'autres élèves ou établissements", "publication administrative"],
      };
    }

    case "get_my_classes": {
      let visible = classes;
      if (ctx.group === "eleve") {
        const { data: own } = await userClient.from("students").select("class_id").eq("id", ctx.studentId).maybeSingle();
        visible = classes.filter((c) => c.id === own?.class_id);
      } else if (ctx.group === "parent") {
        const children = await loadParentChildren(userClient, ctx);
        const childClassIds = new Set(children.map((child) => child.class_id));
        visible = classes.filter((c) => childClassIds.has(c.id));
      }
      return {
        classes: visible.map((c) => ({ classRef: c.id, name: c.name, cycle: c.cycle, levelId: c.level_id, series: c.series })),
        subjects: subjects.map((s) => ({ name: s.name, cycles: s.cycles })),
      };
    }

    case "get_class_results": {
      if (!classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
      const period = await currentPeriod(userClient, args.period);
      const summary = await getReportSummary(userClient, args.classId, period);
      return { period, ...summary, source: "class_report_cards (calcul officiel des bulletins)" };
    }

    case "calculate_class_average": {
      if (!classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
      const period = await currentPeriod(userClient, args.period);
      const summary = await getReportSummary(userClient, args.classId, period);
      return { period, classAverage: summary.classAverage, gradedCount: summary.gradedCount, classSize: summary.classSize, source: "class_report_cards" };
    }

    case "analyze_class_performance": {
      if (!classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
      const period = await currentPeriod(userClient, args.period);
      const summary = await getReportSummary(userClient, args.classId, period);
      const graded = summary.subjects.filter((s) => s.average !== null);
      return {
        period,
        ...summary,
        weakestSubjects: graded.slice(0, 3),
        strongestSubjects: graded.slice(-3).reverse(),
        ungradedStudents: Math.max(0, summary.classSize - summary.gradedCount),
        source: "class_report_cards",
      };
    }

    case "get_my_absences":
      return getScopedAbsences(userClient, ctx, args);

    case "analyze_attendance": {
      const absences = await getScopedAbsences(userClient, ctx, args);
      if (ctx.group === "eleve") return { ...absences, note: "Absences consolidées issues de vos bulletins ; aucun historique individuel d'autres élèves." };
      const { data: studentCounts } = await userClient.from("students").select("class_id").eq("school_id", ctx.schoolId);
      const totalStudents = (studentCounts ?? []).length;
      return {
        ...absences,
        totalStudents,
        absencesPerStudent: totalStudents && "total" in absences ? Math.round((absences.total / totalStudents) * 100) / 100 : null,
        note: "Moyenne d'absences enregistrées par élève (toutes dates confondues) ; agrégats anonymisés.",
      };
    }

    case "get_student_information": {
      const { data: student } = await userClient
        .from("students")
        .select("id, matricule, first_name, last_name, class_id, gender, birth_date, enrolled_at, parent_id")
        .eq("school_id", ctx.schoolId)
        .eq("matricule", args.studentRef)
        .maybeSingle();
      if (!student) return { error: "Élève introuvable dans votre périmètre autorisé." };
      const cls = classes.find((c) => c.id === student.class_id);
      let parent = null;
      if (student.parent_id) {
        const { data: p } = await userClient
          .from("parents")
          .select("first_name, last_name, phone, email, address")
          .eq("id", student.parent_id)
          .maybeSingle();
        if (p) {
          parent = {
            firstName: p.first_name ?? "",
            lastName: p.last_name ?? "",
            fullName: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim(),
            phone: p.phone ?? "",
            email: p.email ?? "",
            address: p.address ?? "",
          };
        }
      }
      return {
        studentRef: student.matricule,
        firstName: student.first_name ?? "",
        lastName: student.last_name ?? "",
        fullName: `${student.first_name ?? ""} ${student.last_name ?? ""}`.trim(),
        className: cls?.name ?? null,
        cycle: cls?.cycle ?? null,
        gender: student.gender,
        birthDate: student.birth_date ?? null,
        enrolledYear: student.enrolled_at ? String(student.enrolled_at).slice(0, 4) : null,
        parent,
      };
    }

    case "list_students": {
      const limit = args.limit ?? 30;
      const offset = args.offset ?? 0;
      let query = userClient
        .from("students")
        .select("id, matricule, first_name, last_name, class_id, gender, birth_date, enrolled_at, parent_id", { count: "exact" })
        .eq("school_id", ctx.schoolId)
        .order("last_name", { ascending: true });
      if (args.classId) {
        if (!classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
        query = query.eq("class_id", args.classId);
      }
      if (args.gender) query = query.eq("gender", args.gender);
      if (args.enrolledYear) {
        query = query
          .gte("enrolled_at", `${args.enrolledYear}-01-01`)
          .lt("enrolled_at", `${Number(args.enrolledYear) + 1}-01-01`);
      }
      if (args.search) {
        const term = args.search.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
        if (term) query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,matricule.ilike.%${term}%`);
      }
      const { data, error, count } = await query.range(offset, offset + limit - 1);
      if (error) throw new Error("Liste des élèves indisponible.");
      const rows = data ?? [];
      const parentIds = Array.from(new Set(rows.map((r) => r.parent_id).filter(Boolean)));
      const parentById = new Map();
      if (parentIds.length) {
        const { data: parents } = await userClient
          .from("parents")
          .select("id, first_name, last_name, phone, email")
          .in("id", parentIds);
        for (const p of parents ?? []) parentById.set(p.id, p);
      }
      const total = typeof count === "number" ? count : rows.length;
      return {
        total,
        returned: rows.length,
        truncated: total > rows.length,
        students: rows.map((s) => {
          const cls = classes.find((c) => c.id === s.class_id);
          const p = s.parent_id ? parentById.get(s.parent_id) : null;
          return {
            matricule: s.matricule,
            firstName: s.first_name ?? "",
            lastName: s.last_name ?? "",
            fullName: `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim(),
            className: cls?.name ?? null,
            classRef: s.class_id ?? null,
            cycle: cls?.cycle ?? null,
            gender: s.gender,
            birthDate: s.birth_date ?? null,
            enrolledYear: s.enrolled_at ? String(s.enrolled_at).slice(0, 4) : null,
            parent: p
              ? {
                  fullName: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim(),
                  phone: p.phone ?? "",
                  email: p.email ?? "",
                }
              : null,
          };
        }),
        note:
          total > rows.length
            ? "Liste paginée : réappelez l'outil avec offset pour obtenir la suite (ou filtrez par classe)."
            : "Liste complète du périmètre autorisé.",
      };
    }

    case "list_teachers": {
      const limit = args.limit ?? 30;
      const offset = args.offset ?? 0;
      const { data, error, count } = await userClient
        .from("teachers")
        .select("id, kind, first_name, last_name, email, phone, specialties", { count: "exact" })
        .eq("school_id", ctx.schoolId)
        .order("last_name", { ascending: true })
        .range(offset, offset + limit - 1);
      if (error) throw new Error("Liste des enseignants indisponible.");
      const rows = data ?? [];
      const total = typeof count === "number" ? count : rows.length;
      return {
        total,
        returned: rows.length,
        truncated: total > rows.length,
        teachers: rows.map((t) => ({
          teacherRef: t.id,
          firstName: t.first_name ?? "",
          lastName: t.last_name ?? "",
          fullName: `${t.first_name ?? ""} ${t.last_name ?? ""}`.trim(),
          kind: t.kind,
          email: t.email ?? "",
          phone: t.phone ?? "",
          specialties: t.specialties ?? [],
        })),
        note: total > rows.length ? "Liste paginée : réappelez l'outil avec offset pour la suite." : "Liste complète.",
      };
    }

    case "get_teacher_information": {
      const { data: teacher } = await userClient
        .from("teachers")
        .select("id, kind, first_name, last_name, email, phone, specialties")
        .eq("school_id", ctx.schoolId)
        .eq("id", args.teacherRef)
        .maybeSingle();
      if (!teacher) return { error: "Enseignant introuvable dans votre établissement." };
      const { count: assignments } = await userClient
        .from("teaching_assignments")
        .select("id", { count: "exact", head: true })
        .eq("school_id", ctx.schoolId)
        .eq("teacher_id", teacher.id);
      return {
        teacherRef: teacher.id,
        firstName: teacher.first_name ?? "",
        lastName: teacher.last_name ?? "",
        fullName: `${teacher.first_name ?? ""} ${teacher.last_name ?? ""}`.trim(),
        kind: teacher.kind,
        email: teacher.email ?? "",
        phone: teacher.phone ?? "",
        specialties: teacher.specialties ?? [],
        assignmentCount: assignments ?? 0,
      };
    }

    case "analyze_student_progress": {
      if (ctx.group === "eleve") {
        if (args.studentRef) return { error: "Vous ne pouvez consulter que votre propre progression." };
        return studentOwnCard(userClient, ctx, ctx.studentId, "Mon dossier", args.period, false);
      }
      if (!args.studentRef) return { error: "Indiquez le matricule technique de l'élève à analyser." };
      const { data: student } = await userClient
        .from("students")
        .select("id, matricule, class_id")
        .eq("school_id", ctx.schoolId)
        .eq("matricule", args.studentRef)
        .maybeSingle();
      if (!student || !classIds.has(student.class_id)) return { error: "Référence d'élève introuvable dans votre périmètre autorisé." };
      return studentOwnCard(userClient, ctx, student.id, student.matricule, args.period, true);
    }

    case "list_students_by_results": {
      if (args.classId && !classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
      const period = await currentPeriod(userClient, args.period);
      const order = args.order ?? "desc";
      const limit = args.limit ?? 20;
      const targets = args.classId ? classes.filter((c) => c.id === args.classId) : classes;
      const entries = [];
      const classErrors = [];
      for (const cls of targets) {
        try {
          const cards = await getReportCards(userClient, cls.id, period);
          for (const card of cards) {
            const avg = typeof card.generalAverage === "number" ? card.generalAverage : null;
            if (avg === null) continue;
            if (args.minAverage !== undefined && avg < args.minAverage) continue;
            if (args.maxAverage !== undefined && avg > args.maxAverage) continue;
            entries.push({
              matricule: card.student?.matricule ?? null,
              firstName: card.student?.firstName ?? "",
              lastName: card.student?.lastName ?? "",
              fullName: `${card.student?.firstName ?? ""} ${card.student?.lastName ?? ""}`.trim(),
              className: cls.name,
              classRef: cls.id,
              generalAverage: avg,
              rank: card.rank ?? null,
              classSize: Number(card.classSize ?? 0),
              classAverage: card.classAverage ?? null,
            });
          }
        } catch (e) {
          classErrors.push({ className: cls.name, classRef: cls.id, error: e?.message ?? "Résultats indisponibles." });
        }
      }
      if (!entries.length && classErrors.length && classErrors.length === targets.length) {
        return { error: classErrors[0].error };
      }
      entries.sort((a, b) => (order === "asc" ? a.generalAverage - b.generalAverage : b.generalAverage - a.generalAverage));
      const matched = entries.length;
      return {
        period,
        filters: {
          classId: args.classId ?? null,
          minAverage: args.minAverage ?? null,
          maxAverage: args.maxAverage ?? null,
          order,
        },
        matchedCount: matched,
        returned: Math.min(limit, matched),
        students: entries.slice(0, limit),
        ...(classErrors.length ? { unavailableClasses: classErrors } : {}),
        truncated: matched > limit,
        source: "class_report_cards",
      };
    }

    case "get_attendance_ranking": {
      const limit = args.limit ?? 20;
      if (args.classId && !classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
      let query = userClient
        .from("absences")
        .select("student_id, absence_type, justified")
        .eq("school_id", ctx.schoolId)
        .limit(3000);
      if (args.classId) {
        const { data: classStudents } = await userClient
          .from("students")
          .select("id")
          .eq("school_id", ctx.schoolId)
          .eq("class_id", args.classId);
        const ids = (classStudents ?? []).map((s) => s.id);
        if (!ids.length) return { eventType: args.kind ?? "tous", totalEvents: 0, returned: 0, students: [], note: "Aucun élève dans cette classe." };
        query = query.in("student_id", ids);
      }
      const { data, error } = await query;
      if (error) throw new Error("Absences indisponibles pour votre périmètre.");
      const filtered = (data ?? []).filter((row) => !args.kind || row.absence_type === args.kind);
      const counts = new Map();
      for (const row of filtered) counts.set(row.student_id, (counts.get(row.student_id) ?? 0) + 1);
      const ids = Array.from(counts.keys());
      const studentsById = new Map();
      if (ids.length) {
        const { data: studentRows } = await userClient
          .from("students")
          .select("id, matricule, first_name, last_name, class_id")
          .in("id", ids);
        for (const student of studentRows ?? []) studentsById.set(student.id, student);
      }
      const ranking = ids
        .map((id) => {
          const student = studentsById.get(id);
          if (!student) return null;
          const cls = classes.find((c) => c.id === student.class_id);
          return {
            matricule: student.matricule,
            firstName: student.first_name ?? "",
            lastName: student.last_name ?? "",
            fullName: `${student.first_name ?? ""} ${student.last_name ?? ""}`.trim(),
            className: cls?.name ?? null,
            classRef: student.class_id ?? null,
            count: counts.get(id),
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.count - a.count)
        .slice(0, limit)
        .map((entry, index) => ({ rank: index + 1, ...entry }));
      return {
        eventType: args.kind ?? "tous",
        totalEvents: filtered.length,
        returned: ranking.length,
        students: ranking,
        note: "Classement décroissant limité au périmètre autorisé et aux élèves visibles par la RLS.",
      };
    }

    case "get_school_statistics": {
      const { data: studentRows, error: studentsError } = await userClient
        .from("students")
        .select("class_id, gender, enrolled_at")
        .eq("school_id", ctx.schoolId);
      if (studentsError) throw new Error("Statistiques des élèves indisponibles.");
      const { count: teacherCount, error: teachersError } = await userClient
        .from("teachers")
        .select("id", { count: "exact", head: true })
        .eq("school_id", ctx.schoolId);
      if (teachersError) throw new Error("Statistiques des enseignants indisponibles.");
      const levels = await classLevels(userClient);
      const genderCounts = { F: 0, M: 0 };
      const enrollmentsByYear = {};
      const studentsByClass = new Map();
      for (const row of studentRows ?? []) {
        if (row.gender === "F" || row.gender === "M") genderCounts[row.gender] += 1;
        const year = row.enrolled_at ? String(row.enrolled_at).slice(0, 4) : "inconnue";
        enrollmentsByYear[year] = (enrollmentsByYear[year] ?? 0) + 1;
        studentsByClass.set(row.class_id, (studentsByClass.get(row.class_id) ?? 0) + 1);
      }
      return {
        schoolName: ctx.schoolName,
        totals: {
          students: (studentRows ?? []).length,
          teachers: teacherCount ?? 0,
          classes: classes.length,
          subjects: subjects.length,
        },
        genderCounts,
        enrollmentsByYear,
        byClass: classes
          .map((cls) => ({
            classRef: cls.id,
            name: cls.name,
            cycle: cls.cycle,
            levelLabel: levels.get(cls.level_id) ?? null,
            capacity: cls.capacity ?? null,
            studentCount: studentsByClass.get(cls.id) ?? 0,
          }))
          .sort((a, b) => b.studentCount - a.studentCount),
        source: "tables students/teachers/class_rooms/subjects (RLS établissement)",
      };
    }

    case "compare_classes": {
      const period = await currentPeriod(userClient, args.period);
      const rows = [];
      for (const cls of classes) {
        try {
          const summary = await getReportSummary(userClient, cls.id, period);
          rows.push({
            classRef: cls.id,
            name: cls.name,
            cycle: cls.cycle,
            classAverage: summary.classAverage,
            gradedCount: summary.gradedCount,
            classSize: summary.classSize,
            weakestSubjects: summary.subjects.filter((s) => s.average !== null).slice(0, 3),
          });
        } catch (e) {
          rows.push({
            classRef: cls.id,
            name: cls.name,
            cycle: cls.cycle,
            classAverage: null,
            gradedCount: 0,
            classSize: null,
            error: e?.message ?? "Résultats indisponibles.",
          });
        }
      }
      const graded = rows.filter((r) => typeof r.classAverage === "number").sort((a, b) => b.classAverage - a.classAverage);
      const ungraded = rows.filter((r) => typeof r.classAverage !== "number");
      return {
        period,
        classCount: rows.length,
        classes: [...graded, ...ungraded],
        bestClass: graded[0] ?? null,
        weakestClass: graded.at(-1) ?? null,
        unavailableCount: ungraded.length,
        source: "class_report_cards",
      };
    }

    case "get_parent_children": {
      const children = await loadParentChildren(userClient, ctx);
      const mapped = mapChildren(children, classes).map(({ studentId, ...child }) => child);
      return {
        schoolName: ctx.schoolName,
        count: mapped.length,
        children: mapped,
        note: mapped.length ? "Enfants réellement rattachés à votre compte parent." : "Aucun enfant n'est rattaché à ce compte parent.",
      };
    }

    case "get_child_school_report": {
      const children = await loadParentChildren(userClient, ctx);
      if (!children.length) return { error: "Aucun enfant n'est rattaché à votre compte parent." };
      let targets = children;
      if (args.studentRef) {
        const match = children.find((child) => child.matricule === args.studentRef);
        if (!match) return { error: "Enfant introuvable dans votre compte parent." };
        targets = [match];
      } else if (children.length > 1) {
        return {
          error: "Précisez le matricule de l'enfant concerné.",
          children: mapChildren(children, classes).map(({ studentId, ...child }) => child),
        };
      }
      const period = await currentPeriod(userClient, args.period);
      const cardsByClass = new Map();
      const reports = [];
      for (const child of targets) {
        const cls = classes.find((c) => c.id === child.class_id);
        try {
          if (!cardsByClass.has(child.class_id)) {
            cardsByClass.set(child.class_id, await getReportCards(userClient, child.class_id, period));
          }
          const card = cardsByClass.get(child.class_id).find((entry) => entry.student?.id === child.id);
          reports.push(formatChildCard({ child, cls, card, period, className: cls?.name ?? null }));
        } catch (e) {
          reports.push({
            studentRef: child.matricule,
            matricule: child.matricule,
            firstName: child.first_name ?? "",
            lastName: child.last_name ?? "",
            fullName: `${child.first_name ?? ""} ${child.last_name ?? ""}`.trim(),
            className: cls?.name ?? null,
            period,
            available: false,
            note: e?.message ?? "Bulletin indisponible pour cette période.",
          });
        }
      }
      return {
        period,
        count: reports.length,
        reports,
        note: "Bulletins officiels des enfants rattachés au parent authentifié.",
      };
    }

    /* Outils pédagogiques : cadrage vérifié, rédaction par le modèle. */
    case "generate_lesson":
    case "generate_quiz":
    case "generate_exercises":
    case "generate_exam":
    case "generate_revision_sheet":
    case "generate_correction": {
      let targetClass = null;
      if (args.classId) {
        if (!classIds.has(args.classId)) return { error: "Classe non autorisée pour votre profil." };
        targetClass = classes.find((c) => c.id === args.classId);
      } else if (ctx.group === "eleve") {
        const { data: own } = await userClient.from("students").select("class_id").eq("id", ctx.studentId).maybeSingle();
        targetClass = classes.find((c) => c.id === own?.class_id) ?? null;
      }
      const matchedSubject = args.subject
        ? subjects.find((s) => s.name.toLowerCase() === args.subject.toLowerCase()) ?? null
        : null;
      const levels = await classLevels(userClient);
      return {
        type: name,
        cadre: {
          subject: matchedSubject?.name ?? args.subject ?? null,
          subjectInReferentiel: Boolean(matchedSubject),
          topic: args.topic ?? null,
          cycle: targetClass?.cycle ?? matchedSubject?.cycles?.[0] ?? null,
          levelLabel: targetClass ? levels.get(targetClass.level_id) ?? null : null,
          classRef: targetClass?.id ?? null,
          className: targetClass?.name ?? null,
          durationMinutes: args.durationMinutes ?? (name === "generate_lesson" ? 45 : 30),
          difficulty: args.difficulty ?? "moyen",
          questionCount: args.questionCount ?? (name === "generate_quiz" ? 10 : 5),
        },
        consigne: "Rédige le contenu pédagogique demandé dans ta réponse à partir de ce cadre vérifié. N'invente aucune donnée de l'établissement, ne publie rien et n'enregistre aucune note.",
        publication: "Contenu non publié, non enregistré dans la base scolaire.",
      };
    }

    default:
      return { error: "Outil inconnu." };
  }
}
