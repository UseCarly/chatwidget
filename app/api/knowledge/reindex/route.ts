import { embedTexts, resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const store = getStore();
  const settings = store.getSettings();
  const embConfig = resolveEmbeddingConfig(settings.ai);

  if (embConfig.provider === "local") {
    return jsonError(
      "No vector embedding provider configured. Connect OpenAI, Gemini, or Ollama in AI Model (BYOK) to enable hybrid vector + BM25 search.",
      400
    );
  }

  const chunks = store.listActiveChunks();
  if (chunks.length === 0) {
    return jsonOk({ provider: embConfig.provider, embedded: 0, total: 0 });
  }

  let embedded = 0;
  const batchSize = 20;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const slice = chunks.slice(i, i + batchSize);
    const vectors = await embedTexts(
      slice.map((c) => `${c.docTitle}\n${c.content}`),
      embConfig
    );
    slice.forEach((chunk, idx) => {
      const vec = vectors[idx];
      if (vec) {
        store.setChunkEmbedding(chunk.id, vec);
        embedded++;
      }
    });
  }

  return jsonOk({
    provider: embConfig.provider,
    model: embConfig.model,
    embedded,
    total: chunks.length,
  });
}
