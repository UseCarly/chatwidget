"use client";

import React, { useState } from "react";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Wand2,
} from "lucide-react";
import type { ProviderMeta } from "@/lib/ai/providers";
import type { AIProviderId, WidgetSettings } from "@/lib/types";

interface Props {
  mode: "model" | "embed";
  settings: WidgetSettings & {
    ai: WidgetSettings["ai"] & { hasApiKey?: boolean; maskedApiKey?: string };
  };
  providers: ProviderMeta[];
  onSaveSettings: (
    patch: Partial<WidgetSettings> & { clearApiKey?: boolean }
  ) => Promise<void>;
}

const AI_CODER_RECIPES = [
  {
    title: "Match my site's brand",
    prompt:
      "Update chatwidget.config.ts and widget/src/styles.ts to match my site's colors and fonts, then run `npm run build:widget`.",
  },
  {
    title: "Add a Stripe / Order tool",
    prompt:
      "Add a custom action `lookup_subscription` in lib/actions/executor.ts that checks plan status by customer email.",
  },
  {
    title: "Identify logged-in users",
    prompt:
      "Add <ChatWidgetEmbed apiBase=\"https://chat.mysite.com\" identify={{ name: user.name, email: user.email }} /> to our root layout.",
  },
  {
    title: "Deploy with Docker",
    prompt:
      "Configure .env with CHATWIDGET_ADMIN_TOKEN and our BYOK API key, and mount /app/data for SQLite persistence.",
  },
];

