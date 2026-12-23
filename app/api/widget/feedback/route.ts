import { getStore } from "@/lib/db/store";
import { corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { messageId?: string; feedback?: "up" | "down" };
    if (!body.messageId || !["up", "down"].includes(body.feedback ?? "")) {
      return jsonError("messageId and feedback ('up' | 'down') are required");
    }
    const ok = getStore().setMessageFeedback(body.messageId, body.feedback!);
    if (!ok) return jsonError("Message not found", 404);
    return jsonOk({ ok: true });
  } catch {
    return jsonError("Invalid JSON payload");
  }
}
