import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { getStore } from "../lib/db/store";
import { crawlWebsite } from "../lib/knowledge/crawler";
import { runEvalSuite } from "../lib/evals/runner";
import type { AIProviderId, EmailCollectionMode, WidgetHeaderStyle } from "../lib/types";

function parseArgs(argv: string[]) {
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(token);
    }
  }
  return { command: positional[0] || "help", rest: positional.slice(1), flags };
}

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

function emit(data: unknown, asJson: boolean) {
  if (asJson) {
    console.log(JSON.stringify(data, null, 2));
  } else if (typeof data === "string") {
    console.log(data);
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

async function main() {
  loadEnv();
  const { command, rest, flags } = parseArgs(process.argv.slice(2));
  const asJson = Boolean(flags.json);

  if (command === "help" || flags.help) {
    console.log(`ChatWidget CLI — Zero-human setup for developers & AI agents

Commands:
  setup       Non-interactive configuration (writes SQLite + .env + builds widget.js)
              Flags: --brand, --color, --mode (simple|leadgen|messenger),
                     --email-capture (off|manual|before_chat|after_first_message),
                     --header (light|solid|gradient), --theme (light|dark|auto),
                     --provider (demo|openai|anthropic|openrouter|gemini|ollama),
                     --model, --api-key, --booking-url, --slack-webhook,
                     --crawl <url>, --max-pages <n>, --host <url>, --json
  crawl       Crawl a URL into the knowledge base: chatwidget crawl <url> [--max-pages 5] [--json]
  add-doc     Index a doc/FAQ: chatwidget add-doc --title "..." --file ./faq.md | --content "..." [--json]
  add-proc    Add a Procedure: chatwidget add-proc --name "..." --trigger "..." --instructions "..." [--json]
  eval        Run isolated Eval Test Bench (exit 0 on 100% pass): chatwidget eval [--json]
  embed       Print embed snippet: chatwidget embed [--host https://...] [--format html|react]
  mcp         Start the stdio MCP server for Claude Code / Cursor / ChatGPT MCP
`);
    return;
  }

  const store = getStore();

  if (command === "setup") {
    const current = store.getSettings();
    const mode = typeof flags.mode === "string" ? flags.mode : "";

    const preset =
      mode === "simple"
        ? {
            showHomeTab: false,
            showHelpTab: false,
            emailCollectionMode: "off" as EmailCollectionMode,
            headerStyle: "light" as WidgetHeaderStyle,
            launcherStyle: "circle" as const,
          }
        : mode === "leadgen"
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
          : mode === "messenger"
            ? {
                showHomeTab: true,
                showHelpTab: true,
                emailCollectionMode: "manual" as EmailCollectionMode,
              }
            : {};

    const brandName =
      typeof flags.brand === "string" ? flags.brand : current.appearance.brandName;
    const color =
      typeof flags.color === "string" ? flags.color : current.appearance.accentColor;

    const nextAppearance = {
      ...current.appearance,
      ...preset,
      brandName,
      accentColor: color,
      accentEndColor: color,
      avatarText:
        brandName
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "C",
      ...(typeof flags["email-capture"] === "string"
        ? { emailCollectionMode: flags["email-capture"] as EmailCollectionMode }
        : {}),
      ...(typeof flags.header === "string"
        ? { headerStyle: flags.header as WidgetHeaderStyle }
        : {}),
      ...(typeof flags.theme === "string"
        ? { themeMode: flags.theme as "light" | "dark" | "auto" }
        : {}),
      ...(typeof flags["booking-url"] === "string"
        ? { bookingUrl: flags["booking-url"] }
        : {}),
    };

    const provider =
      typeof flags.provider === "string"
        ? (flags.provider as AIProviderId)
        : current.ai.provider;
    const model =
      typeof flags.model === "string" ? flags.model : current.ai.model;
    const apiKey =
      typeof flags["api-key"] === "string" ? flags["api-key"] : current.ai.apiKey;

    store.saveSettings({
      appearance: nextAppearance,
      ai: { ...current.ai, provider, model, apiKey },
      escalation: {
        ...current.escalation,
        ...(typeof flags["slack-webhook"] === "string"
          ? { slackWebhookUrl: flags["slack-webhook"] }
          : {}),
      },
    });

    // Optional crawl during setup
    let crawled = 0;
    if (typeof flags.crawl === "string" && flags.crawl.trim()) {
      const normalized = /^https?:\/\//i.test(flags.crawl)
        ? flags.crawl
        : `https://${flags.crawl}`;
      const pages = await crawlWebsite(normalized, {
        maxPages: Number(flags["max-pages"] || 3),
      });
      for (const page of pages) {
        store.upsertKnowledgeDoc({
          title: page.title,
          category: "Website",
          sourceType: "url",
          sourceUrl: page.url,
          content: page.content,
          featured: false,
          enabled: true,
        });
        crawled++;
      }
    }

    if (!flags["skip-build"]) {
      execSync("npm run build:widget", { cwd: process.cwd(), stdio: "ignore" });
    }

    const host = (
      typeof flags.host === "string" ? flags.host : "http://localhost:3000"
    ).replace(/\/+$/, "");

    emit(
      {
        ok: true,
        brandName,
        mode: mode || "custom",
        emailCollectionMode: nextAppearance.emailCollectionMode,
        provider,
        model,
        crawledPages: crawled,
        embedHtml: `<script src="${host}/widget.js" data-api-base="${host}" async></script>`,
        embedReact: `<ChatWidgetEmbed apiBase="${host}" />`,
      },
      asJson
    );
    return;
  }

  if (command === "crawl") {
    const rawUrl = rest[0] || String(flags.url || "");
    if (!rawUrl) throw new Error("Provide a URL: chatwidget crawl https://example.com");
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const pages = await crawlWebsite(normalized, {
      maxPages: Number(flags["max-pages"] || 3),
    });
    const docs = pages.map((p) =>
      store.upsertKnowledgeDoc({
        title: p.title,
        category: String(flags.category || "Website"),
        sourceType: "url",
        sourceUrl: p.url,
        content: p.content,
        featured: false,
        enabled: true,
      })
    );
    emit({ ok: true, crawled: docs.length, titles: docs.map((d) => d.title) }, asJson);
    return;
  }

  if (command === "add-doc") {
    const title = String(flags.title || "");
    const content =
      typeof flags.file === "string"
        ? fs.readFileSync(flags.file, "utf8")
        : String(flags.content || "");
    if (!title || !content) {
      throw new Error("Provide --title and either --file or --content");
    }
    const doc = store.upsertKnowledgeDoc({
      title,
      category: String(flags.category || "Docs"),
      sourceType: typeof flags.file === "string" ? "file" : "qa",
      content,
      featured: Boolean(flags.featured),
      enabled: true,
    });
    emit({ ok: true, doc: { id: doc.id, title: doc.title, chunks: doc.chunkCount } }, asJson);
    return;
  }

  if (command === "add-proc") {
    const name = String(flags.name || "");
    const trigger = String(flags.trigger || "");
    const instructions = String(flags.instructions || "");
    if (!name || !trigger || !instructions) {
      throw new Error("Provide --name, --trigger, and --instructions");
    }
    const proc = store.createProcedure({ name, trigger, instructions, enabled: true });
    emit({ ok: true, procedure: proc }, asJson);
    return;
  }

  if (command === "eval") {
    const cases = store.listEvalCases();
    const report = await runEvalSuite(store, cases);
    emit(report, asJson);
    if (report.failed > 0) process.exitCode = 1;
    return;
  }

  if (command === "embed") {
    const host = (
      typeof flags.host === "string" ? flags.host : "http://localhost:3000"
    ).replace(/\/+$/, "");
    const format = String(flags.format || "html");
    const snippet =
      format === "react" || format === "nextjs"
        ? `import { ChatWidgetEmbed } from "@/components/ChatWidgetEmbed";\n\n<ChatWidgetEmbed apiBase="${host}" />`
        : `<script src="${host}/widget.js" data-api-base="${host}" async></script>`;
    emit(asJson ? { host, format, snippet } : snippet, asJson);
    return;
  }

  throw new Error(`Unknown command "${command}". Run with --help for usage.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
