import type { AIConfig } from "@/lib/types";

export type EmbeddingProvider = "local" | "openai" | "gemini" | "ollama";

export interface EmbeddingConfig {
  provider: EmbeddingProvider;
  apiKey: string;
  baseUrl?: string;
  model?: string;
}

/**
 * Resolves the best available embedding provider from AI config + env vars.
 * Falls back cleanly to "local" (pure BM25) when no compatible key is set.
 */
export function resolveEmbeddingConfig(ai: AIConfig): EmbeddingConfig {
  const explicit = (
    ai.embeddingProvider ||
    (process.env.CHATWIDGET_EMBEDDING_PROVIDER as EmbeddingProvider | undefined) ||
    "auto"
  ).toLowerCase();

  if (explicit === "local") {
    return { provider: "local", apiKey: "" };
  }

  if (explicit === "openai" || (explicit === "auto" && ai.provider === "openai" && ai.apiKey)) {
    const key = ai.provider === "openai" ? ai.apiKey : process.env.OPENAI_API_KEY || "";
    if (key) {
      return {
        provider: "openai",
        apiKey: key,
        baseUrl: "https://api.openai.com/v1",
        model: "text-embedding-3-small",
      };
    }
  }

  if (explicit === "gemini" || (explicit === "auto" && ai.provider === "gemini" && ai.apiKey)) {
    const key = ai.provider === "gemini" ? ai.apiKey : process.env.GEMINI_API_KEY || "";
    if (key) {
      return {
        provider: "gemini",
        apiKey: key,
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        model: "text-embedding-004",
      };
    }
  }

  if (explicit === "ollama" || (explicit === "auto" && ai.provider === "ollama")) {
    return {
      provider: "ollama",
      apiKey: "",
      baseUrl: ai.baseUrl || "http://localhost:11434/v1",
      model: "nomic-embed-text",
    };
  }

  // Fallback to env keys in auto mode if user picked e.g. Anthropic for chat + OpenAI for embeddings
  if (explicit === "auto" && process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: "https://api.openai.com/v1",
      model: "text-embedding-3-small",
    };
  }

  return { provider: "local", apiKey: "" };
}

export async function embedTexts(
  texts: string[],
  config: EmbeddingConfig
): Promise<Array<number[] | null>> {
  if (texts.length === 0 || config.provider === "local") {
    return texts.map(() => null);
  }

  try {
    if (config.provider === "openai" || config.provider === "ollama") {
      const base = (
        config.baseUrl ||
        (config.provider === "ollama"
          ? "http://localhost:11434/v1"
          : "https://api.openai.com/v1")
      ).replace(/\/+$/, "");

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

      const res = await fetch(`${base}/embeddings`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model:
            config.model ||
            (config.provider === "ollama" ? "nomic-embed-text" : "text-embedding-3-small"),
          input: texts.map((t) => t.slice(0, 6000)),
        }),
      });
      if (!res.ok) return texts.map(() => null);
      const data = (await res.json()) as {
        data?: Array<{ index: number; embedding: number[] }>;
      };
      const out: Array<number[] | null> = texts.map(() => null);
      for (const item of data.data ?? []) {
        if (typeof item.index === "number" && Array.isArray(item.embedding)) {
          out[item.index] = item.embedding;
        }
      }
      return out;
    }

    if (config.provider === "gemini") {
      const base = (
        config.baseUrl || "https://generativelanguage.googleapis.com/v1beta"
      ).replace(/\/+$/, "");
      const model = config.model || "text-embedding-004";
      const out: Array<number[] | null> = [];
      for (const text of texts) {
        const res = await fetch(
          `${base}/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(config.apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: { parts: [{ text: text.slice(0, 6000) }] },
            }),
          }
        );
        if (!res.ok) {
          out.push(null);
          continue;
        }
        const data = (await res.json()) as { embedding?: { values?: number[] } };
        out.push(Array.isArray(data.embedding?.values) ? data.embedding.values : null);
      }
      return out;
    }
  } catch {
    return texts.map(() => null);
  }

  return texts.map(() => null);
}
