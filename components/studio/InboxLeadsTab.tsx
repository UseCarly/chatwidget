"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Inbox,
  Send,
  Users,
} from "lucide-react";
import { MarkdownText } from "@/components/MarkdownText";
import type { ChatMessage, Conversation, Lead } from "@/lib/types";

interface Props {
  conversations: Conversation[];
  leads: Lead[];
  onRefresh: () => Promise<void>;
}

export function InboxLeadsTab({ conversations, leads, onRefresh }: Props) {
  const [subtab, setSubtab] = useState<"inbox" | "leads">("inbox");
  const [filter, setFilter] = useState<"all" | "escalated" | "open" | "resolved">("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    conversations[0]?.id ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);

  const filtered =
    filter === "all"
      ? conversations
      : conversations.filter((c) => c.status === filter);

  const selectedConv =
    filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!selectedConv) {
      setMessages([]);
      return;
    }
    let active = true;
    const load = async () => {
      const res = await fetch(`/api/conversations/${selectedConv.id}`);
      if (res.ok && active) {
        const data = await res.json();
        setMessages(data.messages ?? []);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [selectedConv?.id, conversations]);

  const sendHumanReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConv || !replyText.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/conversations/${selectedConv.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyText.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [...prev, data.message]);
        setReplyText("");
        await onRefresh();
      }
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (status: "open" | "resolved" | "escalated") => {
    if (!selectedConv) return;
    await fetch(`/api/conversations/${selectedConv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#ECECEC] bg-white p-1">
          <button
            onClick={() => setSubtab("inbox")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              subtab === "inbox"
                ? "bg-[#0A0A0A] text-white"
                : "text-[#444444] hover:bg-[#FAFAFA]"
            }`}
          >
            <Inbox className="h-3.5 w-3.5" />
            Inbox ({conversations.length})
          </button>
          <button
            onClick={() => setSubtab("leads")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              subtab === "leads"
                ? "bg-[#0A0A0A] text-white"
                : "text-[#444444] hover:bg-[#FAFAFA]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Leads ({leads.length})
          </button>
        </div>

        {subtab === "leads" && leads.length > 0 && (
          <a
            href="/api/leads?format=csv"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAFAFA]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        )}
      </div>

      {subtab === "inbox" ? (
        <div className="grid h-[580px] overflow-hidden rounded-xl border border-[#ECECEC] bg-white lg:grid-cols-[300px_1fr]">
          {/* Thread List */}
          <div className="flex flex-col border-r border-[#ECECEC]">
            <div className="flex gap-1 border-b border-[#ECECEC] p-2">
              {(["all", "escalated", "open", "resolved"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`flex-1 rounded-md py-1 text-[11px] font-medium capitalize transition ${
                    filter === f
                      ? "bg-[#0A0A0A] text-white"
                      : "text-[#71717A] hover:bg-[#FAFAFA]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex-1 divide-y divide-[#ECECEC] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#9CA3AF]">
                  No conversations yet.
                </div>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full p-3.5 text-left transition ${
                      selectedConv?.id === c.id ? "bg-[#F4F4F5]" : "hover:bg-[#FAFAFA]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#0A0A0A]">
                        {c.visitorEmail || c.visitorName || c.visitorId.slice(0, 12)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          c.status === "escalated"
                            ? "bg-[#EFF6FF] text-[#2563EB]"
                            : c.status === "resolved"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-[#F4F4F5] text-[#71717A]"
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#71717A]">
                      {c.lastMessagePreview || "New conversation"}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Thread Detail */}
          {selectedConv ? (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECECEC] px-5 py-3">
                <div>
                  <div className="text-sm font-semibold text-[#0A0A0A]">
                    {selectedConv.visitorName ||
                      selectedConv.visitorEmail ||
                      "Visitor"}
                  </div>
                  <div className="text-xs text-[#71717A]">
                    {selectedConv.visitorEmail || "No email"}
                    {selectedConv.pageUrl ? ` · ${selectedConv.pageUrl}` : ""}
                  </div>
                </div>
                {selectedConv.status !== "resolved" ? (
                  <button
                    onClick={() => void setStatus("resolved")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAFAFA]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Mark resolved
                  </button>
                ) : (
                  <button
                    onClick={() => void setStatus("open")}
                    className="rounded-lg border border-[#ECECEC] px-3 py-1.5 text-xs font-medium text-[#444444] hover:bg-[#FAFAFA]"
                  >
                    Reopen
                  </button>
                )}
              </div>

              {selectedConv.summary && (
                <div className="border-b border-[#ECECEC] bg-[#FAFAFA] px-5 py-2.5 text-xs text-[#444444]">
                  <span className="inline-flex items-center gap-1 font-medium text-[#0A0A0A]">
                    <AlertCircle className="h-3.5 w-3.5 text-[#2563EB]" />
                    Summary:
                  </span>{" "}
                  {selectedConv.summary}
                </div>
              )}

              <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-start" : "items-end"
                    }`}
                  >
                    <span className="mb-1 text-[10.5px] font-medium text-[#9CA3AF]">
                      {m.role === "user"
                        ? "Visitor"
                        : m.role === "human"
                          ? "You"
                          : "AI"}
                    </span>
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                        m.role === "user"
                          ? "rounded-bl-sm bg-[#F4F4F5] text-[#0A0A0A]"
                          : m.role === "human"
                            ? "rounded-br-sm bg-[#0A0A0A] text-white"
                            : "rounded-br-sm bg-[#2563EB] text-white"
                      }`}
                    >
                      {m.role === "user" ? (
                        m.content
                      ) : (
                        <MarkdownText content={m.content} inverted />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={sendHumanReply}
                className="flex items-center gap-2 border-t border-[#ECECEC] p-3"
              >
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply..."
                  className="flex-1 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </form>
            </div>
          ) : (
            <div className="flex items-center justify-center text-xs text-[#9CA3AF]">
              Select a conversation.
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#ECECEC] bg-white">
          {leads.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#9CA3AF]">
              No leads captured yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ECECEC] bg-[#FAFAFA] text-[11px] font-medium text-[#71717A]">
                <tr>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Name / Company</th>
                  <th className="px-4 py-2.5">Intent</th>
                  <th className="px-4 py-2.5">Notes</th>
                  <th className="px-4 py-2.5">Captured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECEC]">
                {leads.map((l) => (
                  <tr key={l.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3 font-medium text-[#0A0A0A]">
                      {l.email}
                    </td>
                    <td className="px-4 py-3 text-[#444444]">
                      {[l.name, l.company].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-medium text-[#2563EB]">
                        {l.intent || "inquiry"}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-[#71717A]">
                      {l.notes || "—"}
                    </td>
                    <td className="px-4 py-3 text-[#9CA3AF]">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
