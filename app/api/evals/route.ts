import { getStore } from "@/lib/db/store";
import { runEvalSuite } from "@/lib/evals/runner";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  return jsonOk({ cases: getStore().listEvalCases() });
}

export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      action?: "run" | "create";
      name?: string;
      question?: string;
      expectedKeywords?: string[];
      expectedTool?: string;
    };

    const store = getStore();

    if (body.action === "run") {
      const cases = store.listEvalCases();
      const summary = await runEvalSuite(store, cases);
      return jsonOk(summary);
    }

    if (!body.name?.trim() || !body.question?.trim()) {
      return jsonError("name and question are required");
    }

    const created = store.createEvalCase({
      name: body.name,
      question: body.question,
      expectedKeywords: body.expectedKeywords ?? [],
      expectedTool: body.expectedTool ?? "",
    });
    return jsonOk({ evalCase: created }, 201);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Eval request failed", 500);
  }
}

export function DELETE(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return jsonError("id query parameter is required");
  const ok = getStore().deleteEvalCase(id);
  if (!ok) return jsonError("Eval case not found", 404);
  return jsonOk({ ok: true });
}
