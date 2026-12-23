import crypto from "node:crypto";
import type { ToolDefinition } from "@/lib/ai/providers";
import { dispatchNotifications } from "@/lib/escalation/notify";
import type {
  ActionUICard,
  CustomAction,
  ToolCallTrace,
  WidgetSettings,
} from "@/lib/types";
import type { getStore } from "@/lib/db/store";

type StoreInstance = ReturnType<typeof getStore>;

export function buildAvailableTools(
  settings: WidgetSettings,
  customActions: CustomAction[]
): ToolDefinition[] {
  const tools: ToolDefinition[] = [];

  if (settings.ai.enableLeadCapture) {
    tools.push({
      name: "capture_lead",
      description:
        "Save a prospective customer or visitor's contact information into the Leads CRM when they express interest in pricing, enterprise plans, a demo, or share their email.",
      parameters: {
        type: "object",
        properties: {
          email: { type: "string", description: "Visitor's email address" },
          name: { type: "string", description: "Visitor's full name if provided" },
          company: { type: "string", description: "Company or team name if provided" },
          intent: {
            type: "string",
            description: "Short intent label like demo, enterprise, pricing, or partnership",
          },
          notes: {
            type: "string",
            description: "Brief context on what the visitor is looking for",
          },
        },
        required: ["email"],
      },
    });
  }

  if (settings.ai.enableHumanHandoff) {
    tools.push({
      name: "escalate_to_human",
      description:
        "Hand this conversation off to a human support agent in the Inbox and trigger Slack/email/webhook alerts. Use when the visitor asks for a human, has a billing/refund issue, or the question cannot be answered from the knowledge base.",
      parameters: {
        type: "object",
        properties: {
          reason: { type: "string", description: "Short reason for escalation" },
          summary: {
            type: "string",
            description: "2-3 sentence summary of the visitor's issue for the human agent",
          },
          visitorEmail: {
            type: "string",
            description: "Visitor email address if known",
          },
          visitorName: {
            type: "string",
            description: "Visitor name if known",
          },
        },
        required: ["reason", "summary"],
      },
    });
  }

  if (settings.ai.enableMeetingBooking && settings.appearance.bookingUrl) {
    tools.push({
      name: "book_meeting",
      description:
        "Show an interactive meeting booking card to the visitor so they can schedule a demo or call.",
      parameters: {
        type: "object",
        properties: {
          topic: {
            type: "string",
            description: "Short topic for the meeting, e.g. Product Demo or Enterprise Setup",
          },
        },
        required: [],
      },
    });
  }

  for (const action of customActions) {
    if (!action.enabled) continue;
    const properties: ToolDefinition["parameters"]["properties"] = {};
    const required: string[] = [];
    for (const p of action.params) {
      properties[p.name] = { type: p.type, description: p.description };
      if (p.required) required.push(p.name);
    }
    tools.push({
      name: action.name,
      description: action.description,
      parameters: { type: "object", properties, required },
    });
  }

  return tools;
}

