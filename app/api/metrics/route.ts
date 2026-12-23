import { getStore } from "@/lib/db/store";
import { checkAdminAuth, corsOptions, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  return jsonOk({ metrics: getStore().getMetrics() });
}
