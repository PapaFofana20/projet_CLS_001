// Statuts d'exécution des outils : une ligne discrète par outil
// (icône + libellé), sans carte, sans badge ni JSON brut dépliable.

import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import type { AIToolActivity as Activity } from "../types/ai.types";

const TOOL_LABEL: Record<string, string> = {
  get_my_profile: "Profil de session",
  get_my_classes: "Classes autorisées",
  get_class_results: "Résultats de classe",
  get_my_absences: "Absences consolidées",
  list_students: "Liste des élèves",
  list_teachers: "Liste des enseignants",
  get_student_information: "Fiche élève",
  get_teacher_information: "Fiche enseignant",
  generate_lesson: "Préparation du cours",
  generate_quiz: "Préparation du questionnaire",
  generate_exercises: "Préparation des exercices",
  generate_exam: "Préparation de l'évaluation",
  generate_revision_sheet: "Préparation de la fiche de révision",
  generate_correction: "Préparation de la correction",
  calculate_class_average: "Moyenne de classe",
  analyze_class_performance: "Analyse des résultats",
  analyze_student_progress: "Suivi de l'élève",
  analyze_attendance: "Analyse des absences",
};

export function AIToolActivity({ activities }: { activities: Activity[] }) {
  if (!activities.length) return null;

  return (
    <div className="mb-2 space-y-1" aria-label="Outils utilisés">
      {activities.map((activity, index) => (
        <p key={`${activity.name}-${index}`} className="flex items-center gap-1.5 text-[11px] text-neutral-500">
          <Icon
            name={activity.status === "running" ? "autorenew" : activity.status === "error" ? "error" : "check"}
            className={cn(
              "text-[13px]",
              activity.status === "running" && "animate-spin text-leaf",
              activity.status === "error" ? "text-danger" : activity.status === "done" && "text-leaf",
            )}
          />
          <span>
            {TOOL_LABEL[activity.name] ?? activity.name}
            {activity.status === "running" ? "…" : ""}
          </span>
        </p>
      ))}
    </div>
  );
}
