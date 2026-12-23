import { getStore } from "@/lib/db/store";
import { corsOptions, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export function GET() {
  const store = getStore();
  return jsonOk(store.getPublicWidgetConfig());
}
