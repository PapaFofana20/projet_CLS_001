// Textes du site public : fonctionnalités par rôle et sujets du formulaire de contact.
export interface RoleFeature {
  id: string;
  /** Libellé affiché au-dessus du titre. */
  role: string;
  /** Nom de l'icône Material Symbols. */
  icon: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  bullets: string[];
  /** Fonctions réellement disponibles dans le chat Classora AI pour ce rôle (alignées sur les outils backend autorisés). Absent : pas d'encadré IA. */
  aiFeatures?: string[];
}

const dashboardImg = "/images/role-directeur.webp"; // remplacé par scène classe (3 rôles)
const enseignantsImg = "/images/role-professeurs.webp"; // remplacé par image enseignant
const eleveImg = "/images/hero-1.webp"; // CONSERVÉ - image élève non remplacée
const parentsImg = "/images/role-parents.webp"; // remplacé par parent téléphone

/** Fonctionnalités détaillées, rôle par rôle, sur la page Fonctionnalités. */
export const roleFeatures: RoleFeature[] = [
  {
    id: "directeur",
    role: "Directeur",
    icon: "space_dashboard",
    title: "Tout piloter depuis un seul tableau de bord.",
    description:
      "Effectifs, recouvrement, classes, enseignants, affectations, emploi du temps et paramètres : la direction voit l'état de l'école en temps réel et agit sans changer d'outil.",
    image: dashboardImg,
    imageAlt: "Trois responsables de l'école réunis dans un bureau",
    bullets: [
      "Vue d'ensemble des effectifs et des encaissements",
      "Classes, personnel et affectations au même endroit",
      "Emploi du temps publié aux classes en un clic",
      "Bulletins et rapports exportables",
    ],
    aiFeatures: [
      "Synthèse de l'établissement : effectifs, moyenne générale et classes à surveiller",
      "Analyse des résultats par classe, avec recommandations concrètes",
      "Absences consolidées par classe et pistes d'action",
      "Charge pédagogique et spécialités des enseignants, sans données personnelles",
      "Rédaction de communications aux familles (résultats, organisation)",
    ],
  },
  {
    id: "professeurs",
    role: "Professeurs",
    icon: "school",
    title: "Enseigner, noter et suivre ses classes.",
    description:
      "Chaque enseignant retrouve uniquement ses classes et ses matières. Il saisit les notes et consulte ses affectations, sans jamais sortir de son périmètre.",
    image: enseignantsImg,
    imageAlt: "Deux enseignants sénégalais échangeant dans une salle de classe",
    bullets: [
      "Accès limité à ses classes et à ses matières",
      "Saisie des notes par période et par coefficient",
      "Appréciations et synthèse de sa classe principale",
    ],
    aiFeatures: [
      "Préparation de cours cadrés : objectifs, déroulé et exercices, dans ses classes",
      "Questionnaires et évaluations avec barème et corrigé",
      "Séries d'exercices progressives et différenciées, puis corrections détaillées",
      "Fiches de révision prêtes à distribuer",
      "Analyse de la moyenne et de la répartition des résultats de ses classes",
    ],
  },
  {
    id: "eleves",
    role: "Élèves",
    icon: "person",
    title: "Un espace personnel pour suivre sa scolarité.",
    description:
      "L'élève consulte ses notes, ses moyennes, son rang, ses absences et son emploi du temps publié. Il sait où il en est, à tout moment, depuis son téléphone.",
    image: eleveImg,
    imageAlt: "Élève consultant son emploi du temps sur son téléphone",
    bullets: [
      "Notes et moyennes par matière",
      "Rang et appréciations de chaque période",
      "Emploi du temps publié et absences",
      "Bulletins consultables et téléchargeables",
    ],
    aiFeatures: [
      "Explications étape par étape, avec des exemples simples",
      "Exercices progressifs adaptés à son niveau, avec corrections détaillées",
      "Questionnaires d'entraînement pour vérifier ses acquis",
      "Fiches de révision et programme de révision personnalisé",
      "Analyse de sa progression personnelle et de ses absences",
    ],
  },
  {
    id: "parents",
    role: "Parents",
    icon: "family_restroom",
    title: "Suivre ses enfants, payer et rester informé.",
    description:
      "Un seul compte pour tous les enfants, quel que soit le cycle. Les parents suivent les notes et règlent les échéances.",
    image: parentsImg,
    imageAlt: "Parent consultant ses paiements sur son téléphone",
    bullets: [
      "Plusieurs élèves rattachés à un même compte",
      "Notes, bulletins et absences en temps réel",
      "Paiement Wave, Orange Money ou Free Money",
      "Reçus et relances des impayés",
    ],
  },
];

export const subjectsContact = ["Demande de démonstration", "Tarifs et devis", "Support technique", "Partenariat", "Autre"];
