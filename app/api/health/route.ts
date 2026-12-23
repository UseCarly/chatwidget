import { getStore } from "@/lib/db/store";
import { jsonOk } from "@/lib/http";

export function GET() {
  const metrics = getStore().getMetrics();
  return jsonOk({
    ok: true,
    service: "chatwidget",
    docs: metrics.knowledgeDocsCount,
    chunks: metrics.chunksCount,
    timestamp: new Date().toISOString(),
  });
}
