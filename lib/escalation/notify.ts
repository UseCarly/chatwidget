import type { EscalationConfig } from "@/lib/types";

export interface EscalationPayload {
  event: "escalation" | "lead_captured";
  conversationId: string | null;
  visitorName: string;
  visitorEmail: string;
  company?: string;
  reason: string;
  summary: string;
  pageUrl: string;
  timestamp: string;
}

export interface DispatchOutcome {
  channels: Array<{ channel: string; ok: boolean; detail?: string }>;
}

export async function dispatchNotifications(
  config: EscalationConfig,
  payload: EscalationPayload
): Promise<DispatchOutcome> {
  const channels: DispatchOutcome["channels"] = [];

  // 1. Slack Incoming Webhook
  if (config.slackWebhookUrl) {
    try {
      const emoji = payload.event === "lead_captured" ? ":sparkles:" : ":sos:";
      const heading =
        payload.event === "lead_captured"
          ? "New Lead Captured"
          : "Conversation Escalated to Human";
      const res = await fetch(config.slackWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `${emoji} *${heading}*\n*Visitor:* ${payload.visitorName || "Anonymous"} (${payload.visitorEmail || "no email"})\n*Reason:* ${payload.reason}\n*Summary:* ${payload.summary}${payload.pageUrl ? `\n*Page:* ${payload.pageUrl}` : ""}`,
        }),
      });
      channels.push({ channel: "slack", ok: res.ok, detail: `HTTP ${res.status}` });
    } catch (err) {
      channels.push({
        channel: "slack",
        ok: false,
        detail: err instanceof Error ? err.message : "Slack request failed",
      });
    }
  }

  // 2. Generic Webhook
  if (config.webhookUrl) {
    try {
      const res = await fetch(config.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-ChatWidget-Event": payload.event,
        },
        body: JSON.stringify(payload),
      });
      channels.push({ channel: "webhook", ok: res.ok, detail: `HTTP ${res.status}` });
    } catch (err) {
      channels.push({
        channel: "webhook",
        ok: false,
        detail: err instanceof Error ? err.message : "Webhook request failed",
      });
    }
  }

  // 3. Optional CarlyEmail notification
  if (config.carlyEmailApiKey && config.escalationEmail) {
    try {
      const subject =
        payload.event === "lead_captured"
          ? `[ChatWidget] New lead: ${payload.visitorEmail || payload.visitorName}`
          : `[ChatWidget] Escalation: ${payload.reason}`;
      const res = await fetch("https://api.carlyemail.com/v1/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.carlyEmailApiKey}`,
        },
        body: JSON.stringify({
          to: config.escalationEmail,
          subject,
          text: `Event: ${payload.event}\nVisitor: ${payload.visitorName} <${payload.visitorEmail}>\nCompany: ${payload.company || "-"}\nReason: ${payload.reason}\nPage: ${payload.pageUrl || "-"}\n\nSummary:\n${payload.summary}`,
        }),
      });
      channels.push({ channel: "carlyemail", ok: res.ok, detail: `HTTP ${res.status}` });
    } catch (err) {
      channels.push({
        channel: "carlyemail",
        ok: false,
        detail: err instanceof Error ? err.message : "CarlyEmail request failed",
      });
    }
  }

  if (channels.length === 0) {
    channels.push({ channel: "inbox", ok: true, detail: "Saved to Studio Inbox" });
  }

  return { channels };
}
