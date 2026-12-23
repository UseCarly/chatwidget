import { callLLM, PROVIDER_CATALOG } from "@/lib/ai/providers";
import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";
import type { AIProviderId } from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json().catch(() => ({}))) as {
      provider?: AIProviderId;
      model?: string;
      apiKey?: string;
      baseUrl?: string;
    };

    const settings = getStore().getSettings();
    const provider = body.provider || settings.ai.provider;
    const meta = PROVIDER_CATALOG.find((p) => p.id === provider);
    const model = body.model || settings.ai.model || meta?.defaultModel || "gpt-4o-mini";
    const apiKey = body.apiKey || settings.ai.apiKey;
    const baseUrl = body.baseUrl ?? settings.ai.baseUrl;

    if (provider === "demo") {
      return jsonOk({
        ok: true,
        provider: "demo",
        model: "demo-hybrid-rag",
        reply: "Local Demo Mode is active — hybrid BM25 retrieval works with zero API keys.",
        latencyMs: 1,
      });
    }

    if (meta?.requiresKey && !apiKey) {
      return jsonError(`Please enter an API key for ${meta.label}.`, 400);
    }

    const started = Date.now();
    const res = await callLLM({
      provider,
      model,
      apiKey,
      baseUrl,
      temperature: 0,
      maxTokens: 40,
      messages: [
        { role: "system", content: "Reply with exactly: Connection verified." },
        { role: "user", content: "Ping" },
      ],
      tools: [],
    });

    return jsonOk({
      ok: true,
      provider,
      model,
      reply: res.content.trim() || "Connection verified.",
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Connection test failed", 400);
  }
}
