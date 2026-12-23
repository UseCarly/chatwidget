import { getStore } from "@/lib/db/store";
import { crawlWebsite } from "@/lib/knowledge/crawler";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      url?: string;
      maxPages?: number;
      category?: string;
    };
    const rawUrl = body.url?.trim() || "";
    if (!rawUrl) return jsonError("url is required");

    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const pages = await crawlWebsite(normalizedUrl, {
      maxPages: Math.min(Math.max(Number(body.maxPages ?? 3), 1), 10),
    });

    const store = getStore();
    const docs = pages.map((page) =>
      store.upsertKnowledgeDoc({
        title: page.title,
        category: body.category?.trim() || "Website",
        sourceType: "url",
        sourceUrl: page.url,
        content: page.content,
        featured: false,
        enabled: true,
      })
    );

    return jsonOk({ crawled: docs.length, docs }, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Website crawl failed", 400);
  }
}
