import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const result = getStore().syncKnowledgeFolder();
  return jsonOk({ ...result, docs: getStore().listKnowledgeDocs() });
}
