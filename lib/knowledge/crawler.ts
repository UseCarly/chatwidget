export interface CrawledPage {
  url: string;
  title: string;
  content: string;
  links: string[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)));
}

export function htmlToMarkdown(html: string, pageUrl: string): CrawledPage {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : "";

  // Collect same-origin links before stripping tags
  const links = new Set<string>();
  try {
    const base = new URL(pageUrl);
    const hrefRegex = /<a\s+[^>]*href=["']([^"'#]+)["']/gi;
    let match: RegExpExecArray | null;
    while ((match = hrefRegex.exec(html)) !== null) {
      const href = match[1].trim();
      if (
        !href ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("javascript:")
      ) {
        continue;
      }
      try {
        const resolved = new URL(href, base);
        if (
          resolved.origin === base.origin &&
          /\.(png|jpg|jpeg|gif|svg|webp|pdf|zip|css|js|ico|xml)$/i.test(
            resolved.pathname
          ) === false
        ) {
          resolved.hash = "";
          links.add(resolved.toString());
        }
      } catch {
        // Ignore invalid URLs
      }
    }
  } catch {
    // Ignore invalid base URL
  }

  // Prefer <main> or <article> when available for cleaner extraction
  const mainMatch =
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) ??
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  let working = mainMatch ? mainMatch[1] : html;

  // Strip noisy non-content elements
  working = working
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  // Preserve semantic structure as Markdown
  working = working
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n\n# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n")
    .replace(/<h[4-6][^]*?>([\s\S]*?)<\/h[4-6]>/gi, "\n\n#### $1\n\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<(p|div|section|br|tr)[^>]*>/gi, "\n")
    .replace(/<\/(p|div|section|ul|ol|table)>/gi, "\n")
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(/<[^>]+>/g, " ");

  const text = decodeHtmlEntities(working)
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  let fallbackTitle = pageUrl;
  try {
    const u = new URL(pageUrl);
    fallbackTitle = u.pathname === "/" ? u.hostname : `${u.hostname}${u.pathname}`;
  } catch {
    // keep raw url
  }

  return {
    url: pageUrl,
    title: rawTitle || fallbackTitle,
    content: text,
    links: Array.from(links),
  };
}

function isDisallowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower === "169.254.169.254"
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lower)) {
    return true;
  }
  return false;
}

export async function crawlWebsite(
  startUrl: string,
  options: { maxPages?: number; allowLocalhost?: boolean } = {}
): Promise<CrawledPage[]> {
  const maxPages = Math.min(Math.max(options.maxPages ?? 1, 1), 15);
  const parsed = new URL(startUrl);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http:// and https:// URLs are supported.");
  }
  if (!options.allowLocalhost && isDisallowedHost(parsed.hostname)) {
    throw new Error("Crawling private or localhost addresses is blocked.");
  }

  const visited = new Set<string>();
  const queue: string[] = [parsed.toString()];
  const results: CrawledPage[] = [];

  while (queue.length > 0 && results.length < maxPages) {
    const currentUrl = queue.shift()!;
    if (visited.has(currentUrl)) continue;
    visited.add(currentUrl);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(currentUrl, {
        signal: controller.signal,
        headers: {
          "User-Agent": "ChatWidgetBot/0.1 (+https://github.com/UseCarly/chatwidget)",
          Accept: "text/html,text/plain,text/markdown;q=0.9,*/*;q=0.5",
        },
        redirect: "follow",
      });
      clearTimeout(timer);

      if (!res.ok) continue;
      const contentType = res.headers.get("content-type") ?? "";
      const body = await res.text();
      if (!body.trim()) continue;

      if (contentType.includes("text/html") || body.includes("<html")) {
        const page = htmlToMarkdown(body, res.url || currentUrl);
        if (page.content.length >= 40) {
          results.push(page);
        }
        for (const link of page.links) {
          if (!visited.has(link) && queue.length + results.length < maxPages * 2) {
            queue.push(link);
          }
        }
      } else {
        results.push({
          url: currentUrl,
          title: new URL(currentUrl).pathname.split("/").pop() || currentUrl,
          content: body.trim(),
          links: [],
        });
      }
    } catch {
      // Skip failed pages in multi-page crawl; single-page error handled below
    }
  }

  if (results.length === 0) {
    throw new Error(`Could not extract readable text from ${startUrl}`);
  }

  return results;
}