export function ModelEmbedTab({ mode, settings, providers, onSaveSettings }: Props) {
  const [provider, setProvider] = useState<AIProviderId>(settings.ai.provider);
  const [model, setModel] = useState(settings.ai.model);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(settings.ai.baseUrl);
  const [temperature, setTemperature] = useState(settings.ai.temperature);
  const [embeddingProvider, setEmbeddingProvider] = useState<
    NonNullable<WidgetSettings["ai"]["embeddingProvider"]>
  >(settings.ai.embeddingProvider ?? "auto");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedMeta = providers.find((p) => p.id === provider) ?? providers[0];

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  if (mode === "model") {
    const saveAi = async (clearKey = false) => {
      setSaving(true);
      setTestResult(null);
      try {
        await onSaveSettings({
          ai: {
            ...settings.ai,
            provider,
            model: model || selectedMeta?.defaultModel || "",
            apiKey,
            baseUrl,
            temperature,
            embeddingProvider,
          },
          clearApiKey: clearKey,
        });
        setApiKey("");
        setTestResult({ ok: true, text: "Saved." });
      } finally {
        setSaving(false);
      }
    };

    const runTest = async () => {
      setTesting(true);
      setTestResult(null);
      try {
        const res = await fetch("/api/settings/test-ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            model: model || selectedMeta?.defaultModel,
            apiKey: apiKey || undefined,
            baseUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Connection test failed");
        setTestResult({
          ok: true,
          text: `${data.provider}/${data.model} · ${data.latencyMs}ms · ${data.reply}`,
        });
      } catch (err) {
        setTestResult({
          ok: false,
          text: err instanceof Error ? err.message : "Test failed",
        });
      } finally {
        setTesting(false);
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight">
            Model (BYOK)
          </h1>
          <p className="text-xs text-[#71717A]">
            Bring your own OpenAI, Anthropic, OpenRouter, Gemini, or Ollama key.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => {
            const active = provider === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setProvider(p.id);
                  setModel(p.defaultModel);
                  setBaseUrl(p.defaultBaseUrl ?? "");
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-[#2563EB] bg-[#EFF6FF]/60"
                    : "border-[#ECECEC] bg-white hover:border-zinc-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#0A0A0A]">{p.label}</span>
                  {active && <span className="h-2 w-2 rounded-full bg-[#2563EB]" />}
                </div>
                <p className="mt-1 text-xs text-[#71717A]">{p.description}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-[#444444]">Model</label>
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                list="cw-model-presets"
                placeholder={selectedMeta?.defaultModel}
                className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <datalist id="cw-model-presets">
                {selectedMeta?.models.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            {provider !== "demo" && (
              <div>
                <label className="flex items-center justify-between text-xs font-medium text-[#444444]">
                  <span>API key</span>
                  {settings.ai.hasApiKey && (
                    <span className="text-[11px] font-medium text-emerald-600">
                      Saved ({settings.ai.maskedApiKey})
                    </span>
                  )}
                </label>
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#9CA3AF]" />
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      settings.ai.hasApiKey
                        ? "Keep saved key"
                        : "Paste API key or set in .env"
                    }
                    className="w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>
            )}

            {(provider === "ollama" || provider === "custom") && (
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-[#444444]">Base URL</label>
                <input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434/v1"
                  className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-[#444444]">
                Temperature ({temperature})
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="mt-2 w-full accent-[#2563EB]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#444444]">
                Embeddings
              </label>
              <select
                value={embeddingProvider}
                onChange={(e) =>
                  setEmbeddingProvider(
                    e.target.value as NonNullable<WidgetSettings["ai"]["embeddingProvider"]>
                  )
                }
                className="mt-1 w-full rounded-lg border border-[#ECECEC] bg-white px-3 py-2 text-xs"
              >
                <option value="auto">Auto (Hybrid when key present, else BM25)</option>
                <option value="local">Local BM25 only</option>
                <option value="openai">OpenAI (text-embedding-3-small)</option>
                <option value="gemini">Google Gemini (text-embedding-004)</option>
                <option value="ollama">Ollama (nomic-embed-text)</option>
              </select>
            </div>
          </div>

          {testResult && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                testResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {testResult.text}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void saveAi(false)}
              disabled={saving}
              className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222] disabled:opacity-40"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={() => void runTest()}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAFAFA]"
            >
              {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Test connection
            </button>
            {settings.ai.hasApiKey && (
              <button
                onClick={() => void saveAi(true)}
                className="rounded-lg px-3 py-2 text-xs text-rose-600 hover:bg-rose-50"
              >
                Clear key
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://your-host.com";

  const scriptSnippet = `<script
  src="${origin}/widget.js"
  data-api-base="${origin}"
  async
></script>`;

  const reactSnippet = `import { ChatWidgetEmbed } from "@/components/ChatWidgetEmbed";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ChatWidgetEmbed
        apiBase="${origin}"
        identify={{ name: "Jane Doe", email: "jane@acme.com" }}
      />
    </>
  );
}`;

  const jsApiSnippet = `window.ChatWidget?.open();
window.ChatWidget?.identify({ name: "Jane", email: "jane@acme.com" });
window.ChatWidget?.ask("How does pricing work?");`;

  const headlessSnippet = `import { useChatWidget } from "@/lib/client/useChatWidget";

// Build 100% custom JSX / Tailwind UI backed by ChatWidget's RAG, tools & Inbox:
export function CustomSupportDrawer() {
  const { messages, streaming, sendMessage, submitLead, helpArticles } =
    useChatWidget({ apiBase: "${origin}" });

  return (
    <div className="your-100-percent-custom-ui">
      {messages.map((m) => <div key={m.id}>{m.content}</div>)}
      <button onClick={() => sendMessage("How does pricing work?")}>Ask</button>
    </div>
  );
}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold tracking-tight">
          Deploy &amp; Embed
        </h1>
        <p className="text-xs text-[#71717A]">
          Drop-in script tag, React component, or 100% custom headless hook.
        </p>
      </div>

      {[
        { id: "script", title: "HTML script tag", code: scriptSnippet },
        { id: "react", title: "React / Next.js", code: reactSnippet },
        { id: "headless", title: "100% Custom Headless React Hook (useChatWidget)", code: headlessSnippet },
        { id: "jsapi", title: "JavaScript API", code: jsApiSnippet },
      ].map((block) => (
        <div
          key={block.id}
          className="overflow-hidden rounded-xl border border-[#ECECEC] bg-white"
        >
          <div className="flex items-center justify-between border-b border-[#ECECEC] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0A0A0A]">
              <Code2 className="h-3.5 w-3.5 text-[#2563EB]" />
              {block.title}
            </div>
            <button
              onClick={() => void copyText(block.id, block.code)}
              className="inline-flex items-center gap-1 rounded-md border border-[#ECECEC] px-2.5 py-1 text-[11px] font-medium text-[#444444] hover:bg-[#FAFAFA]"
            >
              {copiedKey === block.id ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto bg-[#0A0A0A] p-4 text-xs text-zinc-100">
            <code>{block.code}</code>
          </pre>
        </div>
      ))}

      <div className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Wand2 className="h-4 w-4 text-[#2563EB]" />
          Claude Code / Cursor Prompts
        </div>
        <div className="grid gap-2.5 md:grid-cols-2">
          {AI_CODER_RECIPES.map((r, i) => (
            <div
              key={r.title}
              className="flex flex-col justify-between rounded-lg border border-[#ECECEC] bg-[#FAFAFA] p-3.5"
            >
              <div>
                <div className="text-xs font-semibold text-[#0A0A0A]">{r.title}</div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#444444]">
                  {r.prompt}
                </p>
              </div>
              <button
                onClick={() => void copyText(`recipe_${i}`, r.prompt)}
                className="mt-3 inline-flex w-fit items-center gap-1 rounded-md border border-[#ECECEC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444444] hover:bg-[#FAFAFA]"
              >
                {copiedKey === `recipe_${i}` ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy prompt
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#ECECEC] bg-white p-5">
        <div>
          <div className="text-sm font-semibold text-[#0A0A0A]">
            Prefer managed hosting? Try CarlyChat
          </div>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Hosted by UseCarly — zero servers, automatic syncing, and MCP built in.
          </p>
        </div>
        <a
          href="https://carlychat.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
        >
          Visit CarlyChat
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
