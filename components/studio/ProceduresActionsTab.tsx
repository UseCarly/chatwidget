"use client";

import React, { useState } from "react";
import {
  Bell,
  GitBranch,
  Plus,
  ShieldCheck,
  Trash2,
  Webhook,
} from "lucide-react";
import type { CustomAction, Procedure, WidgetSettings } from "@/lib/types";

interface Props {
  mode: "procedures" | "actions";
  settings: WidgetSettings;
  procedures: Procedure[];
  actions: CustomAction[];
  onSaveSettings: (patch: Partial<WidgetSettings>) => Promise<void>;
  onReload: () => Promise<void>;
}

const PROCEDURE_TEMPLATES = [
  {
    name: "Bug Report Triage",
    trigger: "Visitor reports a bug, crash, or broken feature",
    instructions:
      "Ask for the page URL, steps to reproduce, and their email. Then call escalate_to_human with a concise bug summary.",
  },
  {
    name: "VIP Enterprise Lead",
    trigger: "Visitor mentions a team size > 20, SOC2, SSO, or annual contract",
    instructions:
      "Confirm custom deployments are supported, ask for work email and company, call capture_lead with intent 'enterprise', and call book_meeting.",
  },
];

export function ProceduresActionsTab({
  mode,
  settings,
  procedures,
  actions,
  onSaveSettings,
  onReload,
}: Props) {
  const [pName, setPName] = useState("");
  const [pTrigger, setPTrigger] = useState("");
  const [pInstructions, setPInstructions] = useState("");

  const [aName, setAName] = useState("");
  const [aDesc, setADesc] = useState("");
  const [aMethod, setAMethod] = useState<"GET" | "POST">("POST");
  const [aUrl, setAUrl] = useState("");
  const [aParamName, setAParamName] = useState("orderId");
  const [aParamDesc, setAParamDesc] = useState("Order or account ID");

  const [guidance, setGuidance] = useState(settings.ai.systemGuidance);
  const [fallback, setFallback] = useState(settings.ai.fallbackMessage);
  const [strict, setStrict] = useState(settings.ai.strictGrounding);
  const [slackUrl, setSlackUrl] = useState(settings.escalation.slackWebhookUrl);
  const [webhookUrl, setWebhookUrl] = useState(settings.escalation.webhookUrl);
  const [escEmail, setEscEmail] = useState(settings.escalation.escalationEmail);
  const [carlyKey, setCarlyKey] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  const flash = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(""), 2200);
  };

  const addProcedure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pTrigger.trim() || !pInstructions.trim()) return;
    await fetch("/api/procedures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: pName,
        trigger: pTrigger,
        instructions: pInstructions,
      }),
    });
    setPName("");
    setPTrigger("");
    setPInstructions("");
    await onReload();
    flash("Procedure added");
  };

  const toggleProcedure = async (p: Procedure) => {
    await fetch("/api/procedures", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, enabled: !p.enabled }),
    });
    await onReload();
  };

  const deleteProcedure = async (id: string) => {
    await fetch(`/api/procedures?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await onReload();
  };

  const addCustomAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aName.trim() || !aDesc.trim() || !aUrl.trim()) return;
    await fetch("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: aName,
        description: aDesc,
        method: aMethod,
        url: aUrl,
        params: aParamName.trim()
          ? [
              {
                name: aParamName.trim(),
                type: "string",
                description: aParamDesc.trim() || "Parameter value",
                required: true,
              },
            ]
          : [],
      }),
    });
    setAName("");
    setADesc("");
    setAUrl("");
    await onReload();
    flash("Webhook added");
  };

  const deleteAction = async (id: string) => {
    await fetch(`/api/actions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await onReload();
  };

  if (mode === "procedures") {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold tracking-tight">
              Instructions &amp; Procedures
            </h1>
            <p className="text-xs text-[#71717A]">
              Tone rules and plain-English workflows for sales, refunds, and escalations.
            </p>
          </div>
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700">✓ {savedNotice}</span>
          )}
        </div>

        <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
            System Prompt
          </div>
          <textarea
            value={guidance}
            onChange={(e) => setGuidance(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] p-3 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <div>
            <label className="text-xs font-medium text-[#444444]">
              Fallback message
            </label>
            <input
              value={fallback}
              onChange={(e) => setFallback(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-[#444444]">
              <input
                type="checkbox"
                checked={strict}
                onChange={(e) => setStrict(e.target.checked)}
              />
              Strict grounding (only answer from sources &amp; tools)
            </label>
            <button
              onClick={async () => {
                await onSaveSettings({
                  ai: {
                    ...settings.ai,
                    systemGuidance: guidance,
                    fallbackMessage: fallback,
                    strictGrounding: strict,
                  },
                });
                flash("Saved");
              }}
              className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222]"
            >
              Save
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {procedures.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-[#ECECEC] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span className="text-sm font-medium">{p.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        p.enabled
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-[#F4F4F5] text-[#9CA3AF]"
                      }`}
                    >
                      {p.enabled ? "Active" : "Paused"}
                    </span>
                  </div>
                  <div className="text-xs text-[#444444]">
                    <span className="font-medium text-[#0A0A0A]">When:</span> {p.trigger}
                  </div>
                  <div className="text-xs text-[#71717A]">
                    <span className="font-medium text-[#0A0A0A]">Do:</span> {p.instructions}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void toggleProcedure(p)}
                    className="rounded-lg border border-[#ECECEC] px-2.5 py-1 text-xs font-medium text-[#444444] hover:bg-[#FAFAFA]"
                  >
                    {p.enabled ? "Pause" : "Enable"}
                  </button>
                  <button
                    onClick={() => void deleteProcedure(p.id)}
                    className="rounded-lg border border-[#ECECEC] p-1.5 text-[#9CA3AF] hover:border-rose-200 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={addProcedure}
          className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Plus className="h-4 w-4 text-[#2563EB]" />
              New Procedure
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROCEDURE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => {
                    setPName(tpl.name);
                    setPTrigger(tpl.trigger);
                    setPInstructions(tpl.instructions);
                  }}
                  className="rounded-full border border-[#ECECEC] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#444444] hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  + {tpl.name}
                </button>
              ))}
            </div>
          </div>
          <input
            value={pName}
            onChange={(e) => setPName(e.target.value)}
            placeholder="Name"
            className="w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <input
            value={pTrigger}
            onChange={(e) => setPTrigger(e.target.value)}
            placeholder="When should this trigger?"
            className="w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <textarea
            value={pInstructions}
            onChange={(e) => setPInstructions(e.target.value)}
            rows={2}
            placeholder="Steps for the AI to follow..."
            className="w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <button
            type="submit"
            disabled={!pName.trim() || !pTrigger.trim() || !pInstructions.trim()}
            className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222] disabled:opacity-40"
          >
            Add procedure
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight">
            Actions &amp; Alerts
          </h1>
          <p className="text-xs text-[#71717A]">
            Built-in tools, custom REST webhooks, and escalation destinations.
          </p>
        </div>
        {savedNotice && (
          <span className="text-xs font-medium text-emerald-700">✓ {savedNotice}</span>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          {
            key: "enableLeadCapture" as const,
            title: "Lead capture",
            desc: "Save visitor contact info into Leads.",
          },
          {
            key: "enableHumanHandoff" as const,
            title: "Human handoff",
            desc: "Escalate threads to Inbox & alerts.",
          },
          {
            key: "enableMeetingBooking" as const,
            title: "Meeting booking",
            desc: "Show scheduling card inside chat.",
          },
        ].map((item) => {
          const active = settings.ai[item.key];
          return (
            <div
              key={item.key}
              className="flex flex-col justify-between rounded-xl border border-[#ECECEC] bg-white p-4"
            >
              <div>
                <div className="text-sm font-medium">{item.title}</div>
                <p className="mt-1 text-xs text-[#71717A]">{item.desc}</p>
              </div>
              <button
                onClick={async () => {
                  await onSaveSettings({
                    ai: { ...settings.ai, [item.key]: !active },
                  });
                  flash(`${item.title} updated`);
                }}
                className={`mt-4 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#EFF6FF] text-[#2563EB] hover:bg-blue-100"
                    : "bg-[#F4F4F5] text-[#71717A] hover:bg-zinc-200"
                }`}
              >
                {active ? "Enabled" : "Disabled"}
              </button>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Webhook className="h-4 w-4 text-[#2563EB]" />
          Custom Webhook Tools
        </div>
        {actions.length > 0 && (
          <div className="space-y-2">
            {actions.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <code className="text-xs font-semibold text-[#2563EB]">{a.name}</code>
                    <span className="rounded bg-[#ECECEC] px-1.5 py-0.5 text-[10px] font-medium">
                      {a.method}
                    </span>
                    <span className="text-xs text-[#71717A]">{a.url}</span>
                  </div>
                  <div className="text-xs text-[#444444]">{a.description}</div>
                </div>
                <button
                  onClick={() => void deleteAction(a.id)}
                  className="rounded-lg p-1.5 text-[#9CA3AF] hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={addCustomAction} className="grid gap-2.5 sm:grid-cols-2">
          <input
            value={aName}
            onChange={(e) => setAName(e.target.value)}
            placeholder="Tool name (e.g. check_order)"
            className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <div className="flex gap-2">
            <select
              value={aMethod}
              onChange={(e) => setAMethod(e.target.value as "GET" | "POST")}
              className="rounded-lg border border-[#ECECEC] bg-white px-2.5 text-xs"
            >
              <option value="POST">POST</option>
              <option value="GET">GET</option>
            </select>
            <input
              value={aUrl}
              onChange={(e) => setAUrl(e.target.value)}
              placeholder="https://api.yourapp.com/orders"
              className="flex-1 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <input
            value={aDesc}
            onChange={(e) => setADesc(e.target.value)}
            placeholder="What does this tool do?"
            className="sm:col-span-2 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <input
            value={aParamName}
            onChange={(e) => setAParamName(e.target.value)}
            placeholder="Param name"
            className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <input
            value={aParamDesc}
            onChange={(e) => setAParamDesc(e.target.value)}
            placeholder="Param description"
            className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!aName.trim() || !aDesc.trim() || !aUrl.trim()}
              className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222] disabled:opacity-40"
            >
              Add webhook
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Bell className="h-4 w-4 text-[#2563EB]" />
          Alert Destinations
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-[#444444]">Slack Webhook</label>
            <input
              value={slackUrl}
              onChange={(e) => setSlackUrl(e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
              className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#444444]">JSON Webhook</label>
            <input
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://your-app.com/api/events"
              className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#444444]">
              Escalation Email (CarlyEmail)
            </label>
            <input
              value={escEmail}
              onChange={(e) => setEscEmail(e.target.value)}
              placeholder="support@yourcompany.com"
              className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#444444]">
              CarlyEmail API Key
            </label>
            <input
              type="password"
              value={carlyKey}
              onChange={(e) => setCarlyKey(e.target.value)}
              placeholder="ce_live_..."
              className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
        </div>
        <button
          onClick={async () => {
            await onSaveSettings({
              escalation: {
                slackWebhookUrl: slackUrl,
                webhookUrl,
                escalationEmail: escEmail,
                carlyEmailApiKey: carlyKey,
              },
            });
            setCarlyKey("");
            flash("Saved");
          }}
          className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222]"
        >
          Save alerts
        </button>
      </div>
    </div>
  );
}
