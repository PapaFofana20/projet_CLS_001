// Types du module Classora AI (streaming NDJSON + historique persistant).

export type AIRoleGroup = "directeur" | "professeur" | "eleve";

export interface AIConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AIToolActivity {
  name: string;
  category: "consultation" | "pedagogique" | "analyse";
  ok?: boolean;
  status: "running" | "done" | "error";
  result?: unknown;
}

export interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  /** Colonne brute renvoyée par l'API d'historique. */
  created_at?: string;
  tools?: AIToolActivity[];
  /** Génération interrompue par l'utilisateur (non persistée côté serveur). */
  stopped?: boolean;
  /** Libellé du modèle qui a répondu (ne contient aucune information de consommation). */
  model?: string | null;
}

export interface AICapabilities {
  role: string;
  roleLabel: string;
  schoolName: string;
  suggestions: string[];
  tools: { name: string; category: string }[];
  configured: boolean;
}

export type AIStreamEvent =
  | { type: "conversation"; conversationId: string; title: string }
  | { type: "user_message"; id: string; content: string; createdAt?: string }
  | { type: "tool_start"; name: string; category: AIToolActivity["category"] }
  | { type: "tool_result"; name: string; category: AIToolActivity["category"]; ok: boolean; result: unknown }
  | { type: "delta"; text: string }
  | { type: "done"; messageId: string; content: string; createdAt?: string; model?: string }
  | { type: "error"; error: string };
