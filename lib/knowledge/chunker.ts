export interface ParsedFrontmatter {
  title: string;
  category: string;
  url: string;
  featured: boolean;
  body: string;
}

export function parseMarkdownFrontmatter(
  raw: string,
  fallbackTitle: string
): ParsedFrontmatter {
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  let title = fallbackTitle;
  let category = "General";
  let url = "";
  let featured = false;
  let body = normalized;

  if (normalized.startsWith("---\n")) {
    const endIdx = normalized.indexOf("\n---\n", 4);
    if (endIdx !== -1) {
      const fmBlock = normalized.slice(4, endIdx);
      body = normalized.slice(endIdx + 5).trim();
      for (const line of fmBlock.split("\n")) {
        const colon = line.indexOf(":");
        if (colon === -1) continue;
        const key = line.slice(0, colon).trim().toLowerCase();
        const val = line
          .slice(colon + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
        if (key === "title" && val) title = val;
        if (key === "category" && val) category = val;
        if (key === "url" && val) url = val;
        if (key === "featured") featured = val === "true";
      }
    }
  }

  // Fallback: extract first H1 as title if not set in frontmatter
  if (title === fallbackTitle) {
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1 && h1[1]) {
      title = h1[1].trim();
    }
  }

  return { title, category, url, featured, body };
}

export interface TextChunk {
  chunkIndex: number;
  content: string;
}

/**
 * Splits markdown or plain text into overlapping, heading-aware chunks
 * sized cleanly for RAG retrieval and grounded citations.
 */
export function chunkText(
  text: string,
  options: { maxChars?: number; overlapChars?: number } = {}
): TextChunk[] {
  const maxChars = options.maxChars ?? 900;
  const overlapChars = options.overlapChars ?? 120;
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  // Split by markdown headings while keeping heading attached to its section
  const sections = cleaned
    .split(/(?=^#{1,3}\s+)/m)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: TextChunk[] = [];
  let current = "";
  let activeHeading = "";

  const pushChunk = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    chunks.push({ chunkIndex: chunks.length, content: trimmed });
  };

  for (const section of sections) {
    const firstLine = section.split("\n")[0] ?? "";
    if (/^#{1,3}\s+/.test(firstLine)) {
      activeHeading = firstLine.trim();
    }

    if (section.length <= maxChars) {
      if (current && current.length + section.length + 2 > maxChars) {
        pushChunk(current);
        current = section;
      } else {
        current = current ? `${current}\n\n${section}` : section;
      }
      continue;
    }

    // Flush existing accumulator before splitting large section
    if (current) {
      pushChunk(current);
      current = "";
    }

    const paragraphs = section
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buf = "";
    for (const para of paragraphs) {
      if (buf && buf.length + para.length + 2 > maxChars) {
        pushChunk(buf);
        const tail = buf.slice(Math.max(0, buf.length - overlapChars)).trim();
        const prefix =
          activeHeading && !tail.startsWith("#") ? `${activeHeading}\n` : "";
        buf = `${prefix}${tail}\n\n${para}`.trim();
      } else {
        buf = buf ? `${buf}\n\n${para}` : para;
      }

      // Hard-split extremely long single paragraphs
      while (buf.length > maxChars * 1.4) {
        const splitAt = buf.lastIndexOf(" ", maxChars);
        const cut = splitAt > maxChars * 0.5 ? splitAt : maxChars;
        pushChunk(buf.slice(0, cut));
        buf = buf.slice(Math.max(0, cut - overlapChars)).trim();
      }
    }
    if (buf) {
      pushChunk(buf);
    }
  }

  if (current) {
    pushChunk(current);
  }

  return chunks;
}
