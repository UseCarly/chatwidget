export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInline(rawEscaped: string): string {
  const inlineCode: string[] = [];
  let text = rawEscaped.replace(/`([^`\n]+)`/g, (_, code: string) => {
    const idx = inlineCode.length;
    inlineCode.push(`<code class="cw-code">${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // Links first so **[Label](url)** and [**Label**](url) both render cleanly
  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_, label: string, url: string) => {
      const cleanLabel = label
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="cw-link">${cleanLabel}</a>`;
    }
  );

  // Bold wrapping links or plain text (**...**)
  text = text.replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__([\s\S]+?)__/g, "<strong>$1</strong>");

  // Italic (*...*) — avoid matching inside HTML tags or bare asterisks
  text = text.replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");

  // Bare URLs not already inside an anchor tag
  text = text.replace(
    /(^|[\s(>])(https?:\/\/[^\s<)]+)(?![^<]*<\/a>)/g,
    '$1<a href="$2" target="_blank" rel="noopener noreferrer" class="cw-link">$2</a>'
  );

  // Clean up any stray unmatched double asterisks
  text = text.replace(/\*\*/g, "");

  inlineCode.forEach((snippet, i) => {
    text = text.replace(`\u0000CODE${i}\u0000`, snippet);
  });

  return text;
}

/**
 * Shared, XSS-safe Markdown to HTML renderer used by both the Shadow DOM widget
 * and every React surface in Studio (Preview, Inbox, Evals, Help Reader).
 */
export function renderMarkdownHtml(md: string): string {
  if (!md) return "";
  const escaped = escapeHtml(md.replace(/\r\n/g, "\n"));

  const codeBlocks: string[] = [];
  const text = escaped.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, code: string) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre class="cw-pre"><code>${code.trim()}</code></pre>`);
    return `\n\u0000BLOCK${idx}\u0000\n`;
  });

  const lines = text.split("\n");
  const html: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (/^\u0000BLOCK\d+\u0000$/.test(line)) {
      closeList();
      html.push(line);
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) {
      closeList();
      html.push(`<div class="cw-h">${formatInline(line.replace(/^#{1,4}\s+/, ""))}</div>`);
      continue;
    }
    if (line.startsWith("&gt; ")) {
      closeList();
      html.push(`<blockquote class="cw-quote">${formatInline(line.slice(5))}</blockquote>`);
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      if (listType !== "ul") {
        closeList();
        html.push('<ul class="cw-ul">');
        listType = "ul";
      }
      html.push(`<li>${formatInline(line.replace(/^[-*•]\s+/, ""))}</li>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (listType !== "ol") {
        closeList();
        html.push('<ol class="cw-ol">');
        listType = "ol";
      }
      html.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ""))}</li>`);
      continue;
    }
    closeList();
    html.push(`<p class="cw-p">${formatInline(line)}</p>`);
  }
  closeList();

  let out = html.join("");
  codeBlocks.forEach((b, i) => {
    out = out.replace(`\u0000BLOCK${i}\u0000`, b);
  });
  return out;
}
