import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";
import type { KnowledgeSourceType } from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;
  return jsonOk({ docs: getStore().listKnowledgeDocs() });
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      id?: string;
      title?: string;
      category?: string;
      sourceType?: KnowledgeSourceType;
      sourceUrl?: string;
      content?: string;
      featured?: boolean;
      enabled?: boolean;
    };

    if (!body.title?.trim() || !body.content?.trim()) {
      return jsonError("title and content are required");
    }

    const doc = getStore().upsertKnowledgeDoc({
      id: body.id,
      title: body.title,
      category: body.category || "General",
      sourceType: body.sourceType || "qa",
      sourceUrl: body.sourceUrl || "",
      content: body.content,
      featured: body.featured,
      enabled: body.enabled,
    });

    return jsonOk({ doc }, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Failed to save knowledge doc");
  }
}

export function DELETE(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("id query parameter is required");
  const deleted = getStore().deleteKnowledgeDoc(id);
  if (!deleted) return jsonError("Document not found", 404);
  return jsonOk({ ok: true });
}
