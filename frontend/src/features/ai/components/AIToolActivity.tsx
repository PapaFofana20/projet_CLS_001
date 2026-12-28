// Indicateurs d'exécution des outils métier + résultat structuré repliable.

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import type { AIToolActivity as Activity } from "../types/ai.types";

const CATEGORY_ICON: Record<Activity["category"], string> = {
  consultation: "search",
  pedagogique: "menu_book",
  analyse: "insights",
};

const TOOL_LABEL: Record<string, string> = {
  get_my_profile: "Profil de session",
  get_my_classes: "Classes autorisées",
  get_class_results: "Résultats de classe",
  get_my_absences: "Absences consolidées",
  get_student_information: "Fiche élève anonymisée",
  get_teacher_information: "Fiche enseignant anonymisée",
  generate_lesson: "Cadrage de cours",
  generate_quiz: "Cadrage de questionnaire",
  generate_exercises: "Cadrage d'exercices",
  generate_exam: "Cadrage d'évaluation",
  generate_revision_sheet: "Cadrage de fiche de révision",
  generate_correction: "Cadrage de correction",
  calculate_class_average: "Moyenne de classe",
  analyze_class_performance: "Analyse des résultats",
  analyze_student_progress: "Suivi anonymisé",
  analyze_attendance: "Analyse des absences",
};

export function AIToolActivity({ activities }: { activities: Activity[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (!activities.length) return null;

  return (
    <div className="mb-3 space-y-2" aria-label="Outils utilisés">
      {activities.map((activity, index) => {
        const key = `${activity.name}-${index}`;
        const isOpen = expanded === key;
        return (
          <div key={key} className="overflow-hidden rounded-xl border border-forest/10 bg-lime-pale/70">
            <button
              type="button"
              onClick={() => setExpanded(isOpen ? null : key)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-semibold text-forest"
            >
              <Icon
                name={activity.status === "running" ? "autorenew" : activity.status === "error" ? "error" : "check_circle"}
                className={cn("text-[18px]", activity.status === "running" && "animate-spin", activity.status === "error" ? "text-danger" : "text-leaf")}
              />
              <Icon name={CATEGORY_ICON[activity.category] ?? "auto_awesome"} className="text-[17px] text-forest/60" />
              <span className="min-w-0 flex-1 truncate">{TOOL_LABEL[activity.name] ?? activity.name}</span>
              <span className="hidden rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-forest/60 sm:inline">
                {activity.category}
              </span>
              {activity.result !== undefined && (
                <Icon name="expand_more" className={cn("text-[18px] text-forest/60 transition-transform duration-200", isOpen && "rotate-180")} />
              )}
            </button>
            {isOpen && activity.result !== undefined && (
              <div className="border-t border-forest/10 bg-white px-3 py-2.5">
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-ink">
                  {JSON.stringify(activity.result, null, 2)}
                </pre>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