export async function executeToolCall(params: {
  store: StoreInstance;
  settings: WidgetSettings;
  customActions: CustomAction[];
  conversationId: string;
  pageUrl: string;
  name: string;
  args: Record<string, unknown>;
}): Promise<ToolCallTrace> {
  const started = Date.now();
  const id = `tc_${crypto.randomBytes(4).toString("hex")}`;
  const { store, settings, customActions, conversationId, pageUrl, name, args } = params;

  try {
    if (name === "capture_lead") {
      const email = String(args.email ?? "").trim();
      if (!email || !email.includes("@")) {
        throw new Error("A valid email address is required to capture a lead.");
      }
      const lead = store.createLead({
        conversationId,
        email,
        name: String(args.name ?? ""),
        company: String(args.company ?? ""),
        intent: String(args.intent ?? "inquiry"),
        notes: String(args.notes ?? ""),
        pageUrl,
      });

      const notify = await dispatchNotifications(settings.escalation, {
        event: "lead_captured",
        conversationId,
        visitorName: lead.name,
        visitorEmail: lead.email,
        company: lead.company,
        reason: lead.intent || "New Lead",
        summary: lead.notes || "Captured via ChatWidget",
        pageUrl,
        timestamp: new Date().toISOString(),
      });

      const uiCard: ActionUICard = {
        type: "lead_captured",
        title: "Details saved",
        subtitle: `We'll reach out to ${lead.email}${lead.company ? ` (${lead.company})` : ""}.`,
      };

      return {
        id,
        name,
        args,
        result: { ok: true, leadId: lead.id, notifications: notify.channels },
        status: "success",
        durationMs: Date.now() - started,
        uiCard,
      };
    }

    if (name === "escalate_to_human") {
      const reason = String(args.reason ?? "Human assistance requested");
      const summary = String(args.summary ?? reason);
      const visitorEmail = String(args.visitorEmail ?? "");
      const visitorName = String(args.visitorName ?? "");

      store.updateConversation(conversationId, {
        status: "escalated",
        summary,
        ...(visitorEmail ? { visitorEmail } : {}),
        ...(visitorName ? { visitorName } : {}),
      });

      const conv = store.getConversation(conversationId);
      const notify = await dispatchNotifications(settings.escalation, {
        event: "escalation",
        conversationId,
        visitorName: visitorName || conv?.visitorName || "",
        visitorEmail: visitorEmail || conv?.visitorEmail || "",
        reason,
        summary,
        pageUrl,
        timestamp: new Date().toISOString(),
      });

      const uiCard: ActionUICard = {
        type: "escalated",
        title: "Connected to our team",
        subtitle:
          visitorEmail || conv?.visitorEmail
            ? `A human teammate has your transcript and will reply here & to ${visitorEmail || conv?.visitorEmail}.`
            : "A human teammate has been notified and can reply directly in this chat.",
      };

      return {
        id,
        name,
        args,
        result: { ok: true, status: "escalated", notifications: notify.channels },
        status: "success",
        durationMs: Date.now() - started,
        uiCard,
      };
    }

    if (name === "book_meeting") {
      const bookingUrl = settings.appearance.bookingUrl;
      const topic = String(args.topic ?? settings.appearance.bookingLabel ?? "Book a demo");
      const uiCard: ActionUICard = {
        type: "booking",
        title: topic,
        subtitle: "Pick a time that works for you directly on our calendar.",
        url: bookingUrl,
        ctaLabel: settings.appearance.bookingLabel || "Schedule time",
      };
      return {
        id,
        name,
        args,
        result: { ok: true, bookingUrl },
        status: "success",
        durationMs: Date.now() - started,
        uiCard,
      };
    }

    // Custom webhook action
    const custom = customActions.find((a) => a.name === name && a.enabled);
    if (!custom) {
      throw new Error(`Unknown action: ${name}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let targetUrl = custom.url;
    const init: RequestInit = {
      method: custom.method,
      headers: {
        "Content-Type": "application/json",
        ...custom.headers,
      },
      signal: controller.signal,
    };

    if (custom.method === "GET") {
      const u = new URL(custom.url);
      for (const [k, v] of Object.entries(args)) {
        u.searchParams.set(k, String(v));
      }
      targetUrl = u.toString();
    } else {
      init.body = JSON.stringify({
        action: custom.name,
        conversationId,
        pageUrl,
        params: args,
      });
    }

    const res = await fetch(targetUrl, init);
    clearTimeout(timer);
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // keep raw text
    }

    if (!res.ok) {
      throw new Error(`Webhook HTTP ${res.status}: ${text.slice(0, 180)}`);
    }

    return {
      id,
      name,
      args,
      result: parsed,
      status: "success",
      durationMs: Date.now() - started,
      uiCard: {
        type: "custom",
        title: `Ran ${custom.name.replace(/_/g, " ")}`,
        subtitle: "Live data retrieved",
      },
    };
  } catch (err) {
    return {
      id,
      name,
      args,
      result: { error: err instanceof Error ? err.message : "Action failed" },
      status: "error",
      durationMs: Date.now() - started,
    };
  }
}
