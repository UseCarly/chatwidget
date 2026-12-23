import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonOk } from "@/lib/http";
import type { ConversationStatus } from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const status = new URL(req.url).searchParams.get("status") as ConversationStatus | null;
  const conversations = getStore().listConversations(
    status && ["open", "resolved", "escalated"].includes(status) ? { status } : {}
  );
  return jsonOk({ conversations });
}
