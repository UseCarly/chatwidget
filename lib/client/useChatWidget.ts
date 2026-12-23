"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChatMessage, WidgetAppearance, XRayTrace } from "@/lib/types";

export interface HeadlessHelpArticle {
  id: string;
  title: string;
  category: string;
  url: string;
  featured: boolean;
  excerpt: string;
  content: string;
}

export interface UseChatWidgetOptions {
  /** Origin of your ChatWidget server (defaults to same origin "") */
  apiBase?: string;
  /** Optional logged-in visitor identity */
  identify?: {
    name?: string;
    email?: string;
    company?: string;
    [key: string]: string | undefined;
  };
  /** Poll for live human agent replies from Studio Inbox (ms, default 5000, 0 to disable) */
  pollIntervalMs?: number;
}

/**
 * Headless React hook for 100% custom chat UIs.
 *
 * Build any layout, design system, drawer, modal, or floating widget in your own
 * Tailwind/CSS while ChatWidget handles BYOK streaming, RAG citations, tools,
 * lead capture, Help articles, and live Human Inbox replies.
 */
export function useChatWidget(options: UseChatWidgetOptions = {}) {
  const apiBase = (options.apiBase || "").replace(/\/+$/, "");
  const pollIntervalMs = options.pollIntervalMs ?? 5000;

  const [appearance, setAppearance] = useState<WidgetAppearance | null>(null);
  const [helpArticles, setHelpArticles] = useState<HeadlessHelpArticle[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [lastXRay, setLastXRay] = useState<XRayTrace | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getVisitorId = useCallback(() => {
    if (typeof window === "undefined") return "ssr_visitor";
    const existing = localStorage.getItem("cw_headless_visitor_id");
    if (existing) return existing;
    const id = `vis_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem("cw_headless_visitor_id", id);
    return id;
  }, []);

  // Load public config & help articles
  useEffect(() => {
    let active = true;
    fetch(`${apiBase}/api/widget/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAppearance(data.appearance ?? null);
        setHelpArticles(data.helpArticles ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiBase]);

  // Restore saved conversation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("cw_headless_conversation_id");
    if (!saved) return;
    setConversationId(saved);
    fetch(
      `${apiBase}/api/widget/conversations?conversationId=${encodeURIComponent(saved)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.messages) setMessages(data.messages);
      })
      .catch(() => {});
  }, [apiBase]);

  // Poll for live human agent replies
  useEffect(() => {
    if (!conversationId || pollIntervalMs <= 0) return;
    const timer = setInterval(async () => {
      if (streaming) return;
      try {
        const res = await fetch(
          `${apiBase}/api/widget/conversations?conversationId=${encodeURIComponent(conversationId)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            setMessages((prev) =>
              data.messages.length !== prev.length ? data.messages : prev
            );
          }
        }
      } catch {
        // ignore
      }
    }, pollIntervalMs);
    return () => clearInterval(timer);
  }, [apiBase, conversationId, pollIntervalMs, streaming]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;
      setStreaming(true);
      setError(null);

      const tempUser: ChatMessage = {
        id: `tmp_u_${Date.now()}`,
        conversationId: conversationId ?? "pending",
        role: "user",
        content: trimmed,
        citations: [],
        toolCalls: [],
        feedback: null,
        createdAt: new Date().toISOString(),
      };
      const tempAiId = `tmp_a_${Date.now()}`;
      const tempAi: ChatMessage = {
        id: tempAiId,
        conversationId: conversationId ?? "pending",
        role: "assistant",
        content: "",
        citations: [],
        toolCalls: [],
        feedback: null,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, tempUser, tempAi]);

      try {
        const res = await fetch(`${apiBase}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: conversationId ?? undefined,
            visitorId: getVisitorId(),
            visitorName: options.identify?.name,
            visitorEmail: options.identify?.email,
            message: trimmed,
            pageUrl: typeof window !== "undefined" ? window.location.href : "",
            stream: true,
          }),
        });

        if (!res.ok || !res.body) throw new Error("Failed to reach ChatWidget API");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const chunk of events) {
            const evMatch = chunk.match(/^event:\s*(.+)$/m);
            const dataMatch = chunk.match(/^data:\s*(.+)$/m);
            if (!evMatch || !dataMatch) continue;
            const ev = evMatch[1].trim();
            const payload = JSON.parse(dataMatch[1]);

            if (ev === "meta" && payload.conversationId) {
              setConversationId(payload.conversationId);
              if (typeof window !== "undefined") {
                localStorage.setItem(
                  "cw_headless_conversation_id",
                  payload.conversationId
                );
              }
            } else if (ev === "tool") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAiId
                    ? { ...m, toolCalls: [...m.toolCalls, payload] }
                    : m
                )
              );
            } else if (ev === "delta" && payload.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAiId
                    ? { ...m, content: m.content + payload.text }
                    : m
                )
              );
            } else if (ev === "done") {
              if (payload.message) {
                setMessages((prev) =>
                  prev.map((m) => (m.id === tempAiId ? payload.message : m))
                );
              }
              if (payload.xray) setLastXRay(payload.xray);
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to send message";
        setError(msg);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempAiId ? { ...m, content: msg } : m))
        );
      } finally {
        setStreaming(false);
      }
    },
    [apiBase, conversationId, getVisitorId, options.identify, streaming]
  );

  const submitLead = useCallback(
    async (lead: { name?: string; email: string; company?: string; notes?: string }) => {
      const res = await fetch(`${apiBase}/api/widget/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversationId ?? undefined,
          ...lead,
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
        }),
      });
      return res.ok;
    },
    [apiBase, conversationId]
  );

  const sendFeedback = useCallback(
    async (messageId: string, feedback: "up" | "down") => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, feedback } : m))
      );
      await fetch(`${apiBase}/api/widget/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, feedback }),
      });
    },
    [apiBase]
  );

  const resetConversation = useCallback(() => {
    setConversationId(null);
    setMessages([]);
    if (typeof window !== "undefined") {
      localStorage.removeItem("cw_headless_conversation_id");
    }
  }, []);

  return {
    appearance,
    helpArticles,
    conversationId,
    messages,
    streaming,
    lastXRay,
    error,
    sendMessage,
    submitLead,
    sendFeedback,
    resetConversation,
  };
}
