import type { WidgetSettings } from "./lib/types";

/**
 * Default ChatWidget configuration.
 *
 * Developers & AI coding agents can edit these defaults directly in code,
 * or override them live inside the Studio UI (stored in SQLite).
 */
export const defaultConfig: WidgetSettings = {
  appearance: {
    brandName: "ChatWidget",
    tagline: "AI Support",
    greetingTitle: "How can we help?",
    greetingSubtitle: "Ask anything about our product, pricing, or setup.",
    initialMessage: "Hi! Ask me anything about our product, pricing, or setup.",
    inputPlaceholder: "Message...",
    statusText: "Typically replies instantly",
    accentColor: "#2563EB",
    accentEndColor: "#1D4ED8",
    headerStyle: "light",
    borderRadius: "soft",
    themeMode: "light",
    position: "bottom-right",
    launcherStyle: "circle",
    launcherLabel: "Chat",
    avatarText: "",
    avatarUrl: "",
    showHomeTab: true,
    showHelpTab: true,
    showCitations: true,
    showFeedback: true,
    showBranding: true,
    emailCollectionMode: "manual",
    emailCollectionTitle: "Leave your email so we can follow up",
    collectName: true,
    collectCompany: false,
    allowSkipEmail: true,
    proactiveMessage: "",
    proactiveRules: [
      {
        id: "rule-demo-page",
        urlPattern: "/demo*",
        message: "Questions about setup or pricing? Ask me anything.",
        delaySeconds: 3,
        enabled: true,
      },
    ],
    bookingUrl: "https://carlychat.com",
    bookingLabel: "Book a demo",
    starterPrompts: [
      {
        id: "starter-1",
        label: "How do I embed this?",
        prompt: "How do I embed ChatWidget on my website?",
      },
      {
        id: "starter-2",
        label: "Pricing & BYOK",
        prompt: "How does pricing and BYOK work?",
      },
      {
        id: "starter-3",
        label: "Book a demo",
        prompt: "I'd like to book a demo for my team.",
      },
    ],
    theme: {
      bgColor: "#FFFFFF",
      surfaceColor: "#FAFAFA",
      borderColor: "#ECECEC",
      textColor: "#0A0A0A",
      mutedColor: "#71717A",
      userBubbleBg: "#2563EB",
      userBubbleText: "#FFFFFF",
      botBubbleBg: "#F4F4F5",
      botBubbleText: "#111827",
      launcherBg: "#2563EB",
      launcherText: "#FFFFFF",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
      panelWidth: 392,
      panelHeight: 600,
      panelRadius: 16,
      bubbleRadius: 14,
      shadowStyle: "subtle",
    },
    customCss: "",
  },
  ai: {
    provider: "demo",
    model: "demo-hybrid-rag",
    embeddingProvider: "auto",
    temperature: 0.25,
    maxTokens: 900,
    baseUrl: "",
    apiKey: "",
    systemGuidance:
      "You are a warm, crisp, helpful AI support & sales concierge. Give clear, concise answers grounded strictly in the provided knowledge base. Use short paragraphs or bullet points. Never invent pricing, SLAs, or product capabilities that are not in the knowledge base. If the visitor shares interest in enterprise/demos or asks for a human, proactively use your tools.",
    fallbackMessage:
      "I don't have that exact detail in my knowledge base yet. I'd be happy to connect you with a human on our team—just share your email and I'll send this right over.",
    strictGrounding: true,
    enableLeadCapture: true,
    enableHumanHandoff: true,
    enableMeetingBooking: true,
  },
  escalation: {
    slackWebhookUrl: "",
    webhookUrl: "",
    escalationEmail: "",
    carlyEmailApiKey: "",
  },
};

export const defaultProcedures = [
  {
    name: "Lead Qualification & Demo Booking",
    trigger:
      "Visitor asks about enterprise plans, custom deployment, sales, or booking a demo",
    instructions:
      "Briefly answer their question using the knowledge base, ask for their work email and company name if not provided, call capture_lead when they share details, and call book_meeting to show the scheduling card.",
    enabled: true,
  },
  {
    name: "Refund & Billing Escalation",
    trigger:
      "Visitor asks for a refund, reports a billing error, or disputes a charge",
    instructions:
      "Empathize concisely without promising an automatic refund. Ask for the email address on their account and order/invoice reference, then call escalate_to_human with a concise summary so a human can resolve it quickly.",
    enabled: true,
  },
  {
    name: "Human Handoff Request",
    trigger:
      "Visitor explicitly asks to talk to a human, live agent, or support representative",
    instructions:
      "Acknowledge immediately. If you don't yet have their email, ask for their email so the team can follow up, then call escalate_to_human right away.",
    enabled: true,
  },
];
