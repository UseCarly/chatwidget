"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  Code2,
  Cpu,
  ExternalLink,
  FlaskConical,
  GitBranch,
  Inbox,
  MessageSquare,
  Palette,
  Plus,
  Trash2,
  Users,
  Webhook,
} from "lucide-react";
import { LiveWidgetPreview } from "@/components/LiveWidgetPreview";
import { EvalsTab } from "@/components/studio/EvalsTab";
import { InboxLeadsTab } from "@/components/studio/InboxLeadsTab";
import { KnowledgeTab } from "@/components/studio/KnowledgeTab";
import { ModelEmbedTab } from "@/components/studio/ModelEmbedTab";
import { ProceduresActionsTab } from "@/components/studio/ProceduresActionsTab";
import type { ProviderMeta } from "@/lib/ai/providers";
import type {
  Conversation,
  CustomAction,
  DashboardMetrics,
  EmailCollectionMode,
  EvalCase,
  KnowledgeDoc,
  Lead,
  Procedure,
  WidgetAppearance,
  WidgetHeaderStyle,
  WidgetRadius,
  WidgetSettings,
  XRayTrace,
} from "@/lib/types";

type NavTab =
  | "playground"
  | "appearance"
  | "knowledge"
  | "procedures"
  | "actions"
  | "evals"
  | "inbox"
  | "model"
  | "embed";

const COLOR_SWATCHES = [
  { name: "Carly Blue", color: "#2563EB", end: "#1D4ED8" },
  { name: "Carbon", color: "#0A0A0A", end: "#27272A" },
  { name: "Slate", color: "#111827", end: "#374151" },
  { name: "Ocean", color: "#0284C7", end: "#0369A1" },
  { name: "Emerald", color: "#059669", end: "#047857" },
];

