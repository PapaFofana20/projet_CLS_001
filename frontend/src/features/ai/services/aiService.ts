// Accès à l'API Classora AI : historique (callFunction) et streaming NDJSON.
// Aucun secret côté navigateur : seul le jeton Supabase de la session est envoyé.

import { callFunction } from "@/lib/functions";
import { supabase } from "@/lib/supabase";
import type { AIConversation, AICapabilities, AIAttachmentInput, AIMessage, AIStreamEvent } from "../types/ai.types";

const CONTENT_TYPE = "application/x-ndjson; charset=utf-8";

async function apiBase(): Promise<string> {
  const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "");
  if (!base) throw new Error("API non configurée : définissez VITE_API_URL pour ce build.");
  return base;
}

/** Lit l'enveloppe { error } des réponses non OK. */
async function readError(res: Response): Promise<Error> {
  try {
    const payload = (await res.json()) as { error?: unknown };
    if (typeof payload.error === "string") return new Error(payload.error);
  } catch {
    /* corps non JSON */
  }
  return new Error(`Erreur du service IA (HTTP ${res.status}). Réessayez dans un instant.`);
}

export function getAiCapabilities(): Promise<AICapabilities> {
  return callFunction<AICapabilities>("api/ai/capabilities", undefined, "GET");
}

export function listAIConversations(): Promise<{ conversations: AIConversation[] }> {
  return callFunction<{ conversations: AIConversation[] }>("api/ai/conversations", undefined, "GET");
}

export function createAIConversation(title?: string): Promise<{ conversation: AIConversation }> {
  return callFunction<{ conversation: AIConversation }>("api/ai/conversations", title ? { title } : {}, "POST");
}

export function getAIConversation(id: string): Promise<{ conversation: AIConversation; messages: AIMessage[] }> {
  return callFunction<{ conversation: AIConversation; messages: AIMessage[] }>(`api/ai/conversations/${encodeURIComponent(id)}`, undefined, "GET");
}

export function renameAIConversation(id: string, title: string): Promise<{ conversation: AIConversation }> {
  return callFunction<{ conversation: AIConversation }>(`api/ai/conversations/${encodeURIComponent(id)}`, { title }, "PATCH");
}

export function deleteAIConversation(id: string): Promise<{ ok: boolean }> {
  return callFunction<{ ok: boolean }>(`api/ai/conversations/${encodeURIComponent(id)}`, undefined, "DELETE");
}

/** Transcription d'un enregistrement vocal (repli dictée navigateur) via Whisper côté serveur. */
export async function transcribeAudio(dataUrl: string): Promise<string> {
  const base = await apiBase();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Session expirée. Reconnectez-vous.");
  const res = await fetch(`${base}/api/ai/transcribe`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ audio: { dataUrl } }),
  });
  if (!res.ok) throw await readError(res);
  const payload = (await res.json()) as { text?: unknown };
  return typeof payload.text === "string" ? payload.text.trim() : "";
}

export interface StreamChatParams {
  conversationId?: string | null;
  message?: string;
  regenerate?: boolean;
  attachments?: AIAttachmentInput[];
  signal: AbortSignal;
  onEvent: (event: AIStreamEvent) => void;
}

/**
 * POST /api/ai/chat avec lecture progressive NDJSON (une ligne JSON par event).
 * L'annulation passe par AbortController ; aucune réponse fictive n'est produite.
 */
export async function streamAIChat({ conversationId, message, regenerate, attachments, signal, onEvent }: StreamChatParams): Promise<void> {
  const base = await apiBase();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Session expirée. Reconnectez-vous.");

  let res: Response;
  try {
    res = await fetch(`${base}/api/ai/chat`, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Accept: CONTENT_TYPE,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...(conversationId ? { conversationId } : {}),
        ...(message ? { message } : {}),
        ...(regenerate ? { regenerate: true } : {}),
        ...(attachments?.length ? { attachments } : {}),
      }),
      signal,
    });
  } catch (e) {
    if (signal.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
    const err = new Error("Service indisponible. Vérifiez que l'API est démarrée et que VITE_API_URL est correct.");
    // @ts-expect-error - Error cause non typé en ES2020 mais pris en charge à l'exécution
    err.cause = e;
    throw err;
  }

  if (!res.ok) throw await readError(res);
  if (!res.body) throw new Error("Flux indisponible : le navigateur ne prend pas en charge le streaming.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) {
        try {
          onEvent(JSON.parse(line) as AIStreamEvent);
        } catch {
          // Ligne tronquée ou non conforme : ignorée sans casser le flux.
        }
      }
      newline = buffer.indexOf("\n");
    }
  }
  const last = buffer.trim();
  if (last) {
    try {
      onEvent(JSON.parse(last) as AIStreamEvent);
    } catch {
      /* ignore */
    }
  }
}
