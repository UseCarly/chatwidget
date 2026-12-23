import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;
  return jsonOk({ procedures: getStore().listProcedures() });
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      name?: string;
      trigger?: string;
      instructions?: string;
      enabled?: boolean;
    };
    if (!body.name?.trim() || !body.trigger?.trim() || !body.instructions?.trim()) {
      return jsonError("name, trigger, and instructions are required");
    }
    const procedure = getStore().createProcedure({
      name: body.name,
      trigger: body.trigger,
      instructions: body.instructions,
      enabled: body.enabled,
    });
    return jsonOk({ procedure }, 201);
  } catch {
    return jsonError("Invalid JSON payload");
  }
}

export async function PATCH(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      trigger?: string;
      instructions?: string;
      enabled?: boolean;
    };
    if (!body.id) return jsonError("id is required");
    const updated = getStore().updateProcedure(body.id, body);
    if (!updated) return jsonError("Procedure not found", 404);
    return jsonOk({ procedure: updated });
  } catch {
    return jsonError("Invalid JSON payload");
  }
}

export function DELETE(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("id query parameter is required");
  const deleted = getStore().deleteProcedure(id);
  if (!deleted) return jsonError("Procedure not found", 404);
  return jsonOk({ ok: true });
}
