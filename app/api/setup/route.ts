import { getStore } from "@/lib/db/store";
import { crawlWebsite } from "@/lib/knowledge/crawler";
import { checkAdminAuth, corsOptions, jsonError, jsonOk } from "@/lib/http";
import type {
  AIProviderId,
  ActionParam,
  EmailCollectionMode,
  WidgetHeaderStyle,
  WidgetRadius,
  WidgetThemeTokens,
} from "@/lib/types";

export function OPTIONS() {
  return corsOptions();
}

interface SetupPayload {
  brandName?: string;
  tagline?: string;
  accentColor?: string;
  accentEndColor?: string;
  mode?: "simple" | "leadgen" | "messenger";
  headerStyle?: WidgetHeaderStyle;
  borderRadius?: WidgetRadius;
  themeMode?: "light" | "dark" | "auto";
  position?: "bottom-right" | "bottom-left";
  launcherStyle?: "circle" | "pill";
  launcherLabel?: string;
  initialMessage?: string;
  inputPlaceholder?: string;
  emailCollectionMode?: EmailCollectionMode;
  emailCollectionTitle?: string;
  collectName?: boolean;
  collectCompany?: boolean;
  allowSkipEmail?: boolean;
  showHomeTab?: boolean;
  showHelpTab?: boolean;
  showCitations?: boolean;
  showFeedback?: boolean;
  showBranding?: boolean;
  bookingUrl?: string;
  bookingLabel?: string;
  avatarUrl?: string;
  theme?: Partial<WidgetThemeTokens>;
  customCss?: string;
  provider?: AIProviderId;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
  systemGuidance?: string;
  slackWebhookUrl?: string;
  webhookUrl?: string;
  crawlUrls?: Array<{ url: string; maxPages?: number; category?: string }>;
  docs?: Array<{ title: string; content: string; category?: string; featured?: boolean }>;
  procedures?: Array<{ name: string; trigger: string; instructions: string }>;
  actions?: Array<{
    name: string;
    description: string;
    method?: "GET" | "POST";
    url: string;
    params?: ActionParam[];
  }>;
  hostUrl?: string;
}

/**
 * Single declarative endpoint designed for AI agents (Claude, ChatGPT, Cursor)
 * to configure, seed knowledge, add procedures/webhooks, and retrieve embed code
 * in one zero-human HTTP call.
 */
