import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { getStore } from "../lib/db/store";
import { crawlWebsite } from "../lib/knowledge/crawler";
import { runEvalSuite } from "../lib/evals/runner";
import type { AIProviderId, EmailCollectionMode, WidgetHeaderStyle } from "../lib/types";

// Load .env silently
const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const TOOLS = [
  {
    name: "configure_widget",
    description:
      "Configure ChatWidget branding, widget mode (simple chatbot, leadgen with auto email capture, or full Fin messenger), colors, and BYOK AI provider.",
    inputSchema: {
      type: "object",
      properties: {
        brandName: { type: "string" },
        accentColor: { type: "string", description: "Hex color like #2563EB" },
        mode: { type: "string", enum: ["simple", "leadgen", "messenger"] },
        emailCollectionMode: {
          type: "string",
          enum: ["off", "manual", "before_chat", "after_first_message"],
        },
        headerStyle: { type: "string", enum: ["light", "solid", "gradient"] },
        provider: {
          type: "string",
          enum: ["demo", "openai", "anthropic", "openrouter", "gemini", "ollama"],
        },
        model: { type: "string" },
        bookingUrl: { type: "string" },
      },
    },
  },
  {
    name: "crawl_website",
    description: "Crawl a website URL and index its pages into the ChatWidget knowledge base.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string" },
        maxPages: { type: "number" },
      },
      required: ["url"],
    },
  },
  {
    name: "add_knowledge_doc",
    description: "Add or update a Markdown article or FAQ in the knowledge base.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        content: { type: "string" },
        category: { type: "string" },
        featured: { type: "boolean" },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "add_procedure",
    description: "Add a Fin-style plain-English procedure for handling sales, refunds, or escalations.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        trigger: { type: "string" },
        instructions: { type: "string" },
      },
      required: ["name", "trigger", "instructions"],
    },
  },
  {
    name: "run_evals",
    description: "Run the isolated Eval Test Bench to verify answer accuracy and tool calling.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_embed_code",
    description: "Return the HTML <script> tag and React component embed snippets for a host URL.",
    inputSchema: {
      type: "object",
      properties: {
        hostUrl: { type: "string", description: "Hosted ChatWidget origin URL" },
      },
    },
  },
  {
    name: "list_leads",
    description: "List captured leads from the ChatWidget Leads CRM.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_conversations",
    description: "List recent visitor conversations and escalations from the Inbox.",
    inputSchema: { type: "object", properties: {} },
  },
];

async function handleToolCall(name: string, args: Record<string, unknown>) {
  const store = getStore();

  if (name === "configure_widget") {
    const current = store.getSettings();
    const mode = String(args.mode || "");
    const preset =
      mode === "simple"
        ? {
            showHomeTab: false,
            showHelpTab: false,
            emailCollectionMode: "off" as EmailCollectionMode,
            headerStyle: "light" as WidgetHeaderStyle,
          }
        : mode === "leadgen"
          ? {
              showHomeTab: false,
              showHelpTab: false,
              emailCollectionMode: "after_first_message" as EmailCollectionMode,
              collectName: true,
              allowSkipEmail: true,
            }
          : mode === "messenger"
            ? {
                showHomeTab: true,
                showHelpTab: true,
                emailCollectionMode: "manual" as EmailCollectionMode,
              }
            : {};

    const updated = store.saveSettings({
      appearance: {
        ...current.appearance,
        ...preset,
        ...(args.brandName ? { brandName: String(args.brandName) } : {}),
        ...(args.accentColor
          ? { accentColor: String(args.accentColor), accentEndColor: String(args.accentColor) }
          : {}),
        ...(args.emailCollectionMode
          ? { emailCollectionMode: args.emailCollectionMode as EmailCollectionMode }
          : {}),
        ...(args.headerStyle ? { headerStyle: args.headerStyle as WidgetHeaderStyle } : {}),
        ...(args.bookingUrl ? { bookingUrl: String(args.bookingUrl) } : {}),
      },
      ai: {
        ...current.ai,
        ...(args.provider ? { provider: args.provider as AIProviderId } : {}),
        ...(args.model ? { model: String(args.model) } : {}),
      },
    });
    return {
      ok: true,
      brandName: updated.appearance.brandName,
      emailCollectionMode: updated.appearance.emailCollectionMode,
      showHomeTab: updated.appearance.showHomeTab,
      showHelpTab: updated.appearance.showHelpTab,
      provider: updated.ai.provider,
      model: updated.ai.model,
    };
  }

  if (name === "crawl_website") {
    const raw = String(args.url || "");
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const pages = await crawlWebsite(normalized, { maxPages: Number(args.maxPages ?? 3) });
    for (const p of pages) {
      store.upsertKnowledgeDoc({
        title: p.title,
        category: "Website",
        sourceType: "url",
        sourceUrl: p.url,
        content: p.content,
        featured: false,
        enabled: true,
      });
    }
    return { ok: true, crawled: pages.length, pages: pages.map((p) => p.url) };
  }

  if (name === "add_knowledge_doc") {
    const doc = store.upsertKnowledgeDoc({
      title: String(args.title || ""),
      content: String(args.content || ""),
      category: String(args.category || "Docs"),
      sourceType: "qa",
      featured: Boolean(args.featured ?? true),
      enabled: true,
    });
    return { ok: true, id: doc.id, title: doc.title, chunks: doc.chunkCount };
  }

  if (name === "add_procedure") {
    const proc = store.createProcedure({
      name: String(args.name || ""),
      trigger: String(args.trigger || ""),
      instructions: String(args.instructions || ""),
      enabled: true,
    });
    return { ok: true, procedure: proc };
  }

  if (name === "run_evals") {
    return runEvalSuite(store, store.listEvalCases());
  }

  if (name === "get_embed_code") {
    const host = String(args.hostUrl || "http://localhost:3000").replace(/\/+$/, "");
    return {
      html: `<script src="${host}/widget.js" data-api-base="${host}" async></script>`,
      react: `<ChatWidgetEmbed apiBase="${host}" />`,
    };
  }

  if (name === "list_leads") {
    return { leads: store.listLeads() };
  }

  if (name === "list_conversations") {
    return { conversations: store.listConversations() };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function send(msg: Record<string, unknown>) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req: { id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  try {
    if (req.method === "initialize") {
      send({
        jsonrpc: "2.0",
        id: req.id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "chatwidget", version: "0.1.0" },
        },
      });
    } else if (req.method === "notifications/initialized") {
      return;
    } else if (req.method === "tools/list") {
      send({ jsonrpc: "2.0", id: req.id, result: { tools: TOOLS } });
    } else if (req.method === "tools/call") {
      const toolName = String(req.params?.name || "");
      const toolArgs = (req.params?.arguments ?? {}) as Record<string, unknown>;
      const output = await handleToolCall(toolName, toolArgs);
      send({
        jsonrpc: "2.0",
        id: req.id,
        result: { content: [{ type: "text", text: JSON.stringify(output, null, 2) }] },
      });
    } else if (req.id !== undefined) {
      send({
        jsonrpc: "2.0",
        id: req.id,
        error: { code: -32601, message: `Method not found: ${req.method}` },
      });
    }
  } catch (err) {
    if (req.id !== undefined) {
      send({
        jsonrpc: "2.0",
        id: req.id,
        error: {
          code: -32000,
          message: err instanceof Error ? err.message : "Tool execution failed",
        },
      });
    }
  }
});
