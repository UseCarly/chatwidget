import type { KnowledgeChunk, RetrievedChunk } from "../types";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "how",
  "i",
  "if",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "our",
  "that",
  "the",
  "this",
  "to",
  "us",
  "we",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "you",
  "your",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ""))
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function buildExcerpt(content: string, queryTerms: string[], maxLen = 190): string {
  const clean = content
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxLen) return clean;

  const lower = clean.toLowerCase();
  let bestPos = 0;
  for (const term of queryTerms) {
    const idx = lower.indexOf(term);
    if (idx !== -1) {
      bestPos = Math.max(0, idx - 45);
      break;
    }
  }

  let slice = clean.slice(bestPos, bestPos + maxLen).trim();
  if (bestPos > 0) slice = `…${slice}`;
  if (bestPos + maxLen < clean.length) slice = `${slice}…`;
  return slice;
}

/**
 * Hybrid BM25 + optional vector cosine similarity retrieval with
 * title/category boosting and reciprocal rank fusion.
 */
export function retrieveChunks(
  query: string,
  chunks: KnowledgeChunk[],
  options: { topK?: number; queryEmbedding?: number[] | null } = {}
): RetrievedChunk[] {
  const topK = options.topK ?? 5;
  if (chunks.length === 0) return [];

  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) {
    return chunks.slice(0, topK).map((c) => ({
      chunkId: c.id,
      docId: c.docId,
      docTitle: c.docTitle,
      docUrl: c.docUrl,
      docCategory: c.docCategory,
      excerpt: buildExcerpt(c.content, []),
      content: c.content,
      score: 0.1,
    }));
  }

  // Precompute document token stats for BM25
  const docTokens = chunks.map((c) => {
    const bodyTokens = tokenize(c.content);
    const titleTokens = tokenize(`${c.docTitle} ${c.docCategory}`);
    const freq = new Map<string, number>();
    for (const t of bodyTokens) freq.set(t, (freq.get(t) ?? 0) + 1);
    const titleSet = new Set(titleTokens);
    return { len: bodyTokens.length || 1, freq, titleSet };
  });

  const avgLen =
    docTokens.reduce((sum, d) => sum + d.len, 0) / Math.max(docTokens.length, 1);

  const df = new Map<string, number>();
  for (const term of new Set(queryTerms)) {
    let count = 0;
    for (const d of docTokens) {
      if (d.freq.has(term) || d.titleSet.has(term)) count++;
    }
    df.set(term, count);
  }

  const N = chunks.length;
  const k1 = 1.4;
  const b = 0.7;

  const bm25Scores = chunks.map((chunk, idx) => {
    const d = docTokens[idx];
    let score = 0;
    for (const term of queryTerms) {
      const termDf = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - termDf + 0.5) / (termDf + 0.5));
      const tf = d.freq.get(term) ?? 0;
      if (tf > 0) {
        score += (idf * (tf * (k1 + 1))) / (tf + k1 * (1 - b + (b * d.len) / avgLen));
      }
      if (d.titleSet.has(term)) {
        score += idf * 1.35;
      }
      // Substring partial match fallback for compound words / slugs
      if (tf === 0 && !d.titleSet.has(term) && term.length >= 4) {
        if (chunk.content.toLowerCase().includes(term)) {
          score += 0.35;
        }
      }
    }
    return { idx, score };
  });

  const hasEmbeddings =
    Boolean(options.queryEmbedding) &&
    chunks.some((c) => Array.isArray(c.embedding) && c.embedding.length > 0);

  const finalScores = new Map<number, number>();

  if (hasEmbeddings && options.queryEmbedding) {
    const bm25Ranked = [...bm25Scores]
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    const vecRanked = chunks
      .map((c, idx) => ({
        idx,
        score: c.embedding ? cosineSimilarity(options.queryEmbedding!, c.embedding) : 0,
      }))
      .filter((x) => x.score > 0.15)
      .sort((a, b) => b.score - a.score);

    const k = 40;
    bm25Ranked.forEach((item, rank) => {
      finalScores.set(item.idx, (finalScores.get(item.idx) ?? 0) + 1 / (k + rank + 1));
    });
    vecRanked.forEach((item, rank) => {
      finalScores.set(item.idx, (finalScores.get(item.idx) ?? 0) + 1.2 / (k + rank + 1));
    });
  } else {
    const maxBm25 = Math.max(...bm25Scores.map((s) => s.score), 0.0001);
    for (const item of bm25Scores) {
      if (item.score > 0) {
        finalScores.set(item.idx, Number((item.score / maxBm25).toFixed(3)));
      }
    }
  }

  const ranked = Array.from(finalScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK);

  return ranked.map(([idx, score]) => {
    const chunk = chunks[idx];
    return {
      chunkId: chunk.id,
      docId: chunk.docId,
      docTitle: chunk.docTitle,
      docUrl: chunk.docUrl,
      docCategory: chunk.docCategory,
      excerpt: buildExcerpt(chunk.content, queryTerms),
      content: chunk.content,
      score: Number(score.toFixed(3)),
    };
  });
}