const FONT_PRESETS = [
  { label: "Inter (Clean Sans)", value: "Inter, -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: "Space Grotesk", value: "'Space Grotesk', Inter, sans-serif" },
  { label: "System UI", value: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  { label: "Editorial Serif", value: "Georgia, 'Times New Roman', serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, Menlo, monospace" },
];

type SettingsWithMask = WidgetSettings & {
  ai: WidgetSettings["ai"] & { hasApiKey?: boolean; maskedApiKey?: string };
};

export function StudioApp() {
  const [activeTab, setActiveTab] = useState<NavTab>("playground");
  const [settings, setSettings] = useState<SettingsWithMask | null>(null);
  const [providers, setProviders] = useState<ProviderMeta[]>([]);
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [actions, setActions] = useState<CustomAction[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [evalCases, setEvalCases] = useState<EvalCase[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [xray, setXray] = useState<XRayTrace | null>(null);
  const [draftAppearance, setDraftAppearance] = useState<WidgetAppearance | null>(null);
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [appearanceSaved, setAppearanceSaved] = useState(false);

  const loadAll = useCallback(async () => {
    const [sRes, kRes, pRes, aRes, cRes, lRes, eRes, mRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/knowledge"),
      fetch("/api/procedures"),
      fetch("/api/actions"),
      fetch("/api/conversations"),
      fetch("/api/leads"),
      fetch("/api/evals"),
      fetch("/api/metrics"),
    ]);

    if (sRes.ok) {
      const sData = await sRes.json();
      setSettings(sData.settings);
      setProviders(sData.providers ?? []);
      setDraftAppearance((prev) => prev ?? sData.settings.appearance);
    }
    if (kRes.ok) setDocs((await kRes.json()).docs ?? []);
    if (pRes.ok) setProcedures((await pRes.json()).procedures ?? []);
    if (aRes.ok) setActions((await aRes.json()).actions ?? []);
    if (cRes.ok) setConversations((await cRes.json()).conversations ?? []);
    if (lRes.ok) setLeads((await lRes.json()).leads ?? []);
    if (eRes.ok) setEvalCases((await eRes.json()).cases ?? []);
    if (mRes.ok) setMetrics((await mRes.json()).metrics ?? null);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const saveSettings = async (
    patch: Partial<WidgetSettings> & { clearApiKey?: boolean }
  ) => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setSettings(data.settings);
      setDraftAppearance(data.settings.appearance);
    }
  };

  const saveAppearance = async () => {
    if (!draftAppearance) return;
    setSavingAppearance(true);
    try {
      await saveSettings({ appearance: draftAppearance });
      setAppearanceSaved(true);
      setTimeout(() => setAppearanceSaved(false), 2000);
    } finally {
      setSavingAppearance(false);
    }
  };

  const applyWidgetPreset = (preset: "simple" | "leadgen" | "messenger") => {
    if (!draftAppearance) return;
    if (preset === "simple") {
      setDraftAppearance({
        ...draftAppearance,
        showHomeTab: false,
        showHelpTab: false,
        emailCollectionMode: "off",
        headerStyle: "light",
        launcherStyle: "circle",
      });
    } else if (preset === "leadgen") {
      setDraftAppearance({
        ...draftAppearance,
        showHomeTab: false,
        showHelpTab: false,
        emailCollectionMode: "after_first_message",
        collectName: true,
        allowSkipEmail: true,
        headerStyle: "solid",
        launcherStyle: "pill",
        launcherLabel: "Chat with us",
      });
    } else {
      setDraftAppearance({
        ...draftAppearance,
        showHomeTab: true,
        showHelpTab: true,
        emailCollectionMode: "manual",
        headerStyle: "light",
        launcherStyle: "circle",
      });
    }
  };

  if (!settings || !draftAppearance) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-[#9CA3AF]">
        Loading…
      </div>
    );
  }

  const escalatedCount = conversations.filter((c) => c.status === "escalated").length;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }> = [
    { id: "playground", label: "Playground", icon: Activity },
    { id: "appearance", label: "Customize", icon: Palette },
    { id: "knowledge", label: "Sources", icon: BookOpen, badge: docs.length },
    { id: "procedures", label: "Instructions", icon: GitBranch },
    { id: "actions", label: "Actions", icon: Webhook },
    { id: "evals", label: "Evals", icon: FlaskConical },
    {
      id: "inbox",
      label: "Inbox & Leads",
      icon: Inbox,
      badge: escalatedCount > 0 ? escalatedCount : undefined,
    },
    { id: "model", label: "Model (BYOK)", icon: Cpu },
    { id: "embed", label: "Deploy", icon: Code2 },
  ];

  const liveAppearance =
    activeTab === "appearance" ? draftAppearance : settings.appearance;

  const currentPreset =
    !draftAppearance.showHomeTab &&
    !draftAppearance.showHelpTab &&
    draftAppearance.emailCollectionMode === "off"
      ? "simple"
      : !draftAppearance.showHomeTab &&
          !draftAppearance.showHelpTab &&
          draftAppearance.emailCollectionMode !== "off"
        ? "leadgen"
        : "messenger";

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] lg:flex-row">
      {/* Quiet Chatbase/Carly Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-[#ECECEC] bg-white lg:w-60 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="font-display text-[15px] font-semibold tracking-tight text-[#0A0A0A]">
              ChatWidget
            </span>
          </div>
          <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]">
            OSS
          </span>
        </div>

        <nav className="flex gap-0.5 overflow-x-auto px-2.5 pb-3 lg:flex-1 lg:flex-col lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] transition ${
                  active
                    ? "bg-[#F4F4F5] font-medium text-[#0A0A0A]"
                    : "text-[#444444] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#2563EB]" : "text-[#9CA3AF]"}`}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                      item.id === "inbox"
                        ? "bg-[#EFF6FF] text-[#2563EB]"
                        : "bg-[#F4F4F5] text-[#71717A]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-[#ECECEC] p-3.5 lg:block space-y-2.5">
          <div className="px-1 text-[11px] text-[#71717A]">
            <div className="font-medium text-[#0A0A0A]">
              {settings.ai.provider === "demo" ? "Local Demo" : settings.ai.provider}
            </div>
            <div className="truncate text-[#9CA3AF]">
              {settings.ai.model || "demo-hybrid-rag"}
            </div>
          </div>
          <Link
            href="/demo"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] transition hover:bg-[#FAFAFA]"
          >
            Live /demo page
            <ExternalLink className="h-3 w-3 text-[#9CA3AF]" />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        <div className="mx-auto max-w-5xl">
          {/* PLAYGROUND */}
          {activeTab === "playground" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-semibold tracking-tight">
                    Playground
                  </h1>
                  <p className="text-xs text-[#71717A]">
                    Test your widget and inspect live retrieval and tool calls.
                  </p>
                </div>
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  Open live embed
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              {metrics && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Conversations", value: metrics.totalConversations },
                    { label: "AI Resolution", value: `${metrics.resolutionRate}%` },
                    { label: "Leads", value: metrics.leadsCount },
                    { label: "Sources", value: `${metrics.knowledgeDocsCount}` },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl border border-[#ECECEC] bg-white px-4 py-3.5"
                    >
                      <div className="text-[11px] font-medium text-[#71717A]">
                        {m.label}
                      </div>
                      <div className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid items-start gap-6 xl:grid-cols-[400px_1fr]">
                <div className="flex justify-center">
                  <LiveWidgetPreview
                    appearance={liveAppearance}
                    docs={docs}
                    onXRay={setXray}
                    onConversationUpdated={loadAll}
                  />
                </div>

                {/* Calm X-Ray Inspector */}
                <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#ECECEC] pb-3">
                    <span className="text-sm font-semibold">Inspector</span>
                    {xray && (
                      <div className="flex items-center gap-2 text-[11px] text-[#71717A]">
                        <span className="rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-[#0A0A0A]">
                          {xray.provider}/{xray.model}
                        </span>
                        <span>{xray.retrievalMode.toUpperCase()}</span>
                        <span>{xray.latencyMs}ms</span>
                      </div>
                    )}
                  </div>

                  {!xray ? (
                    <div className="py-12 text-center text-xs text-[#9CA3AF]">
                      Send a message to inspect retrieved sources and tool calls.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {xray.toolCalls.length > 0 && (
                        <div>
                          <div className="mb-1.5 text-[11px] font-medium text-[#71717A]">
                            Tools ({xray.toolCalls.length})
                          </div>
                          <div className="space-y-2">
                            {xray.toolCalls.map((tc) => (
                              <div
                                key={tc.id}
                                className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] p-3 text-xs"
                              >
                                <div className="flex items-center justify-between font-medium text-[#0A0A0A]">
                                  <code>{tc.name}()</code>
                                  <span className="text-[#9CA3AF]">{tc.durationMs}ms</span>
                                </div>
                                <pre className="mt-1.5 overflow-x-auto text-[11px] text-[#444444]">
                                  {JSON.stringify(tc.args, null, 2)}
                                </pre>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="mb-1.5 text-[11px] font-medium text-[#71717A]">
                          Retrieved sources ({xray.retrievedChunks.length})
                        </div>
                        <div className="space-y-2">
                          {xray.retrievedChunks.map((c) => (
                            <div
                              key={c.chunkId}
                              className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] p-3"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#0A0A0A]">
                                <span className="truncate">{c.docTitle}</span>
                                <span className="font-mono text-[10.5px] text-[#2563EB]">
                                  {c.score}
                                </span>
                              </div>
                              <p className="mt-1 text-[11.5px] leading-relaxed text-[#71717A]">
                                {c.excerpt}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMIZE (APPEARANCE + MODES + AUTO EMAIL COLLECTION) */}
          {activeTab === "appearance" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl font-semibold tracking-tight">
                    Customize Widget
                  </h1>
                  <p className="text-xs text-[#71717A]">
                    Choose a simple chatbot, lead-gen gate, or full multi-tab messenger.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {appearanceSaved && (
                    <span className="text-xs font-medium text-emerald-700">✓ Saved</span>
                  )}
                  <button
                    onClick={() => void saveAppearance()}
                    disabled={savingAppearance}
                    className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    {savingAppearance ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </div>

              {/* 1-Click Widget Mode Presets */}
              <div className="grid gap-3 md:grid-cols-3">
                {[
                  {
                    id: "simple" as const,
                    icon: MessageSquare,
                    title: "Simple Chatbot",
                    desc: "Pure chat window. No Home or Help tabs.",
                  },
                  {
                    id: "leadgen" as const,
                    icon: Users,
                    title: "Chatbot + Auto Email",
                    desc: "Clean chat with automatic email collection.",
                  },
                  {
                    id: "messenger" as const,
                    icon: Palette,
                    title: "Full Fin Messenger",
                    desc: "Home tab, Chat, Help Center & proactive triggers.",
                  },
                ].map((preset) => {
                  const Icon = preset.icon;
                  const active = currentPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => applyWidgetPreset(preset.id)}
                      className={`rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-[#2563EB] bg-[#EFF6FF]/60"
                          : "border-[#ECECEC] bg-white hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#0A0A0A]">
                        <Icon
                          className={`h-4 w-4 ${active ? "text-[#2563EB]" : "text-[#9CA3AF]"}`}
                        />
                        {preset.title}
                      </div>
                      <p className="mt-1 text-xs text-[#71717A]">{preset.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
                <div className="space-y-5">
                  {/* Style & Branding */}
                  <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-4">
                    <div className="text-sm font-semibold">Brand &amp; Style</div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Display name
                        </label>
                        <input
                          value={draftAppearance.brandName}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              brandName: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Status text
                        </label>
                        <input
                          value={draftAppearance.statusText}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              statusText: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-xs font-medium text-[#444444]">
                          Initial chat message
                        </label>
                        <input
                          value={draftAppearance.initialMessage}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              initialMessage: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Logo image URL (optional)
                        </label>
                        <input
                          value={draftAppearance.avatarUrl}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              avatarUrl: e.target.value,
                            })
                          }
                          placeholder="https://yoursite.com/logo.svg"
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Booking URL
                        </label>
                        <input
                          value={draftAppearance.bookingUrl}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              bookingUrl: e.target.value,
                            })
                          }
                          placeholder="https://cal.com/..."
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Input placeholder
                        </label>
                        <input
                          value={draftAppearance.inputPlaceholder}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              inputPlaceholder: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Font family
                        </label>
                        <select
                          value={draftAppearance.theme?.fontFamily || FONT_PRESETS[0].value}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              theme: {
                                ...draftAppearance.theme,
                                fontFamily: e.target.value,
                              },
                            })
                          }
                          className="mt-1 h-[34px] w-full rounded-lg border border-[#ECECEC] bg-white px-2.5 text-xs"
                        >
                          {FONT_PRESETS.map((f) => (
                            <option key={f.label} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Color Swatches */}
                    <div>
                      <label className="text-xs font-medium text-[#444444]">
                        Accent color
                      </label>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {COLOR_SWATCHES.map((s) => (
                          <button
                            key={s.name}
                            onClick={() =>
                              setDraftAppearance({
                                ...draftAppearance,
                                accentColor: s.color,
                                accentEndColor: s.end,
                                theme: {
                                  ...draftAppearance.theme,
                                  userBubbleBg: s.color,
                                  launcherBg: s.color,
                                },
                              })
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                              draftAppearance.accentColor === s.color
                                ? "border-[#0A0A0A] text-[#0A0A0A]"
                                : "border-[#ECECEC] text-[#444444] hover:border-zinc-300"
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: s.color }}
                            />
                            {s.name}
                          </button>
                        ))}
                        <input
                          type="color"
                          value={draftAppearance.accentColor}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              accentColor: e.target.value,
                              accentEndColor: e.target.value,
                              theme: {
                                ...draftAppearance.theme,
                                userBubbleBg: e.target.value,
                                launcherBg: e.target.value,
                              },
                            })
                          }
                          title="Custom color"
                          className="h-7 w-7 cursor-pointer rounded-full border border-[#ECECEC]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <label className="text-[11px] text-[#71717A]">Header</label>
                        <select
                          value={draftAppearance.headerStyle}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              headerStyle: e.target.value as WidgetHeaderStyle,
                            })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#ECECEC] bg-white px-2 text-xs"
                        >
                          <option value="light">Light (minimal)</option>
                          <option value="solid">Solid color</option>
                          <option value="gradient">Gradient</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-[#71717A]">Theme</label>
                        <select
                          value={draftAppearance.themeMode}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              themeMode: e.target.value as WidgetAppearance["themeMode"],
                            })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#ECECEC] bg-white px-2 text-xs"
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                          <option value="auto">Auto</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-[#71717A]">Corners</label>
                        <select
                          value={draftAppearance.borderRadius}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              borderRadius: e.target.value as WidgetRadius,
                            })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#ECECEC] bg-white px-2 text-xs"
                        >
                          <option value="sharp">Sharp</option>
                          <option value="soft">Soft</option>
                          <option value="rounded">Rounded</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-[#71717A]">Position</label>
                        <select
                          value={draftAppearance.position}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              position: e.target.value as WidgetAppearance["position"],
                            })
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#ECECEC] bg-white px-2 text-xs"
                        >
                          <option value="bottom-right">Bottom right</option>
                          <option value="bottom-left">Bottom left</option>
                        </select>
                      </div>
                    </div>

                    {/* Full Surface & Bubble Colors + Dimensions + Custom CSS */}
                    <div className="space-y-3 border-t border-[#ECECEC] pt-4">
                      <div className="text-xs font-semibold text-[#0A0A0A]">
                        Full Visual Tokens
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                        {[
                          { key: "bgColor" as const, label: "Background" },
                          { key: "borderColor" as const, label: "Border" },
                          { key: "textColor" as const, label: "Text" },
                          { key: "userBubbleBg" as const, label: "User bubble" },
                          { key: "botBubbleBg" as const, label: "Bot bubble" },
                          { key: "launcherBg" as const, label: "Launcher" },
                        ].map((tok) => (
                          <label key={tok.key} className="block">
                            <span className="text-[10.5px] text-[#71717A]">{tok.label}</span>
                            <input
                              type="color"
                              value={draftAppearance.theme?.[tok.key] || "#FFFFFF"}
                              onChange={(e) =>
                                setDraftAppearance({
                                  ...draftAppearance,
                                  theme: {
                                    ...draftAppearance.theme,
                                    [tok.key]: e.target.value,
                                  },
                                })
                              }
                              className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-[#ECECEC]"
                            />
                          </label>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <label className="block">
                          <span className="text-[10.5px] text-[#71717A]">
                            Width ({draftAppearance.theme?.panelWidth ?? 392}px)
                          </span>
                          <input
                            type="range"
                            min={330}
                            max={460}
                            value={draftAppearance.theme?.panelWidth ?? 392}
                            onChange={(e) =>
                              setDraftAppearance({
                                ...draftAppearance,
                                theme: {
                                  ...draftAppearance.theme,
                                  panelWidth: Number(e.target.value),
                                },
                              })
                            }
                            className="mt-1 w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10.5px] text-[#71717A]">
                            Height ({draftAppearance.theme?.panelHeight ?? 600}px)
                          </span>
                          <input
                            type="range"
                            min={480}
                            max={700}
                            value={draftAppearance.theme?.panelHeight ?? 600}
                            onChange={(e) =>
                              setDraftAppearance({
                                ...draftAppearance,
                                theme: {
                                  ...draftAppearance.theme,
                                  panelHeight: Number(e.target.value),
                                },
                              })
                            }
                            className="mt-1 w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10.5px] text-[#71717A]">
                            Radius ({draftAppearance.theme?.panelRadius ?? 16}px)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={28}
                            value={draftAppearance.theme?.panelRadius ?? 16}
                            onChange={(e) =>
                              setDraftAppearance({
                                ...draftAppearance,
                                theme: {
                                  ...draftAppearance.theme,
                                  panelRadius: Number(e.target.value),
                                },
                              })
                            }
                            className="mt-1 w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10.5px] text-[#71717A]">Shadow</span>
                          <select
                            value={draftAppearance.theme?.shadowStyle ?? "subtle"}
                            onChange={(e) =>
                              setDraftAppearance({
                                ...draftAppearance,
                                theme: {
                                  ...draftAppearance.theme,
                                  shadowStyle: e.target.value as
                                    | "none"
                                    | "subtle"
                                    | "elevated",
                                },
                              })
                            }
                            className="mt-1 h-8 w-full rounded-lg border border-[#ECECEC] bg-white px-2 text-xs"
                          >
                            <option value="none">None (flat)</option>
                            <option value="subtle">Subtle</option>
                            <option value="elevated">Elevated</option>
                          </select>
                        </label>
                      </div>

                      <div>
                        <label className="text-[11px] font-medium text-[#444444]">
                          Custom CSS (injected into Shadow DOM for 100% override)
                        </label>
                        <textarea
                          value={draftAppearance.customCss || ""}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              customCss: e.target.value,
                            })
                          }
                          rows={2}
                          placeholder=".cw-panel { border: 2px solid #0A0A0A; } .cw-bubble { font-size: 15px; }"
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] p-2.5 font-mono text-[11px] outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                    </div>

                    {/* Feature Toggles */}
                    <div className="grid grid-cols-2 gap-2.5 border-t border-[#ECECEC] pt-4 text-xs text-[#444444] sm:grid-cols-3">
                      {[
                        { key: "showHomeTab" as const, label: "Home tab" },
                        { key: "showHelpTab" as const, label: "Help Center tab" },
                        { key: "showCitations" as const, label: "Source citations" },
                        { key: "showFeedback" as const, label: "Helpful buttons" },
                        { key: "showBranding" as const, label: "Powered-by footer" },
                      ].map((t) => (
                        <label key={t.key} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={draftAppearance[t.key]}
                            onChange={(e) =>
                              setDraftAppearance({
                                ...draftAppearance,
                                [t.key]: e.target.checked,
                              })
                            }
                          />
                          {t.label}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Automatic Email / Lead Collection */}
                  <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-3.5">
                    <div className="text-sm font-semibold">
                      Automatic Email Collection
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          When to ask for email
                        </label>
                        <select
                          value={draftAppearance.emailCollectionMode}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              emailCollectionMode: e.target.value as EmailCollectionMode,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-white px-3 py-2 text-xs"
                        >
                          <option value="off">Off</option>
                          <option value="manual">Manual icon / AI-triggered only</option>
                          <option value="before_chat">Automatically before chat</option>
                          <option value="after_first_message">
                            Automatically after 1st message
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[#444444]">
                          Form prompt
                        </label>
                        <input
                          value={draftAppearance.emailCollectionTitle}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              emailCollectionTitle: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-5 text-xs text-[#444444]">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draftAppearance.collectName}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              collectName: e.target.checked,
                            })
                          }
                        />
                        Collect name
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draftAppearance.collectCompany}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              collectCompany: e.target.checked,
                            })
                          }
                        />
                        Collect company
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draftAppearance.allowSkipEmail}
                          onChange={(e) =>
                            setDraftAppearance({
                              ...draftAppearance,
                              allowSkipEmail: e.target.checked,
                            })
                          }
                        />
                        Allow skip
                      </label>
                    </div>
                  </div>

                  {/* Starter Prompts & Proactive Rules */}
                  <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">Starter prompts</span>
                        <button
                          onClick={() =>
                            setDraftAppearance({
                              ...draftAppearance,
                              starterPrompts: [
                                ...draftAppearance.starterPrompts,
                                {
                                  id: `sp_${Date.now()}`,
                                  label: "New question",
                                  prompt: "Tell me more...",
                                },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </div>
                      {draftAppearance.starterPrompts.map((sp, idx) => (
                        <div key={sp.id} className="flex gap-2">
                          <input
                            value={sp.label}
                            onChange={(e) => {
                              const next = [...draftAppearance.starterPrompts];
                              next[idx] = { ...sp, label: e.target.value };
                              setDraftAppearance({
                                ...draftAppearance,
                                starterPrompts: next,
                              });
                            }}
                            placeholder="Label"
                            className="w-36 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={sp.prompt}
                            onChange={(e) => {
                              const next = [...draftAppearance.starterPrompts];
                              next[idx] = { ...sp, prompt: e.target.value };
                              setDraftAppearance({
                                ...draftAppearance,
                                starterPrompts: next,
                              });
                            }}
                            placeholder="Prompt"
                            className="flex-1 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-2.5 py-1.5 text-xs"
                          />
                          <button
                            onClick={() =>
                              setDraftAppearance({
                                ...draftAppearance,
                                starterPrompts: draftAppearance.starterPrompts.filter(
                                  (x) => x.id !== sp.id
                                ),
                              })
                            }
                            className="p-1.5 text-[#9CA3AF] hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 border-t border-[#ECECEC] pt-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">
                          Proactive page triggers
                        </span>
                        <button
                          onClick={() =>
                            setDraftAppearance({
                              ...draftAppearance,
                              proactiveRules: [
                                ...(draftAppearance.proactiveRules ?? []),
                                {
                                  id: `rule_${Date.now()}`,
                                  urlPattern: "/pricing*",
                                  message: "Questions about plans? Ask me.",
                                  delaySeconds: 5,
                                  enabled: true,
                                },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </div>
                      {(draftAppearance.proactiveRules ?? []).map((rule, idx) => (
                        <div key={rule.id} className="flex items-center gap-2">
                          <input
                            value={rule.urlPattern}
                            onChange={(e) => {
                              const next = [...(draftAppearance.proactiveRules ?? [])];
                              next[idx] = { ...rule, urlPattern: e.target.value };
                              setDraftAppearance({
                                ...draftAppearance,
                                proactiveRules: next,
                              });
                            }}
                            className="w-24 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs"
                          />
                          <input
                            value={rule.message}
                            onChange={(e) => {
                              const next = [...(draftAppearance.proactiveRules ?? [])];
                              next[idx] = { ...rule, message: e.target.value };
                              setDraftAppearance({
                                ...draftAppearance,
                                proactiveRules: next,
                              });
                            }}
                            className="flex-1 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={rule.delaySeconds}
                            onChange={(e) => {
                              const next = [...(draftAppearance.proactiveRules ?? [])];
                              next[idx] = {
                                ...rule,
                                delaySeconds: Number(e.target.value),
                              };
                              setDraftAppearance({
                                ...draftAppearance,
                                proactiveRules: next,
                              });
                            }}
                            className="w-14 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-2 py-1.5 text-xs"
                          />
                          <span className="text-[11px] text-[#9CA3AF]">s</span>
                          <button
                            onClick={() =>
                              setDraftAppearance({
                                ...draftAppearance,
                                proactiveRules: (
                                  draftAppearance.proactiveRules ?? []
                                ).filter((r) => r.id !== rule.id),
                              })
                            }
                            className="p-1.5 text-[#9CA3AF] hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sticky Live Preview */}
                <div className="flex justify-center xl:sticky xl:top-6">
                  <LiveWidgetPreview appearance={draftAppearance} docs={docs} />
                </div>
              </div>
            </div>
          )}

          {activeTab === "knowledge" && (
            <KnowledgeTab docs={docs} onChanged={loadAll} />
          )}

          {(activeTab === "procedures" || activeTab === "actions") && (
            <ProceduresActionsTab
              mode={activeTab}
              settings={settings}
              procedures={procedures}
              actions={actions}
              onSaveSettings={saveSettings}
              onReload={loadAll}
            />
          )}

          {activeTab === "evals" && (
            <EvalsTab cases={evalCases} onReload={loadAll} />
          )}

          {activeTab === "inbox" && (
            <InboxLeadsTab
              conversations={conversations}
              leads={leads}
              onRefresh={loadAll}
            />
          )}

          {(activeTab === "model" || activeTab === "embed") && (
            <ModelEmbedTab
              mode={activeTab}
              settings={settings}
              providers={providers}
              onSaveSettings={saveSettings}
            />
          )}
        </div>
      </main>
    </div>
  );
}
