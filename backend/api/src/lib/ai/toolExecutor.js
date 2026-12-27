/**
 * Exécution des outils métier de Classora AI.
 *
 * Sécurité :
 * - les lectures sont effectuées avec un client Supabase authentifié par le
 *   JWT de l'utilisateur (RLS existante intégralement appliquée), jamais avec
 *   un accès direct non scopé du modèle ;
 * - les calculs réutilisent les RPC métier existantes (class_report_cards,
 *   grade_subject_average, weighted_average via les bulletins) ;
 * - aucune donnée nominative d'élève ou d'enseignant n'est retournée au modèle ;
 * - aucune écriture sur les tables scolaires n'est possible depuis ces outils.
 */

import { createClient } from "@supabase/supabase-js";
import { SERVICE_KEY, SUPABASE_URL } from "../../config.js";
import { audit } from "../auth.js";
import { logError } from "../http.js";
import { canUseTool } from "./permissions.js";
import { validateToolArguments } from "./toolRegistry.js";
import { ROLE_LABELS } from "./systemPrompts.js";

const SENSITIVE_TOOLS = new Set([
  "get_class_results", "get_my_absences", "get_student_information",
  "get_teacher_information", "calculate_class_average",
  "analyze_class_performance", "analyze_student_progress", "analyze_attendance",
]);

/**
 * Client PostgREST portant le JWT de l'appelant : `auth.uid()` et
 * `current_school_id()` sont donc ceux de l'utilisateur connecté, et toutes
 * les politiques RLS existantes s'appliquent (ainsi que les RPC security definer
 * qui contrôlent elles-mêmes la portée).
 */
function userScopedClient(req) {
  const jwt = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  return createClient(SUPABASE_URL, SERVICE_KEY, {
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

async function authorizedClasses(userClient) {
  const { data, error } = await userClient
    .from("class_rooms")
    .select("id, name, cycle, level_id, series, capacity")
    .order("name");
  if (error) throw new Error("Impossible de consulter les classes autorisées.");
  return data ?? [];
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

async function getReportSummary(userClient, classId, period) {
  const { data, error } = await userClient.rpc("class_report_cards", { p_class_id: classId, p_period: period });
  if (error) throw new Error(error.message?.includes(" bulletins") ? "Bulletins temporairement indisponibles pour ce périmètre." : "Résultats indisponibles pour cette classe.");
  return summarizeCards(data);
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

async function studentOwnCard(userClient, ctx, studentId, label) {
  const { data: student } = await userClient.from("students").select("id, class_id, matricule").eq("id", studentId).maybeSingle();
  if (!student) return { error: "Aucun dossier d'élève rattaché à votre compte." };
  const period = await currentPeriod(userClient);
  const { data, error } = await userClient.rpc("class_report_cards", { p_class_id: student.class_id, p_period: period });
  if (error) throw new Error("Résultats indisponibles pour votre dossier.");
  const card = (Array.isArray(data) ? data : []).find((c) => c.student?.id === student.id);
  if (!card) return { studentRef: label, period, available: false, note: "Aucun bulletin calculé pour cette période." };
  return {
    studentRef: label,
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
  const classes = await authorizedClasses(userClient);
  const subjects = await authorizedSubjects(userClient);
  const classIds = new Set(classes.map((c) => c.id));

  switch (name) {
    case "get_my_profile":
      return {
        role: ROLE_LABELS[ctx.role] ?? ctx.role,
        schoolName: ctx.schoolName,
        perimetre: ctx.group === "directeur" ? "Établissement (statistiques agrégées)" : ctx.group === "professeur" ? "Mes classes et matières affectées" : "Mon dossier personnel",
        actionsPermises: ["consultation autorisée", "génération de contenus pédagogiques non publiés"],
        actionsInterdites: ["modification des notes officielles", "données d'autres élèves ou établissements", "publication administrative"],
      };

    case "get_my_classes": {
      let visible = classes;
      if (ctx.group === "eleve") {
        const { data: own } = await userClient.from("students").select("class_id").eq("id", ctx.studentId).maybeSingle();
        visible = classes.filter((c) => c.id === own?.class_id);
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
        .select("matricule, class_id, gender, enrolled_at")
        .eq("school_id", ctx.schoolId)
        .eq("matricule", args.studentRef)
        .maybeSingle();
      if (!student) return { error: "Référence d'élève introuvable dans votre périmètre autorisé." };
      const cls = classes.find((c) => c.id === student.class_id);
      return {
        studentRef: student.matricule,
        className: cls?.name ?? null,
        cycle: cls?.cycle ?? null,
        gender: student.gender,
        enrolledYear: student.enrolled_at ? String(student.enrolled_at).slice(0, 4) : null,
        confidentialite: "Données techniques anonymisées : aucun nom, prénom, naissance ou contact.",
      };
    }

    case "get_teacher_information": {
      const { data: teacher } = await userClient
        .from("teachers")
        .select("id, kind, specialties")
        .eq("school_id", ctx.schoolId)
        .eq("id", args.teacherRef)
        .maybeSingle();
      if (!teacher) return { error: "Référence d'enseignant introuvable dans votre établissement." };
      const { count: assignments } = await userClient
        .from("teaching_assignments")
        .select("id", { count: "exact", head: true })
        .eq("school_id", ctx.schoolId)
        .eq("teacher_id", teacher.id);
      return {
        teacherRef: teacher.id,
        kind: teacher.kind,
        specialties: teacher.specialties ?? [],
        assignmentCount: assignments ?? 0,
        confidentialite: "Données techniques anonymisées : aucun nom ni coordonnée.",
      };
    }

    case "analyze_student_progress": {
      if (ctx.group === "eleve") {
        if (args.studentRef) return { error: "Vous ne pouvez consulter que votre propre progression." };
        return studentOwnCard(userClient, ctx, ctx.studentId, "Mon dossier");
      }
      if (!args.studentRef) return { error: "Indiquez le matricule technique de l'élève à analyser." };
      const { data: student } = await userClient
        .from("students")
        .select("id, matricule, class_id")
        .eq("school_id", ctx.schoolId)
        .eq("matricule", args.studentRef)
        .maybeSingle();
      if (!student || !classIds.has(student.class_id)) return { error: "Référence d'élève introuvable dans votre périmètre autorisé." };
      return studentOwnCard(userClient, ctx, student.id, student.matricule);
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