export async function POST(req: Request) {
  const denied = checkAdminAuth(req);
  if (denied) return denied;

  try {
    const body = (await req.json()) as SetupPayload;
    const store = getStore();
    const current = store.getSettings();

    const presetOverrides =
      body.mode === "simple"
        ? {
            showHomeTab: false,
            showHelpTab: false,
            emailCollectionMode: "off" as EmailCollectionMode,
            headerStyle: "light" as WidgetHeaderStyle,
            launcherStyle: "circle" as const,
          }
        : body.mode === "leadgen"
          ? {
              showHomeTab: false,
              showHelpTab: false,
              emailCollectionMode: "after_first_message" as EmailCollectionMode,
              collectName: true,
              allowSkipEmail: true,
              headerStyle: "solid" as WidgetHeaderStyle,
              launcherStyle: "pill" as const,
              launcherLabel: "Chat with us",
            }
          : body.mode === "messenger"
            ? {
                showHomeTab: true,
                showHelpTab: true,
                emailCollectionMode: "manual" as EmailCollectionMode,
              }
            : {};

    const nextAppearance = {
      ...current.appearance,
      ...presetOverrides,
      ...(body.brandName !== undefined ? { brandName: body.brandName } : {}),
      ...(body.tagline !== undefined ? { tagline: body.tagline } : {}),
      ...(body.accentColor !== undefined ? { accentColor: body.accentColor } : {}),
      ...(body.accentEndColor !== undefined
        ? { accentEndColor: body.accentEndColor }
        : body.accentColor
          ? { accentEndColor: body.accentColor }
          : {}),
      ...(body.headerStyle !== undefined ? { headerStyle: body.headerStyle } : {}),
      ...(body.borderRadius !== undefined ? { borderRadius: body.borderRadius } : {}),
      ...(body.themeMode !== undefined ? { themeMode: body.themeMode } : {}),
      ...(body.position !== undefined ? { position: body.position } : {}),
      ...(body.launcherStyle !== undefined ? { launcherStyle: body.launcherStyle } : {}),
      ...(body.launcherLabel !== undefined ? { launcherLabel: body.launcherLabel } : {}),
      ...(body.initialMessage !== undefined ? { initialMessage: body.initialMessage } : {}),
      ...(body.inputPlaceholder !== undefined ? { inputPlaceholder: body.inputPlaceholder } : {}),
      ...(body.emailCollectionMode !== undefined
        ? { emailCollectionMode: body.emailCollectionMode }
        : {}),
      ...(body.emailCollectionTitle !== undefined
        ? { emailCollectionTitle: body.emailCollectionTitle }
        : {}),
      ...(body.collectName !== undefined ? { collectName: body.collectName } : {}),
      ...(body.collectCompany !== undefined ? { collectCompany: body.collectCompany } : {}),
      ...(body.allowSkipEmail !== undefined ? { allowSkipEmail: body.allowSkipEmail } : {}),
      ...(body.showHomeTab !== undefined ? { showHomeTab: body.showHomeTab } : {}),
      ...(body.showHelpTab !== undefined ? { showHelpTab: body.showHelpTab } : {}),
      ...(body.showCitations !== undefined ? { showCitations: body.showCitations } : {}),
      ...(body.showFeedback !== undefined ? { showFeedback: body.showFeedback } : {}),
      ...(body.showBranding !== undefined ? { showBranding: body.showBranding } : {}),
      ...(body.bookingUrl !== undefined ? { bookingUrl: body.bookingUrl } : {}),
      ...(body.bookingLabel !== undefined ? { bookingLabel: body.bookingLabel } : {}),
      ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
      ...(body.customCss !== undefined ? { customCss: body.customCss } : {}),
      theme: {
        ...current.appearance.theme,
        ...(body.theme ?? {}),
      },
    };

    if (body.brandName) {
      nextAppearance.avatarText =
        body.brandName
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "C";
    }

    const nextAi = {
      ...current.ai,
      ...(body.provider !== undefined ? { provider: body.provider } : {}),
      ...(body.model !== undefined ? { model: body.model } : {}),
      ...(body.apiKey !== undefined ? { apiKey: body.apiKey } : {}),
      ...(body.baseUrl !== undefined ? { baseUrl: body.baseUrl } : {}),
      ...(body.systemGuidance !== undefined ? { systemGuidance: body.systemGuidance } : {}),
    };

    const nextEscalation = {
      ...current.escalation,
      ...(body.slackWebhookUrl !== undefined
        ? { slackWebhookUrl: body.slackWebhookUrl }
        : {}),
      ...(body.webhookUrl !== undefined ? { webhookUrl: body.webhookUrl } : {}),
    };

    store.saveSettings({
      appearance: nextAppearance,
      ai: nextAi,
      escalation: nextEscalation,
    });

    const addedDocs: string[] = [];
    for (const d of body.docs ?? []) {
      if (!d.title?.trim() || !d.content?.trim()) continue;
      const saved = store.upsertKnowledgeDoc({
        title: d.title,
        category: d.category || "Docs",
        sourceType: "qa",
        content: d.content,
        featured: d.featured ?? true,
        enabled: true,
      });
      addedDocs.push(saved.id);
    }

    const crawledPages: string[] = [];
    for (const target of body.crawlUrls ?? []) {
      if (!target.url?.trim()) continue;
      const normalized = /^https?:\/\//i.test(target.url)
        ? target.url
        : `https://${target.url}`;
      const pages = await crawlWebsite(normalized, {
        maxPages: Math.min(Math.max(Number(target.maxPages ?? 3), 1), 10),
      });
      for (const page of pages) {
        store.upsertKnowledgeDoc({
          title: page.title,
          category: target.category || "Website",
          sourceType: "url",
          sourceUrl: page.url,
          content: page.content,
          featured: false,
          enabled: true,
        });
        crawledPages.push(page.url);
      }
    }

    const addedProcedures: string[] = [];
    for (const p of body.procedures ?? []) {
      if (!p.name?.trim() || !p.trigger?.trim() || !p.instructions?.trim()) continue;
      addedProcedures.push(store.createProcedure(p).id);
    }

    const addedActions: string[] = [];
    for (const a of body.actions ?? []) {
      if (!a.name?.trim() || !a.description?.trim() || !a.url?.trim()) continue;
      addedActions.push(
        store.upsertCustomAction({
          name: a.name,
          description: a.description,
          method: a.method === "GET" ? "GET" : "POST",
          url: a.url,
          params: a.params ?? [],
        }).id
      );
    }

    const host = (body.hostUrl || new URL(req.url).origin).replace(/\/+$/, "");

    return jsonOk({
      ok: true,
      configured: {
        brandName: nextAppearance.brandName,
        mode: body.mode || "custom",
        emailCollectionMode: nextAppearance.emailCollectionMode,
        provider: nextAi.provider,
        model: nextAi.model,
        addedDocs: addedDocs.length,
        crawledPages: crawledPages.length,
        addedProcedures: addedProcedures.length,
        addedActions: addedActions.length,
      },
      embed: {
        html: `<script src="${host}/widget.js" data-api-base="${host}" async></script>`,
        react: `<ChatWidgetEmbed apiBase="${host}" />`,
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Setup failed", 400);
  }
}
