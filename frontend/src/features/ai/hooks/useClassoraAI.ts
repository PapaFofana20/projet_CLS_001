// État conversationnel de Classora AI : historique, streaming, annulation,
// régénération, renommage et suppression. Aucune donnée fictive.

import { useCallback, useEffect, useRef, useState } from "react";
import * as aiService from "../services/aiService";
import type { AIAttachmentInput, AIConversation, AICapabilities, AIMessage, AIStreamEvent } from "../types/ai.types";

function sortConversations(list: AIConversation[]): AIConversation[] {
  return [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

function upsertConversation(list: AIConversation[], item: AIConversation): AIConversation[] {
  const exists = list.some((c) => c.id === item.id);
  return sortConversations(exists ? list.map((c) => (c.id === item.id ? item : c)) : [item, ...list]);
}

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

interface RunOptions {
  conversationId: string | null;
  message?: string;
  regenerate?: boolean;
  attachments?: AIAttachmentInput[];
  tempUserId?: string;
  tempAssistantId: string;
}

export function useClassoraAI() {
  const [capabilities, setCapabilities] = useState<AICapabilities | null>(null);
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [caps, list] = await Promise.all([aiService.getAiCapabilities(), aiService.listAIConversations()]);
      setCapabilities(caps);
      setConversations(sortConversations(list.conversations));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger Classora AI.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => controllerRef.current?.abort();
  }, [refresh]);

  const handleEvent = useCallback((event: AIStreamEvent, opts: RunOptions, localConversationId: { current: string | null }) => {
    switch (event.type) {
      case "conversation": {
        localConversationId.current = event.conversationId;
        setActiveId(event.conversationId);
        setConversations((prev) => upsertConversation(prev, {
          id: event.conversationId,
          title: event.title,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));
        break;
      }
      case "user_message": {
        if (!opts.tempUserId) break;
        setMessages((prev) => prev.map((m) => (m.id === opts.tempUserId ? { ...m, id: event.id, createdAt: event.createdAt } : m)));
        break;
      }
      case "tool_start": {
        setMessages((prev) => prev.map((m) => m.id === opts.tempAssistantId
          ? { ...m, tools: [...(m.tools ?? []), { name: event.name, category: event.category, status: "running" }] }
          : m));
        break;
      }
      case "tool_result": {
        setMessages((prev) => prev.map((m) => m.id === opts.tempAssistantId
          ? {
              ...m,
              tools: (m.tools ?? []).map((t) =>
                t.name === event.name && t.status === "running"
                  ? { ...t, status: event.ok ? "done" : "error", ok: event.ok, result: event.result }
                  : t,
              ),
            }
          : m));
        break;
      }
      case "delta": {
        setMessages((prev) => prev.map((m) => (m.id === opts.tempAssistantId ? { ...m, content: m.content + event.text } : m)));
        break;
      }
      case "done": {
        setMessages((prev) => prev.map((m) => m.id === opts.tempAssistantId
          ? { ...m, id: event.messageId, content: event.content, createdAt: event.createdAt }
          : m));
        const cid = localConversationId.current ?? opts.conversationId;
        if (cid) {
          setConversations((prev) => prev.map((c) => (c.id === cid ? { ...c, updated_at: event.createdAt ?? new Date().toISOString() } : c)));
        }
        break;
      }
      case "error": {
        setError(event.error);
        setMessages((prev) => prev.filter((m) => m.id !== opts.tempAssistantId || m.content.length > 0));
        break;
      }
    }
  }, []);

  const runStream = useCallback(async (opts: RunOptions) => {
    if (controllerRef.current) return;
    setError(null);
    setStreaming(true);
    const controller = new AbortController();
    controllerRef.current = controller;
    const localConversationId = { current: opts.conversationId };
    try {
      await aiService.streamAIChat({
        conversationId: opts.conversationId,
        message: opts.message,
        regenerate: opts.regenerate,
        attachments: opts.attachments,
        signal: controller.signal,
        onEvent: (event) => handleEvent(event, opts, localConversationId),
      });
    } catch (e) {
      if (controller.signal.aborted) {
        setMessages((prev) => prev.map((m) => (m.id === opts.tempAssistantId ? { ...m, stopped: true } : m)));
      } else {
        setError(e instanceof Error ? e.message : "Une erreur est survenue. Réessayez.");
        setMessages((prev) => prev.filter((m) => m.id !== opts.tempAssistantId || m.content.length > 0));
      }
    } finally {
      controllerRef.current = null;
      setStreaming(false);
    }
  }, [handleEvent]);

  const sendMessage = useCallback(async (text: string, attachments: AIAttachmentInput[] = []) => {
    const content = text.trim();
    if ((!content && !attachments.length) || streaming) return;
    const tempUserId = uid("user");
    const tempAssistantId = uid("assistant");
    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId, role: "user", content,
        ...(attachments.length ? { attachments: attachments.map((a) => ({ name: a.name, kind: a.kind })) } : {}),
      },
      { id: tempAssistantId, role: "assistant", content: "", tools: [] },
    ]);
    await runStream({
      conversationId: activeIdRef.current,
      message: content || undefined,
      attachments: attachments.length ? attachments : undefined,
      tempUserId,
      tempAssistantId,
    });
  }, [runStream, streaming]);

  const regenerate = useCallback(async () => {
    if (streaming || !activeIdRef.current) return;
    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    if (!lastAssistant) return;
    const tempAssistantId = uid("assistant");
    setMessages((prev) => {
      const copy = [...prev];
      const index = copy.findIndex((m) => m.id === lastAssistant.id);
      if (index !== -1) copy.splice(index, 1);
      return [...copy, { id: tempAssistantId, role: "assistant", content: "", tools: [] }];
    });
    await runStream({
      conversationId: activeIdRef.current,
      regenerate: true,
      tempAssistantId,
    });
  }, [messages, runStream, streaming]);

  const stopGeneration = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  const selectConversation = useCallback(async (id: string) => {
    if (id === activeIdRef.current) return;
    controllerRef.current?.abort();
    setLoadingConversation(true);
    setError(null);
    try {
      const { conversation, messages: rows } = await aiService.getAIConversation(id);
      setActiveId(conversation.id);
      setMessages(rows.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt ?? m.created_at })));
      setConversations((prev) => upsertConversation(prev, conversation));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'ouvrir cette conversation.");
    } finally {
      setLoadingConversation(false);
    }
  }, []);

  const newConversation = useCallback(() => {
    controllerRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setError(null);
    setStreaming(false);
  }, []);

  const renameConversation = useCallback(async (id: string, title: string) => {
    const clean = title.trim().slice(0, 100);
    if (!clean) return;
    try {
      const { conversation } = await aiService.renameAIConversation(id, clean);
      setConversations((prev) => prev.map((c) => (c.id === id ? conversation : c)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de renommer la conversation.");
    }
  }, []);

  const deleteConversation = useCallback(async (id: string) => {
    try {
      await aiService.deleteAIConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeIdRef.current === id) {
        setActiveId(null);
        setMessages([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de supprimer la conversation.");
    }
  }, []);

  const canRegenerate = !streaming && activeId !== null && messages.some((m) => m.role === "assistant");

  return {
    capabilities,
    conversations,
    activeId,
    messages,
    loading,
    loadingConversation,
    streaming,
    error,
    canRegenerate,
    clearError: () => setError(null),
    refresh,
    sendMessage,
    stopGeneration,
    regenerate,
    selectConversation,
    newConversation,
    renameConversation,
    deleteConversation,
  };
}
