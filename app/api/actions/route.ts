import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";
import type { ActionParam } from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;
  return jsonOk({ actions: getStore().listCustomActions() });
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      description?: string;
      method?: "GET" | "POST";
      url?: string;
      headers?: Record<string, string>;
      params?: ActionParam[];
      enabled?: boolean;
    };
    if (!body.name?.trim() || !body.description?.trim() || !body.url?.trim()) {
      return jsonError("name, description, and url are required");
    }
    const action = getStore().upsertCustomAction({
      id: body.id,
      name: body.name,
      description: body.description,
      method: body.method === "GET" ? "GET" : "POST",
      url: body.url,
      headers: body.headers,
      params: body.params,
      enabled: body.enabled,
    });
    return jsonOk({ action }, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Failed to save action");
  }
}

export function DELETE(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("id query parameter is required");
  const deleted = getStore().deleteCustomAction(id);
  if (!deleted) return jsonError("Action not found", 404);
  return jsonOk({ ok: true });
}
