import type { SessionUser, Teacher } from "@/types";
import { ensureWritable } from "./access";
import { supabase } from "@/lib/supabase";
import { assignmentsOf, classesOf, db, hydrate, subjectsOf, teachersOf } from "./db";

// Enseignants : liste enrichie, création et suppression (table teachers).

export interface TeacherRow extends Teacher {
  classNames: string[];
  subjectNames: string[];
  assignmentCount: number;
  headOf: string[];
  /** Identifiant du compte d'accès, s'il existe (le directeur peut l'avoir créé). */
  userId?: string;
  accountStatus?: "ACTIF" | "DESACTIVE" | "EN_ATTENTE";
  mustChangePassword?: boolean;
}

// Enseignants de l'école, enrichis (classes, matières, compte d'accès éventuel).
export function listTeacherRows(schoolId: string): Promise<TeacherRow[]> {
  return (async () => {
    await Promise.all([hydrate("teachers"), hydrate("assignments"), hydrate("classes"), hydrate("users")]);
    const classes = classesOf(schoolId);
    const subjects = subjectsOf(schoolId);
    const assignments = assignmentsOf(schoolId);
    const users = db.users.filter((u) => u.schoolId === schoolId);
    return teachersOf(schoolId).map((t) => {
      const mine = assignments.filter((a) => a.teacherId === t.id);
      const account = users.find((u) => u.teacherId === t.id);
      return {
        ...t,
        classNames: Array.from(new Set(mine.map((a) => classes.find((c) => c.id === a.classId)?.name ?? ""))).filter(Boolean),
        subjectNames: Array.from(new Set(mine.map((a) => subjects.find((s) => s.id === a.subjectId)?.name ?? ""))).filter(Boolean),
        assignmentCount: mine.length,
        headOf: classes.filter((c) => c.headTeacherId === t.id).map((c) => c.name),
        ...(account ? { userId: account.id, accountStatus: account.status, mustChangePassword: account.mustChangePassword } : {}),
      };
    });
  })();
}

// Supprime un enseignant (refuse s'il a encore des affectations).
export function deleteTeacher(actor: SessionUser, id: string): Promise<void> {
  return (async () => {
    ensureWritable(actor);
    const { error } = await supabase.from("teachers").delete().eq("id", id).eq("school_id", actor.schoolId);
    if (error) {
      throw new Error(/in use/i.test(error.message)
        ? "Cet enseignant a des affectations ou bulletins associés. Déplacez-les d'abord."
        : error.message);
    }
    await Promise.all([hydrate("teachers"), hydrate("assignments"), hydrate("classes")]);
  })();
}
