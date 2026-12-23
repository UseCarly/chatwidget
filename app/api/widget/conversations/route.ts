import { getStore } from "@/lib/db/store";
import { corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const conversationId = searchParams.get("conversationId");
  const visitorId = searchParams.get("visitorId");
  const store = getStore();

  if (conversationId) {
    const conversation = store.getConversation(conversationId);
    if (!conversation) return jsonError("Conversation not found", 404);
    const messages = store.listMessages(conversationId);
    return jsonOk({ conversation, messages });
  }

  if (visitorId) {
    const conversations = store.listConversations({ visitorId });
    return jsonOk({ conversations });
  }

  return jsonError("Provide conversationId or visitorId", 400);
}
