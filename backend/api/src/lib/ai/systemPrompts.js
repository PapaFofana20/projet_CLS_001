/**
 * Instructions système de Classora IA, composées de manière modulaire :
 * identité officielle (prompts/identity.js) + instructions du rôle authentifié
 * (directeur, enseignant, élève, parent) + contexte serveur vérifié + règles
 * opérationnelles + outils autorisés.
 *
 * Le profil provient TOUJOURS du serveur (profil Supabase vérifié), jamais du
 * navigateur ni du modèle.
 */

import { buildSystemPrompt as composePrompt, profileOf } from "./prompts/composePrompt.js";

export { profileOf };

/** Construit le message système pour un profil autorisé + contexte serveur. */
export function buildSystemPrompt(params) {
  return composePrompt(params);
}

/** Suggestions contextuelles par profil (affichées dans l'état d'accueil). */
export const SUGGESTIONS_BY_ROLE = Object.freeze({
  directeur: [
    "Fais-moi une synthèse des effectifs et de la moyenne générale de l'établissement.",
    "Quelles classes présentent les résultats les plus faibles et que recommandes-tu ?",
    "Prépare un projet de communication aux familles sur le suivi des résultats.",
    "Analyse les absences consolidées par classe et propose des pistes d'action.",
    "Liste-moi les élèves de mon établissement avec leurs noms et leurs classes.",
  ],
  professeur: [
    "Prépare un cours de 45 minutes sur un chapitre de ma matière avec objectifs et exercices.",
    "Génère un questionnaire de 10 questions avec barème et corrigé.",
    "Analyse la moyenne et la répartition des résultats de l'une de mes classes.",
    "Crée une fiche de révision structurée et un plan d'exercices différenciés.",
    "Donne-moi la liste nominative des élèves de l'une de mes classes.",
  ],
  eleve: [
    "Explique-moi une notion difficile étape par étape avec un exemple simple.",
    "Propose-moi 5 exercices progressifs et leurs corrections détaillées.",
    "Fais-moi une fiche de révision concise avec les points clés à retenir.",
    "Aide-moi à construire un programme de révision sur deux semaines.",
  ],
  parent: [
    "Explique-moi le bulletin de mon enfant et ses points forts et difficultés.",
    "Quelle est la moyenne de mon enfant et comment la comprendre ?",
    "Propose-moi un programme de révision à la maison pour mon enfant.",
    "Comment aider mon enfant à mieux organiser ses devoirs ?",
  ],
});

/** Nom d'affichage du rôle dans l'interface. */
export const ROLE_LABELS = Object.freeze({
  directeur: "Direction",
  professeur: "Professeur",
  instituteur: "Instituteur",
  eleve: "Élève",
  parent: "Parent",
});
