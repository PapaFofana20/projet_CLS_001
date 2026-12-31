// Données de base de l'école : cycles, niveaux et périodes.
import type { Cycle, Level, Period, PeriodType } from "@/types";

/**
 * Date du jour (ISO aaaa-mm-jj), évaluée À CHAQUE APPEL : une constante figée
 * au chargement du module dérivait après minuit UTC (échéances « échues »,
 * jours restants d'abonnement, date affichée dans la barre supérieure).
 */
export function todayIso(): string {
  // Calculated at each call to avoid stale date issues
  return new Date().toISOString().slice(0, 10);
}
export const SCHOOL_YEAR = "2026-2027";

export const CYCLES: Cycle[] = ["elementaire", "moyen", "secondaire"];

export const CYCLE_LABELS: Record<Cycle, string> = {
  elementaire: "Élémentaire",
  moyen: "Moyen",
  secondaire: "Secondaire",
};

export const CYCLE_EXAMS: Record<Cycle, string> = {
  elementaire: "CFEE",
  moyen: "BFEM",
  secondaire: "BAC",
};

export const levels: Level[] = [
  { id: "ci", label: "CI", cycle: "elementaire", order: 0 },
  { id: "cp", label: "CP", cycle: "elementaire", order: 1 },
  { id: "ce1", label: "CE1", cycle: "elementaire", order: 2 },
  { id: "ce2", label: "CE2", cycle: "elementaire", order: 3 },
  { id: "cm1", label: "CM1", cycle: "elementaire", order: 4 },
  { id: "cm2", label: "CM2", cycle: "elementaire", order: 5, exam: "CFEE" },
  { id: "6e", label: "6ème", cycle: "moyen", order: 6 },
  { id: "5e", label: "5ème", cycle: "moyen", order: 7 },
  { id: "4e", label: "4ème", cycle: "moyen", order: 8 },
  { id: "3e", label: "3ème", cycle: "moyen", order: 9, exam: "BFEM" },
  { id: "2nde", label: "2nde", cycle: "secondaire", order: 10 },
  { id: "1ere", label: "1ère", cycle: "secondaire", order: 11 },
  { id: "tle", label: "Terminale", cycle: "secondaire", order: 12, exam: "BAC" },
];

export const SERIES_OPTIONS = ["L", "L1", "L2", "S1", "S2", "S3"];

export const CONDUCT_OPTIONS = ["Excellente", "Très bonne", "Bonne", "Passable", "À surveiller"];

// Liste des périodes selon le découpage choisi : semestres ou trimestres.
export function getPeriods(type: PeriodType): Period[] {
  return type === "semestre"
    ? [
        { id: "S1", label: "1er semestre" },
        { id: "S2", label: "2e semestre" },
      ]
    : [
        { id: "T1", label: "1er trimestre" },
        { id: "T2", label: "2e trimestre" },
        { id: "T3", label: "3e trimestre" },
      ];
}