import { getStore } from "@/lib/db/store";
import { dispatchNotifications } from "@/lib/escalation/notify";
import { corsOptions, jsonError, jsonOk } from "@/lib/http";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      conversationId?: string;
      name?: string;
      email?: string;
      company?: string;
      intent?: string;
      notes?: string;
      pageUrl?: string;
    };

    const email = body.email?.trim() || "";
    if (!email || !email.includes("@")) {
      return jsonError("A valid email address is required");
    }

    const store = getStore();
    const lead = store.createLead({
      conversationId: body.conversationId ?? null,
      name: body.name,
      email,
      company: body.company,
      intent: body.intent || "widget_form",
      notes: body.notes,
      pageUrl: body.pageUrl,
    });

    const settings = store.getSettings();
    await dispatchNotifications(settings.escalation, {
      event: "lead_captured",
      conversationId: lead.conversationId,
      visitorName: lead.name,
      visitorEmail: lead.email,
      company: lead.company,
      reason: lead.intent || "Widget Lead Form",
      summary: lead.notes || "Visitor submitted contact details in ChatWidget",
      pageUrl: lead.pageUrl,
      timestamp: lead.createdAt,
    });

    return jsonOk({ lead }, 201);
  } catch {
    return jsonError("Invalid JSON payload");
  }
}
