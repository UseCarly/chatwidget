import { getStore } from "@/lib/db/store";
import { checkAdminAuth, CORS_HEADERS, corsOptions, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

function csvCell(val: string): string {
  const escaped = val.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function GET(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  const leads = getStore().listLeads();
  const format = new URL(req.url).searchParams.get("format");

  if (format === "csv") {
    const header = ["id", "name", "email", "company", "intent", "notes", "pageUrl", "createdAt"];
    const rows = leads.map((l) =>
      [l.id, l.name, l.email, l.company, l.intent, l.notes, l.pageUrl, l.createdAt]
        .map(csvCell)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    return new Response(csv, {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="chatwidget-leads.csv"',
      },
    });
  }

  return jsonOk({ leads });
}
