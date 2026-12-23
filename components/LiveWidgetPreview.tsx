"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Home,
  Mail,
  MessageSquare,
  Plus,
  Send,
} from "lucide-react";
import { MarkdownText } from "@/components/MarkdownText";
import type {
  ChatMessage,
  KnowledgeDoc,
  WidgetAppearance,
  XRayTrace,
} from "@/lib/types";

interface Props {
  appearance: WidgetAppearance;
  docs: KnowledgeDoc[];
  onXRay?: (trace: XRayTrace) => void;
  onConversationUpdated?: () => void;
}

export function LiveWidgetPreview({
  appearance,
  docs,
  onXRay,
  onConversationUpdated,
}: Props) {
  const [tab, setTab] = useState<"home" | "chat" | "help">(
    appearance.showHomeTab ? "home" : "chat"
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [helpQuery, setHelpQuery] = useState("");
  const [selectedDoc, setSelectedDoc] = useState<KnowledgeDoc | null>(null);

  const [leadSubmitted, setLeadSubmitted] = useState(false);
  const [leadDismissed, setLeadDismissed] = useState(false);
  const [showManualLead, setShowManualLead] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadCompany, setLeadCompany] = useState("");

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    if (!appearance.showHomeTab && tab === "home") setTab("chat");
    if (!appearance.showHelpTab && tab === "help") setTab("chat");
  }, [appearance.showHomeTab, appearance.showHelpTab, tab]);

  const isDark = appearance.themeMode === "dark";
  const theme = appearance.theme;
  const accent = appearance.accentColor || "#2563EB";
  const accentEnd = appearance.accentEndColor || "#1D4ED8";
  const headerIsColored =
    appearance.headerStyle === "solid" || appearance.headerStyle === "gradient";

  const accentBg =
    appearance.headerStyle === "gradient"
      ? { background: `linear-gradient(135deg, ${accent}, ${accentEnd})` }
      : { backgroundColor: accent };

  const panelRadiusPx =
    theme?.panelRadius ??
    (appearance.borderRadius === "sharp"
      ? 10
      : appearance.borderRadius === "rounded"
        ? 24
        : 16);
  const bubbleRadiusPx = theme?.bubbleRadius ?? 14;
  const userBg = theme?.userBubbleBg || accent;
  const userText = theme?.userBubbleText || "#FFFFFF";
  const botBg = isDark ? "#1B1F27" : theme?.botBubbleBg || "#F4F4F5";
  const botText = isDark ? "#F4F4F5" : theme?.botBubbleText || "#111827";
  const panelBg = isDark ? "#0F1115" : theme?.bgColor || "#FFFFFF";
  const borderCol = isDark ? "rgba(255,255,255,0.1)" : theme?.borderColor || "#ECECEC";
  const textCol = isDark ? "#FAFAFA" : theme?.textColor || "#0A0A0A";
  const shadowCss =
    theme?.shadowStyle === "none"
      ? "none"
      : theme?.shadowStyle === "elevated"
        ? "0 28px 65px -14px rgba(10,10,10,0.24)"
        : "0 18px 44px -14px rgba(10,10,10,0.12)";

  const needsPreChatGate =
    appearance.emailCollectionMode === "before_chat" &&
    !leadSubmitted &&
    !leadDismissed &&
    messages.length === 0;

  const needsAfterFirst =
    appearance.emailCollectionMode === "after_first_message" &&
    !leadSubmitted &&
    !leadDismissed &&
    !streaming &&
    messages.some((m) => m.role === "assistant" && m.content);

  const submitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadEmail.includes("@")) return;
    await fetch("/api/widget/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: conversationId ?? undefined,
        name: leadName,
        email: leadEmail,
        company: leadCompany,
        pageUrl: typeof window !== "undefined" ? window.location.href : "",
      }),
    });
    setLeadSubmitted(true);
    setShowManualLead(false);
    onConversationUpdated?.();
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;
    setTab("chat");
    setInput("");
    setStreaming(true);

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
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversationId ?? undefined,
          visitorId: "studio_preview_visitor",
          visitorName: leadName || undefined,
          visitorEmail: leadEmail || undefined,
          message: trimmed,
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
          stream: true,
        }),
      });

      if (!res.ok || !res.body) throw new Error("Failed to send message");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const evMatch = chunk.match(/^event:\s*(.+)$/m);
          const dataMatch = chunk.match(/^data:\s*(.+)$/m);
          if (!evMatch || !dataMatch) continue;
          const ev = evMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]);

          if (ev === "meta" && payload.conversationId) {
            setConversationId(payload.conversationId);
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
            if (payload.xray && onXRay) {
              onXRay(payload.xray as XRayTrace);
            }
            onConversationUpdated?.();
          }
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAiId
            ? {
                ...m,
                content:
                  err instanceof Error ? err.message : "Could not reach /api/chat",
              }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const giveFeedback = async (msgId: string, feedback: "up" | "down") => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback } : m))
    );
    await fetch("/api/widget/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: msgId, feedback }),
    });
    onConversationUpdated?.();
  };

  const enabledDocs = docs.filter((d) => d.enabled);
  const featuredDocs = enabledDocs.filter((d) => d.featured).slice(0, 3);
  const filteredDocs = helpQuery.trim()
    ? enabledDocs.filter(
        (d) =>
          d.title.toLowerCase().includes(helpQuery.toLowerCase()) ||
          d.content.toLowerCase().includes(helpQuery.toLowerCase())
      )
    : enabledDocs;

  return (
    <div
      className="cw-preview-root flex flex-col overflow-hidden border transition-colors"
      style={{
        width: `${Math.min(Math.max(theme?.panelWidth ?? 392, 320), 440)}px`,
        maxWidth: "100%",
        height: `${Math.min(Math.max(theme?.panelHeight ?? 600, 460), 680)}px`,
        borderRadius: `${panelRadiusPx}px`,
        backgroundColor: panelBg,
        borderColor: borderCol,
        color: textCol,
        fontFamily: theme?.fontFamily || undefined,
        boxShadow: shadowCss,
      }}
    >
      {appearance.customCss ? <style>{appearance.customCss}</style> : null}
      {/* HOME TAB */}
      {tab === "home" && appearance.showHomeTab && (
        <>
          <div
            className={`px-5 pb-5 pt-5 ${
              headerIsColored
                ? "text-white"
                : isDark
                  ? "border-b border-white/10"
                  : "border-b border-[#ECECEC]"
            }`}
            style={headerIsColored ? accentBg : undefined}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {appearance.avatarUrl ? (
                  <img
                    src={appearance.avatarUrl}
                    alt={appearance.brandName}
                    className="h-6 max-w-[110px] object-contain"
                  />
                ) : null}
                <span className="font-display text-sm font-semibold">
                  {appearance.brandName}
                </span>
              </div>
            </div>
            <h3 className="font-display text-xl font-semibold tracking-tight">
              {appearance.greetingTitle}
            </h3>
            <p
              className={`mt-1 text-[13px] ${
                headerIsColored ? "text-white/85" : "text-[#71717A]"
              }`}
            >
              {appearance.greetingSubtitle}
            </p>
            <div
              className={`mt-3 inline-flex items-center gap-1.5 text-xs ${
                headerIsColored ? "text-white/90" : "text-[#71717A]"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {appearance.statusText}
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
            <button
              onClick={() => setTab("chat")}
              className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                isDark
                  ? "border-white/10 bg-[#161920] hover:bg-[#1D212B]"
                  : "border-[#ECECEC] bg-white hover:bg-[#FAFAFA]"
              }`}
            >
              <div>
                <div className="text-[13.5px] font-semibold">
                  {messages.length > 0 ? "Continue chat" : "Ask a question"}
                </div>
                <div className="text-xs text-[#71717A]">
                  {messages.length > 0
                    ? `${messages.length} messages`
                    : appearance.statusText}
                </div>
              </div>
              <ArrowRight className="h-4 w-4" style={{ color: accent }} />
            </button>

            {appearance.starterPrompts.length > 0 && (
              <div className="pt-1">
                <div className="mb-1.5 text-[11px] font-medium text-[#9CA3AF]">
                  Suggested
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {appearance.starterPrompts.map((sp) => (
                    <button
                      key={sp.id}
                      onClick={() => void sendMessage(sp.prompt)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        isDark
                          ? "border-white/10 bg-[#161920] hover:border-white/25"
                          : "border-[#ECECEC] bg-white hover:border-[#2563EB] hover:text-[#2563EB]"
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {appearance.showHelpTab && featuredDocs.length > 0 && (
              <div className="pt-1">
                <div className="mb-1.5 text-[11px] font-medium text-[#9CA3AF]">
                  Help
                </div>
                <div className="space-y-1.5">
                  {featuredDocs.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => {
                        setSelectedDoc(doc);
                        setTab("help");
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                        isDark
                          ? "border-white/10 bg-[#161920] hover:bg-[#1D212B]"
                          : "border-[#ECECEC] bg-white hover:bg-[#FAFAFA]"
                      }`}
                    >
                      <span className="truncate pr-2 text-xs font-medium">
                        {doc.title}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* CHAT TAB */}
      {(tab === "chat" || (!appearance.showHomeTab && !appearance.showHelpTab)) && (
        <>
          <div
            className={`flex items-center justify-between px-4 py-3 ${
              headerIsColored
                ? "text-white"
                : isDark
                  ? "border-b border-white/10"
                  : "border-b border-[#ECECEC]"
            }`}
            style={headerIsColored ? accentBg : undefined}
          >
            <div className="flex items-center gap-2.5">
              {appearance.avatarUrl ? (
                <img
                  src={appearance.avatarUrl}
                  alt={appearance.brandName}
                  className="h-6 max-w-[100px] object-contain"
                />
              ) : null}
              <div>
                <div className="font-display text-sm font-semibold leading-tight">
                  {appearance.brandName}
                </div>
                <div
                  className={`text-[11px] ${
                    headerIsColored ? "text-white/80" : "text-[#71717A]"
                  }`}
                >
                  {leadSubmitted ? "Email saved" : appearance.statusText}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {appearance.emailCollectionMode !== "off" && !leadSubmitted && (
                <button
                  onClick={() => setShowManualLead((v) => !v)}
                  title="Leave email"
                  className={`rounded-lg border p-1.5 transition ${
                    headerIsColored
                      ? "border-white/20 text-white hover:bg-white/15"
                      : isDark
                        ? "border-white/10 text-zinc-400 hover:bg-white/5"
                        : "border-[#ECECEC] text-[#71717A] hover:bg-[#FAFAFA]"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => {
                  setConversationId(null);
                  setMessages([]);
                  setLeadDismissed(false);
                }}
                title="New chat"
                className={`rounded-lg border p-1.5 transition ${
                  headerIsColored
                    ? "border-white/20 text-white hover:bg-white/15"
                    : isDark
                      ? "border-white/10 text-zinc-400 hover:bg-white/5"
                      : "border-[#ECECEC] text-[#71717A] hover:bg-[#FAFAFA]"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {/* Initial welcome bubble */}
            {messages.length === 0 && appearance.initialMessage && (
              <>
                <div className="flex flex-col items-start">
                  <div
                    className={`max-w-[86%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      isDark
                        ? "bg-[#1B1F27] text-zinc-100"
                        : "bg-[#F4F4F5] text-[#111827]"
                    }`}
                  >
                    <MarkdownText content={appearance.initialMessage} />
                  </div>
                </div>
                {!needsPreChatGate && appearance.starterPrompts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {appearance.starterPrompts.slice(0, 3).map((sp) => (
                      <button
                        key={sp.id}
                        onClick={() => void sendMessage(sp.prompt)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          isDark
                            ? "border-white/10 bg-[#161920] hover:border-white/25"
                            : "border-[#ECECEC] bg-white hover:border-[#2563EB] hover:text-[#2563EB]"
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Messages */}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-1.5 ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                {m.role === "human" && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Human Team
                  </span>
                )}

                <div
                  className={`max-w-[86%] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    m.role === "user" ? "rounded-br-sm" : "rounded-bl-sm"
                  }`}
                  style={
                    m.role === "user"
                      ? {
                          backgroundColor: userBg,
                          color: userText,
                          borderRadius: `${bubbleRadiusPx}px`,
                          borderBottomRightRadius: "4px",
                        }
                      : {
                          backgroundColor: botBg,
                          color: botText,
                          borderRadius: `${bubbleRadiusPx}px`,
                          borderBottomLeftRadius: "4px",
                        }
                  }
                >
                  {!m.content ? (
                    <span className="inline-flex gap-1 py-1">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#9CA3AF]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#9CA3AF] [animation-delay:0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#9CA3AF] [animation-delay:0.3s]" />
                    </span>
                  ) : m.role === "user" ? (
                    m.content
                  ) : (
                    <MarkdownText content={m.content} />
                  )}
                </div>

                {/* Action Cards */}
                {m.toolCalls
                  .filter((tc) => tc.uiCard)
                  .map((tc) => (
                    <div
                      key={tc.id}
                      className={`w-[86%] rounded-xl border p-3 ${
                        isDark
                          ? "border-white/10 bg-[#161920]"
                          : "border-[#ECECEC] bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        {tc.uiCard?.type === "booking" ? (
                          <Calendar className="h-3.5 w-3.5" style={{ color: accent }} />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        {tc.uiCard?.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#71717A]">
                        {tc.uiCard?.subtitle}
                      </div>
                      {tc.uiCard?.url && (
                        <a
                          href={tc.uiCard.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {tc.uiCard.ctaLabel || "Open"}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  ))}

                {/* Citations */}
                {appearance.showCitations &&
                  m.role === "assistant" &&
                  m.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.citations.map((c) => (
                        <button
                          key={c.docId}
                          onClick={() => {
                            const found = docs.find((d) => d.id === c.docId);
                            if (found && appearance.showHelpTab) {
                              setSelectedDoc(found);
                              setTab("help");
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] transition ${
                            isDark
                              ? "border-white/10 text-zinc-400 hover:text-white"
                              : "border-[#ECECEC] bg-white text-[#71717A] hover:border-[#2563EB] hover:text-[#2563EB]"
                          }`}
                        >
                          <BookOpen className="h-2.5 w-2.5" />
                          {c.title}
                        </button>
                      ))}
                    </div>
                  )}

                {/* Feedback */}
                {appearance.showFeedback &&
                  m.role === "assistant" &&
                  !streaming &&
                  !m.id.startsWith("tmp_") && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => void giveFeedback(m.id, "up")}
                        className={`rounded px-1.5 py-0.5 text-[10.5px] transition ${
                          m.feedback === "up"
                            ? "font-semibold text-[#2563EB]"
                            : "text-[#9CA3AF] hover:text-[#444444]"
                        }`}
                      >
                        Helpful
                      </button>
                      <button
                        onClick={() => void giveFeedback(m.id, "down")}
                        className={`rounded px-1.5 py-0.5 text-[10.5px] transition ${
                          m.feedback === "down"
                            ? "font-semibold text-rose-600"
                            : "text-[#9CA3AF] hover:text-[#444444]"
                        }`}
                      >
                        Not helpful
                      </button>
                    </div>
                  )}
              </div>
            ))}

            {/* Pre-chat / After-1st-message / Manual Email Collection Card */}
            {(needsPreChatGate || needsAfterFirst || showManualLead) && (
              <form
                onSubmit={submitLead}
                className={`space-y-2 rounded-xl border p-3.5 ${
                  isDark
                    ? "border-white/10 bg-[#161920]"
                    : "border-[#ECECEC] bg-[#FAFAFA]"
                }`}
              >
                <div className="text-xs font-semibold">
                  {appearance.emailCollectionTitle || "Leave your email"}
                </div>
                {appearance.collectName && (
                  <input
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Name"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                      isDark
                        ? "border-white/10 bg-[#0F1115]"
                        : "border-[#ECECEC] bg-white focus:border-[#2563EB]"
                    }`}
                  />
                )}
                <input
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="Work email"
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                    isDark
                      ? "border-white/10 bg-[#0F1115]"
                      : "border-[#ECECEC] bg-white focus:border-[#2563EB]"
                  }`}
                />
                {appearance.collectCompany && (
                  <input
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    placeholder="Company"
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                      isDark
                        ? "border-white/10 bg-[#0F1115]"
                        : "border-[#ECECEC] bg-white focus:border-[#2563EB]"
                    }`}
                  />
                )}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="submit"
                    className="flex-1 rounded-lg py-1.5 text-xs font-medium text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {needsPreChatGate ? "Start chat" : "Save"}
                  </button>
                  {appearance.allowSkipEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        setLeadDismissed(true);
                        setShowManualLead(false);
                      }}
                      className="px-2 py-1 text-xs text-[#71717A] hover:text-[#0A0A0A]"
                    >
                      Skip
                    </button>
                  )}
                </div>
              </form>
            )}

            <div ref={endRef} />
          </div>

          {!needsPreChatGate && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className={`flex items-center gap-2 border-t p-2.5 ${
                isDark ? "border-white/10" : "border-[#ECECEC]"
              }`}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={streaming}
                placeholder={appearance.inputPlaceholder || "Message..."}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none transition ${
                  isDark
                    ? "border-white/10 bg-[#161920] text-white focus:border-[#2563EB]"
                    : "border-[#ECECEC] bg-[#FAFAFA] focus:border-[#2563EB] focus:bg-white"
                }`}
              />
              <button
                type="submit"
                disabled={streaming || !input.trim()}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white transition disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </>
      )}

      {/* HELP TAB */}
      {tab === "help" && appearance.showHelpTab && (
        <>
          <div
            className={`flex items-center gap-2 border-b px-4 py-3 ${
              isDark ? "border-white/10" : "border-[#ECECEC]"
            }`}
          >
            {selectedDoc && (
              <button
                onClick={() => setSelectedDoc(null)}
                className="rounded-md px-1.5 py-0.5 text-xs text-[#71717A] hover:bg-[#F4F4F5]"
              >
                ←
              </button>
            )}
            <span className="truncate font-display text-sm font-semibold">
              {selectedDoc ? selectedDoc.title : "Help"}
            </span>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {selectedDoc ? (
              <div className="space-y-3">
                <div className="text-[13px] leading-relaxed">
                  <MarkdownText content={selectedDoc.content} />
                </div>
                <button
                  onClick={() =>
                    void sendMessage(`I have a question about "${selectedDoc.title}"`)
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2.5 text-left text-xs font-medium text-[#0A0A0A] hover:border-[#2563EB]"
                >
                  <span>Still need help? Ask AI</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#2563EB]" />
                </button>
              </div>
            ) : (
              <>
                <input
                  value={helpQuery}
                  onChange={(e) => setHelpQuery(e.target.value)}
                  placeholder="Search articles..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                    isDark
                      ? "border-white/10 bg-[#161920]"
                      : "border-[#ECECEC] bg-[#FAFAFA] focus:border-[#2563EB] focus:bg-white"
                  }`}
                />
                {filteredDocs.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => setSelectedDoc(doc)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      isDark
                        ? "border-white/10 bg-[#161920] hover:bg-[#1D212B]"
                        : "border-[#ECECEC] bg-white hover:bg-[#FAFAFA]"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-medium">
                        {doc.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#9CA3AF]">
                        {doc.category}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                  </button>
                ))}
              </>
            )}
          </div>
        </>
      )}

      {/* TAB BAR (hidden completely in Simple Chatbot mode) */}
      {(appearance.showHomeTab || appearance.showHelpTab) && (
        <div
          className={`flex border-t px-2 py-1.5 ${
            isDark ? "border-white/10" : "border-[#ECECEC]"
          }`}
        >
          {appearance.showHomeTab && (
            <button
              onClick={() => setTab("home")}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-medium transition ${
                tab === "home"
                  ? isDark
                    ? "bg-white/10 text-white"
                    : "bg-[#F4F4F5] font-semibold text-[#0A0A0A]"
                  : "text-[#9CA3AF]"
              }`}
            >
              <Home className="h-4 w-4" />
              Home
            </button>
          )}
          <button
            onClick={() => setTab("chat")}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-medium transition ${
              tab === "chat"
                ? isDark
                  ? "bg-white/10 text-white"
                  : "bg-[#F4F4F5] font-semibold text-[#0A0A0A]"
                : "text-[#9CA3AF]"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            Chat
          </button>
          {appearance.showHelpTab && (
            <button
              onClick={() => {
                setSelectedDoc(null);
                setTab("help");
              }}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-medium transition ${
                tab === "help"
                  ? isDark
                    ? "bg-white/10 text-white"
                    : "bg-[#F4F4F5] font-semibold text-[#0A0A0A]"
                  : "text-[#9CA3AF]"
              }`}
            >
              <HelpCircle className="h-4 w-4" />
              Help
            </button>
          )}
        </div>
      )}

      {appearance.showBranding && (
        <div className="pb-2 pt-0.5 text-center text-[10.5px] text-[#9CA3AF]">
          Powered by <span className="font-semibold text-[#71717A]">ChatWidget</span>
        </div>
      )}
    </div>
  );
}
