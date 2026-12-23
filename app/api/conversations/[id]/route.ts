import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";
import type { ConversationStatus } from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const { id } = await context.params;
  const store = getStore();
  const conversation = store.getConversation(id);
  if (!conversation) return jsonError("Conversation not found", 404);
  const messages = store.listMessages(id);
  return jsonOk({ conversation, messages });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const body = (await req.json()) as { content?: string };
    const content = body.content?.trim() ?? "";
    if (!content) return jsonError("content is required");

    const store = getStore();
    const conv = store.getConversation(id);
    if (!conv) return jsonError("Conversation not found", 404);

    const message = store.addMessage({
      conversationId: id,
      role: "human",
      content,
    });

    return jsonOk({ message }, 201);
  } catch {
    return jsonError("Invalid JSON payload");
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const body = (await req.json()) as { status?: ConversationStatus; summary?: string };
    const updated = getStore().updateConversation(id, body);
    if (!updated) return jsonError("Conversation not found", 404);
    return jsonOk({ conversation: updated });
  } catch {
    return jsonError("Invalid JSON payload");
  }
}
