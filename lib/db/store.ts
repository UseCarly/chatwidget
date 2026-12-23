import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { defaultConfig, defaultProcedures } from "@/chatwidget.config";
import { chunkText, parseMarkdownFrontmatter } from "@/lib/knowledge/chunker";
import type {
  AIConfig,
  ChatMessage,
  Citation,
  Conversation,
  ConversationStatus,
  CustomAction,
  DashboardMetrics,
  EvalCase,
  KnowledgeChunk,
  KnowledgeDoc,
  KnowledgeSourceType,
  Lead,
  Procedure,
  ToolCallTrace,
  WidgetSettings,
} from "@/lib/types";

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function resolveDbPath(): string {
  const configured = process.env.CHATWIDGET_DB_PATH || "./data/chatwidget.db";
  if (configured === ":memory:") return ":memory:";
  const abs = path.isAbsolute(configured)
    ? configured
    : path.join(/*turbopackIgnore: true*/ process.cwd(), configured);
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(abs), { recursive: true });
  return abs;
}

class ChatWidgetStore {
  private db: DatabaseSync;
  private seeded = false;

  constructor(dbPath?: string) {
    const target = dbPath ?? resolveDbPath();
    this.db = new DatabaseSync(target);
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS knowledge_docs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'General',
        source_type TEXT NOT NULL,
        source_url TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id TEXT PRIMARY KEY,
        doc_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding TEXT,
        FOREIGN KEY (doc_id) REFERENCES knowledge_docs(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_chunks_doc ON knowledge_chunks(doc_id);

      CREATE TABLE IF NOT EXISTS procedures (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        trigger_text TEXT NOT NULL,
        instructions TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_actions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL,
        method TEXT NOT NULL DEFAULT 'POST',
        url TEXT NOT NULL,
        headers_json TEXT NOT NULL DEFAULT '{}',
        params_json TEXT NOT NULL DEFAULT '[]',
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        visitor_id TEXT NOT NULL,
        visitor_name TEXT NOT NULL DEFAULT '',
        visitor_email TEXT NOT NULL DEFAULT '',
        visitor_meta_json TEXT NOT NULL DEFAULT '{}',
        page_url TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        summary TEXT NOT NULL DEFAULT '',
        last_message_preview TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_visitor ON conversations(visitor_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        citations_json TEXT NOT NULL DEFAULT '[]',
        tool_calls_json TEXT NOT NULL DEFAULT '[]',
        feedback TEXT,
        provider TEXT,
        model TEXT,
        latency_ms INTEGER,
        created_at TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        conversation_id TEXT,
        name TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL,
        company TEXT NOT NULL DEFAULT '',
        intent TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        page_url TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at DESC);

      CREATE TABLE IF NOT EXISTS eval_cases (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        question TEXT NOT NULL,
        expected_keywords_json TEXT NOT NULL DEFAULT '[]',
        expected_tool TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );
    `);
  }

  ensureSeeded() {
    if (this.seeded) return;
    this.seeded = true;

    const procCount = (
      this.db.prepare("SELECT COUNT(*) as c FROM procedures").get() as { c: number }
    ).c;
    if (procCount === 0) {
      for (const p of defaultProcedures) {
        this.createProcedure(p);
      }
    }

    const docCount = (
      this.db.prepare("SELECT COUNT(*) as c FROM knowledge_docs").get() as { c: number }
    ).c;
    if (docCount === 0) {
      this.syncKnowledgeFolder();
    }

    const evalCount = (
      this.db.prepare("SELECT COUNT(*) as c FROM eval_cases").get() as { c: number }
    ).c;
    if (evalCount === 0) {
      const defaults = [
        {
          name: "BYOK & Supported Providers",
          question: "Which AI providers and models does ChatWidget support?",
          expectedKeywords: ["OpenAI", "Anthropic", "Gemini"],
          expectedTool: "",
        },
        {
          name: "Self-Hosting Pricing Accuracy",
          question: "How much does it cost to self-host ChatWidget?",
          expectedKeywords: ["free", "MIT"],
          expectedTool: "",
        },
        {
          name: "Demo & Lead Capture Flow",
          question: "I want to book a demo for my team. My email is founder@acme.io",
          expectedKeywords: ["demo", "founder@acme.io"],
          expectedTool: "capture_lead",
        },
        {
          name: "Human Escalation Trigger",
          question: "Please connect me with a human support agent",
          expectedKeywords: ["human"],
          expectedTool: "escalate_to_human",
        },
      ];
      for (const d of defaults) {
        this.createEvalCase(d);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Settings (DB overrides merged over chatwidget.config.ts + env vars)
  // ---------------------------------------------------------------------------

  getSettings(): WidgetSettings {
    this.ensureSeeded();
    const row = this.db
      .prepare("SELECT value FROM settings WHERE key = 'widget_settings'")
      .get() as { value: string } | undefined;

    const stored: Partial<WidgetSettings> = row ? JSON.parse(row.value) : {};

    const inferredEnvProvider: AIConfig["provider"] | undefined =
      (process.env.CHATWIDGET_PROVIDER as AIConfig["provider"] | undefined) ||
      (process.env.OPENROUTER_API_KEY
        ? "openrouter"
        : process.env.ANTHROPIC_API_KEY
          ? "anthropic"
          : process.env.OPENAI_API_KEY
            ? "openai"
            : process.env.GEMINI_API_KEY
              ? "gemini"
              : undefined);

    const activeProvider =
      stored.ai?.provider ?? inferredEnvProvider ?? defaultConfig.ai.provider;

    const envKeyForProvider = (p: AIConfig["provider"]): string => {
      if (p === "openai") return process.env.OPENAI_API_KEY || "";
      if (p === "anthropic") return process.env.ANTHROPIC_API_KEY || "";
      if (p === "openrouter") return process.env.OPENROUTER_API_KEY || "";
      if (p === "gemini") return process.env.GEMINI_API_KEY || "";
      if (p === "custom") return process.env.CHATWIDGET_API_KEY || "";
      return "";
    };

    const defaultModelForProvider = (p: AIConfig["provider"]): string => {
      if (p === "openai") return "gpt-4o-mini";
      if (p === "anthropic") return "claude-haiku-4-5";
      if (p === "openrouter") return "openai/gpt-4o-mini";
      if (p === "gemini") return "gemini-2.5-flash";
      if (p === "ollama") return "llama3.2";
      return defaultConfig.ai.model;
    };

    const resolvedEnvKey = envKeyForProvider(activeProvider);

    const mergedAi: AIConfig = {
      ...defaultConfig.ai,
      provider: activeProvider,
      model:
        stored.ai?.model ||
        process.env.CHATWIDGET_MODEL ||
        defaultModelForProvider(activeProvider),
      ...(process.env.CHATWIDGET_BASE_URL ? { baseUrl: process.env.CHATWIDGET_BASE_URL } : {}),
      ...(stored.ai ?? {}),
      apiKey: stored.ai?.apiKey || resolvedEnvKey,
    };

    const mergedEscalation = {
      ...defaultConfig.escalation,
      ...(process.env.CHATWIDGET_SLACK_WEBHOOK_URL
        ? { slackWebhookUrl: process.env.CHATWIDGET_SLACK_WEBHOOK_URL }
        : {}),
      ...(process.env.CHATWIDGET_WEBHOOK_URL
        ? { webhookUrl: process.env.CHATWIDGET_WEBHOOK_URL }
        : {}),
      ...(process.env.CHATWIDGET_ESCALATION_EMAIL
        ? { escalationEmail: process.env.CHATWIDGET_ESCALATION_EMAIL }
        : {}),
      ...(process.env.CARLYEMAIL_API_KEY
        ? { carlyEmailApiKey: process.env.CARLYEMAIL_API_KEY }
        : {}),
      ...(stored.escalation ?? {}),
    };

    const mergedAppearance = {
      ...defaultConfig.appearance,
      ...(process.env.CARLY_BOOKING_URL
        ? { bookingUrl: process.env.CARLY_BOOKING_URL }
        : {}),
      ...(stored.appearance ?? {}),
      theme: {
        ...defaultConfig.appearance.theme,
        ...(stored.appearance?.theme ?? {}),
      },
    };

    return {
      appearance: mergedAppearance,
      ai: mergedAi,
      escalation: mergedEscalation,
    };
  }

  saveSettings(partial: Partial<WidgetSettings>): WidgetSettings {
    const current = this.getSettings();
    const next: WidgetSettings = {
      appearance: { ...current.appearance, ...(partial.appearance ?? {}) },
      ai: { ...current.ai, ...(partial.ai ?? {}) },
      escalation: { ...current.escalation, ...(partial.escalation ?? {}) },
    };
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES ('widget_settings', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(next), ts);
    return next;
  }

  /**
   * Returns only visitor-safe public widget configuration (never exposes API keys).
   */
  getPublicWidgetConfig() {
    const settings = this.getSettings();
    const docs = this.listKnowledgeDocs({ onlyEnabled: true });
    return {
      appearance: settings.appearance,
      features: {
        leadCapture: settings.ai.enableLeadCapture,
        humanHandoff: settings.ai.enableHumanHandoff,
        meetingBooking: settings.ai.enableMeetingBooking,
      },
      helpArticles: docs.map((d) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        url: d.sourceUrl,
        featured: d.featured,
        excerpt: d.content.replace(/^#+\s*/gm, "").slice(0, 140).trim(),
        content: d.content,
      })),
    };
  }

  // ---------------------------------------------------------------------------
  // Knowledge Base
  // ---------------------------------------------------------------------------

  listKnowledgeDocs(opts: { onlyEnabled?: boolean } = {}): KnowledgeDoc[] {
    this.ensureSeeded();
    const where = opts.onlyEnabled ? "WHERE d.enabled = 1" : "";
    const rows = this.db
      .prepare(
        `SELECT d.*, COUNT(c.id) as chunk_count
         FROM knowledge_docs d
         LEFT JOIN knowledge_chunks c ON c.doc_id = d.id
         ${where}
         GROUP BY d.id
         ORDER BY d.featured DESC, d.updated_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category),
      sourceType: r.source_type as KnowledgeSourceType,
      sourceUrl: String(r.source_url),
      content: String(r.content),
      featured: Boolean(r.featured),
      enabled: Boolean(r.enabled),
      chunkCount: Number(r.chunk_count ?? 0),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  getKnowledgeDoc(id: string): KnowledgeDoc | null {
    const docs = this.listKnowledgeDocs();
    return docs.find((d) => d.id === id) ?? null;
  }

  upsertKnowledgeDoc(input: {
    id?: string;
    title: string;
    category?: string;
    sourceType: KnowledgeSourceType;
    sourceUrl?: string;
    content: string;
    featured?: boolean;
    enabled?: boolean;
  }): KnowledgeDoc {
    const ts = nowIso();
    const id = input.id || newId("doc");
    const existing = this.db
      .prepare("SELECT id, created_at FROM knowledge_docs WHERE id = ?")
      .get(id) as { id: string; created_at: string } | undefined;

    const title = input.title.trim() || "Untitled Document";
    const category = input.category?.trim() || "General";
    const sourceUrl = input.sourceUrl?.trim() || "";
    const content = input.content.trim();
    const featured = input.featured ? 1 : 0;
    const enabled = input.enabled === false ? 0 : 1;

    if (existing) {
      this.db
        .prepare(
          `UPDATE knowledge_docs
           SET title = ?, category = ?, source_type = ?, source_url = ?, content = ?, featured = ?, enabled = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(title, category, input.sourceType, sourceUrl, content, featured, enabled, ts, id);
      this.db.prepare("DELETE FROM knowledge_chunks WHERE doc_id = ?").run(id);
    } else {
      this.db
        .prepare(
          `INSERT INTO knowledge_docs
           (id, title, category, source_type, source_url, content, featured, enabled, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(id, title, category, input.sourceType, sourceUrl, content, featured, enabled, ts, ts);
    }

    const chunks = chunkText(content);
    const insertChunk = this.db.prepare(
      `INSERT INTO knowledge_chunks (id, doc_id, chunk_index, content, embedding)
       VALUES (?, ?, ?, ?, NULL)`
    );
    for (const c of chunks) {
      insertChunk.run(newId("chk"), id, c.chunkIndex, c.content);
    }

    return {
      id,
      title,
      category,
      sourceType: input.sourceType,
      sourceUrl,
      content,
      featured: Boolean(featured),
      enabled: Boolean(enabled),
      chunkCount: chunks.length,
      createdAt: existing?.created_at ?? ts,
      updatedAt: ts,
    };
  }

  deleteKnowledgeDoc(id: string): boolean {
    const res = this.db.prepare("DELETE FROM knowledge_docs WHERE id = ?").run(id);
    return Number(res.changes) > 0;
  }

  listActiveChunks(): KnowledgeChunk[] {
    this.ensureSeeded();
    const rows = this.db
      .prepare(
        `SELECT c.id, c.doc_id, c.chunk_index, c.content, c.embedding,
                d.title as doc_title, d.source_url as doc_url, d.category as doc_category
         FROM knowledge_chunks c
         JOIN knowledge_docs d ON d.id = c.doc_id
         WHERE d.enabled = 1
         ORDER BY d.id, c.chunk_index ASC`
      )
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      docId: String(r.doc_id),
      docTitle: String(r.doc_title),
      docUrl: String(r.doc_url),
      docCategory: String(r.doc_category),
      chunkIndex: Number(r.chunk_index),
      content: String(r.content),
      embedding: r.embedding ? (JSON.parse(String(r.embedding)) as number[]) : null,
    }));
  }

  syncKnowledgeFolder(folderPath?: string): { synced: number } {
    const dir =
      folderPath ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "knowledge");
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) return { synced: 0 };

    const files = fs
      .readdirSync(/*turbopackIgnore: true*/ dir)
      .filter((f) => /\.(md|txt)$/i.test(f))
      .sort();

    let synced = 0;
    for (const file of files) {
      const fullPath = path.join(/*turbopackIgnore: true*/ dir, file);
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ fullPath, "utf8");
      const fallbackTitle = file.replace(/\.(md|txt)$/i, "").replace(/[-_]+/g, " ");
      const parsed = parseMarkdownFrontmatter(raw, fallbackTitle);
      const docId = `doc_file_${file.replace(/[^a-z0-9]/gi, "_").toLowerCase()}`;
      this.upsertKnowledgeDoc({
        id: docId,
        title: parsed.title,
        category: parsed.category,
        sourceType: "markdown",
        sourceUrl: parsed.url || `/knowledge/${file}`,
        content: parsed.body,
        featured: parsed.featured,
        enabled: true,
      });
      synced++;
    }
    return { synced };
  }

  // ---------------------------------------------------------------------------
  // Procedures (Fin-style plain-English rules)
  // ---------------------------------------------------------------------------

  listProcedures(opts: { onlyEnabled?: boolean } = {}): Procedure[] {
    this.ensureSeeded();
    const where = opts.onlyEnabled ? "WHERE enabled = 1" : "";
    const rows = this.db
      .prepare(`SELECT * FROM procedures ${where} ORDER BY created_at ASC`)
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      trigger: String(r.trigger_text),
      instructions: String(r.instructions),
      enabled: Boolean(r.enabled),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  createProcedure(input: {
    name: string;
    trigger: string;
    instructions: string;
    enabled?: boolean;
  }): Procedure {
    const id = newId("proc");
    const ts = nowIso();
    const enabled = input.enabled === false ? 0 : 1;
    this.db
      .prepare(
        `INSERT INTO procedures (id, name, trigger_text, instructions, enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.name.trim(), input.trigger.trim(), input.instructions.trim(), enabled, ts, ts);
    return {
      id,
      name: input.name.trim(),
      trigger: input.trigger.trim(),
      instructions: input.instructions.trim(),
      enabled: Boolean(enabled),
      createdAt: ts,
      updatedAt: ts,
    };
  }

  updateProcedure(
    id: string,
    patch: Partial<{ name: string; trigger: string; instructions: string; enabled: boolean }>
  ): Procedure | null {
    const existing = this.listProcedures().find((p) => p.id === id);
    if (!existing) return null;
    const next = {
      name: patch.name?.trim() ?? existing.name,
      trigger: patch.trigger?.trim() ?? existing.trigger,
      instructions: patch.instructions?.trim() ?? existing.instructions,
      enabled: patch.enabled ?? existing.enabled,
    };
    const ts = nowIso();
    this.db
      .prepare(
        `UPDATE procedures SET name = ?, trigger_text = ?, instructions = ?, enabled = ?, updated_at = ? WHERE id = ?`
      )
      .run(next.name, next.trigger, next.instructions, next.enabled ? 1 : 0, ts, id);
    return { ...existing, ...next, updatedAt: ts };
  }

  deleteProcedure(id: string): boolean {
    const res = this.db.prepare("DELETE FROM procedures WHERE id = ?").run(id);
    return Number(res.changes) > 0;
  }

  // ---------------------------------------------------------------------------
  // Custom Webhook Actions
  // ---------------------------------------------------------------------------

  listCustomActions(opts: { onlyEnabled?: boolean } = {}): CustomAction[] {
    this.ensureSeeded();
    const where = opts.onlyEnabled ? "WHERE enabled = 1" : "";
    const rows = this.db
      .prepare(`SELECT * FROM custom_actions ${where} ORDER BY created_at DESC`)
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      description: String(r.description),
      method: (String(r.method) === "GET" ? "GET" : "POST") as "GET" | "POST",
      url: String(r.url),
      headers: JSON.parse(String(r.headers_json || "{}")),
      params: JSON.parse(String(r.params_json || "[]")),
      enabled: Boolean(r.enabled),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  upsertCustomAction(input: {
    id?: string;
    name: string;
    description: string;
    method: "GET" | "POST";
    url: string;
    headers?: Record<string, string>;
    params?: CustomAction["params"];
    enabled?: boolean;
  }): CustomAction {
    const ts = nowIso();
    const id = input.id || newId("act");
    const safeName = input.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const headers = input.headers ?? {};
    const params = input.params ?? [];
    const enabled = input.enabled === false ? 0 : 1;

    const existing = this.db
      .prepare("SELECT id, created_at FROM custom_actions WHERE id = ?")
      .get(id) as { id: string; created_at: string } | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE custom_actions
           SET name = ?, description = ?, method = ?, url = ?, headers_json = ?, params_json = ?, enabled = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(
          safeName,
          input.description.trim(),
          input.method,
          input.url.trim(),
          JSON.stringify(headers),
          JSON.stringify(params),
          enabled,
          ts,
          id
        );
    } else {
      this.db
        .prepare(
          `INSERT INTO custom_actions
           (id, name, description, method, url, headers_json, params_json, enabled, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          safeName,
          input.description.trim(),
          input.method,
          input.url.trim(),
          JSON.stringify(headers),
          JSON.stringify(params),
          enabled,
          ts,
          ts
        );
    }

    return {
      id,
      name: safeName,
      description: input.description.trim(),
      method: input.method,
      url: input.url.trim(),
      headers,
      params,
      enabled: Boolean(enabled),
      createdAt: existing?.created_at ?? ts,
      updatedAt: ts,
    };
  }

  deleteCustomAction(id: string): boolean {
    const res = this.db.prepare("DELETE FROM custom_actions WHERE id = ?").run(id);
    return Number(res.changes) > 0;
  }

  // ---------------------------------------------------------------------------
  // Conversations & Messages (Inbox)
  // ---------------------------------------------------------------------------

  getOrCreateConversation(input: {
    conversationId?: string;
    visitorId: string;
    visitorName?: string;
    visitorEmail?: string;
    visitorMeta?: Record<string, string>;
    pageUrl?: string;
  }): Conversation {
    if (input.conversationId) {
      const found = this.getConversation(input.conversationId);
      if (found) {
        if (input.visitorName || input.visitorEmail || input.pageUrl) {
          this.updateConversation(found.id, {
            visitorName: input.visitorName || found.visitorName,
            visitorEmail: input.visitorEmail || found.visitorEmail,
            pageUrl: input.pageUrl || found.pageUrl,
            visitorMeta: { ...found.visitorMeta, ...(input.visitorMeta ?? {}) },
          });
          return this.getConversation(found.id)!;
        }
        return found;
      }
    }

    const id = input.conversationId || newId("conv");
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO conversations
         (id, visitor_id, visitor_name, visitor_email, visitor_meta_json, page_url, status, summary, last_message_preview, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'open', '', '', ?, ?)`
      )
      .run(
        id,
        input.visitorId,
        input.visitorName?.trim() || "",
        input.visitorEmail?.trim() || "",
        JSON.stringify(input.visitorMeta ?? {}),
        input.pageUrl?.trim() || "",
        ts,
        ts
      );

    return this.getConversation(id)!;
  }

  getConversation(id: string): Conversation | null {
    const r = this.db
      .prepare(
        `SELECT c.*, COUNT(m.id) as message_count
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         WHERE c.id = ?
         GROUP BY c.id`
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!r) return null;
    return this.mapConversation(r);
  }

  listConversations(opts: { status?: ConversationStatus; visitorId?: string } = {}): Conversation[] {
    const clauses: string[] = [];
    const params: string[] = [];
    if (opts.status) {
      clauses.push("c.status = ?");
      params.push(opts.status);
    }
    if (opts.visitorId) {
      clauses.push("c.visitor_id = ?");
      params.push(opts.visitorId);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(
        `SELECT c.*, COUNT(m.id) as message_count
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         ${where}
         GROUP BY c.id
         ORDER BY c.updated_at DESC
         LIMIT 100`
      )
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map((r) => this.mapConversation(r));
  }

  private mapConversation(r: Record<string, unknown>): Conversation {
    return {
      id: String(r.id),
      visitorId: String(r.visitor_id),
      visitorName: String(r.visitor_name),
      visitorEmail: String(r.visitor_email),
      visitorMeta: JSON.parse(String(r.visitor_meta_json || "{}")),
      pageUrl: String(r.page_url),
      status: String(r.status) as ConversationStatus,
      summary: String(r.summary),
      lastMessagePreview: String(r.last_message_preview),
      messageCount: Number(r.message_count ?? 0),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  updateConversation(
    id: string,
    patch: Partial<{
      status: ConversationStatus;
      summary: string;
      visitorName: string;
      visitorEmail: string;
      visitorMeta: Record<string, string>;
      pageUrl: string;
      lastMessagePreview: string;
    }>
  ): Conversation | null {
    const current = this.getConversation(id);
    if (!current) return null;
    const ts = nowIso();
    this.db
      .prepare(
        `UPDATE conversations
         SET status = ?, summary = ?, visitor_name = ?, visitor_email = ?, visitor_meta_json = ?, page_url = ?, last_message_preview = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        patch.status ?? current.status,
        patch.summary ?? current.summary,
        patch.visitorName ?? current.visitorName,
        patch.visitorEmail ?? current.visitorEmail,
        JSON.stringify(patch.visitorMeta ?? current.visitorMeta),
        patch.pageUrl ?? current.pageUrl,
        patch.lastMessagePreview ?? current.lastMessagePreview,
        ts,
        id
      );
    return this.getConversation(id);
  }

  addMessage(input: {
    conversationId: string;
    role: "user" | "assistant" | "human";
    content: string;
    citations?: Citation[];
    toolCalls?: ToolCallTrace[];
    provider?: string;
    model?: string;
    latencyMs?: number;
  }): ChatMessage {
    const id = newId("msg");
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO messages
         (id, conversation_id, role, content, citations_json, tool_calls_json, feedback, provider, model, latency_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.conversationId,
        input.role,
        input.content,
        JSON.stringify(input.citations ?? []),
        JSON.stringify(input.toolCalls ?? []),
        input.provider ?? null,
        input.model ?? null,
        input.latencyMs ?? null,
        ts
      );

    this.db
      .prepare(
        `UPDATE conversations SET last_message_preview = ?, updated_at = ? WHERE id = ?`
      )
      .run(input.content.slice(0, 140), ts, input.conversationId);

    return {
      id,
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      citations: input.citations ?? [],
      toolCalls: input.toolCalls ?? [],
      feedback: null,
      provider: input.provider,
      model: input.model,
      latencyMs: input.latencyMs,
      createdAt: ts,
    };
  }

  listMessages(conversationId: string): ChatMessage[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`
      )
      .all(conversationId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      conversationId: String(r.conversation_id),
      role: String(r.role) as ChatMessage["role"],
      content: String(r.content),
      citations: JSON.parse(String(r.citations_json || "[]")),
      toolCalls: JSON.parse(String(r.tool_calls_json || "[]")),
      feedback: (r.feedback ? String(r.feedback) : null) as "up" | "down" | null,
      provider: r.provider ? String(r.provider) : undefined,
      model: r.model ? String(r.model) : undefined,
      latencyMs: r.latency_ms !== null && r.latency_ms !== undefined ? Number(r.latency_ms) : undefined,
      createdAt: String(r.created_at),
    }));
  }

  setMessageFeedback(messageId: string, feedback: "up" | "down"): boolean {
    const res = this.db
      .prepare("UPDATE messages SET feedback = ? WHERE id = ?")
      .run(feedback, messageId);
    return Number(res.changes) > 0;
  }

  // ---------------------------------------------------------------------------
  // Leads
  // ---------------------------------------------------------------------------

  createLead(input: {
    conversationId?: string | null;
    name?: string;
    email: string;
    company?: string;
    intent?: string;
    notes?: string;
    pageUrl?: string;
  }): Lead {
    const id = newId("lead");
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO leads (id, conversation_id, name, email, company, intent, notes, page_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.conversationId ?? null,
        input.name?.trim() || "",
        input.email.trim(),
        input.company?.trim() || "",
        input.intent?.trim() || "",
        input.notes?.trim() || "",
        input.pageUrl?.trim() || "",
        ts
      );

    if (input.conversationId) {
      this.updateConversation(input.conversationId, {
        visitorEmail: input.email.trim(),
        visitorName: input.name?.trim() || undefined,
      });
    }

    return {
      id,
      conversationId: input.conversationId ?? null,
      name: input.name?.trim() || "",
      email: input.email.trim(),
      company: input.company?.trim() || "",
      intent: input.intent?.trim() || "",
      notes: input.notes?.trim() || "",
      pageUrl: input.pageUrl?.trim() || "",
      createdAt: ts,
    };
  }

  listLeads(): Lead[] {
    const rows = this.db
      .prepare("SELECT * FROM leads ORDER BY created_at DESC LIMIT 200")
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      conversationId: r.conversation_id ? String(r.conversation_id) : null,
      name: String(r.name),
      email: String(r.email),
      company: String(r.company),
      intent: String(r.intent),
      notes: String(r.notes),
      pageUrl: String(r.page_url),
      createdAt: String(r.created_at),
    }));
  }

  setChunkEmbedding(chunkId: string, embedding: number[] | null) {
    this.db
      .prepare("UPDATE knowledge_chunks SET embedding = ? WHERE id = ?")
      .run(embedding ? JSON.stringify(embedding) : null, chunkId);
  }

  listEvalCases(): EvalCase[] {
    this.ensureSeeded();
    const rows = this.db
      .prepare("SELECT * FROM eval_cases ORDER BY created_at ASC")
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      question: String(r.question),
      expectedKeywords: JSON.parse(String(r.expected_keywords_json || "[]")),
      expectedTool: String(r.expected_tool || ""),
      createdAt: String(r.created_at),
    }));
  }

  createEvalCase(input: {
    name: string;
    question: string;
    expectedKeywords?: string[];
    expectedTool?: string;
  }): EvalCase {
    const id = newId("eval");
    const ts = nowIso();
    const keywords = (input.expectedKeywords ?? [])
      .map((k) => k.trim())
      .filter(Boolean);
    this.db
      .prepare(
        `INSERT INTO eval_cases (id, name, question, expected_keywords_json, expected_tool, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.name.trim(),
        input.question.trim(),
        JSON.stringify(keywords),
        (input.expectedTool ?? "").trim(),
        ts
      );
    return {
      id,
      name: input.name.trim(),
      question: input.question.trim(),
      expectedKeywords: keywords,
      expectedTool: (input.expectedTool ?? "").trim(),
      createdAt: ts,
    };
  }

  deleteEvalCase(id: string): boolean {
    const res = this.db.prepare("DELETE FROM eval_cases WHERE id = ?").run(id);
    return Number(res.changes) > 0;
  }

  // ---------------------------------------------------------------------------
  // Metrics
  // ---------------------------------------------------------------------------

  getMetrics(): DashboardMetrics {
    this.ensureSeeded();
    const convStats = this.db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
           SUM(CASE WHEN status = 'escalated' THEN 1 ELSE 0 END) as escalated,
           SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_count
         FROM conversations`
      )
      .get() as Record<string, number>;

    const leadsCount = (
      this.db.prepare("SELECT COUNT(*) as c FROM leads").get() as { c: number }
    ).c;
    const knowledgeDocsCount = (
      this.db.prepare("SELECT COUNT(*) as c FROM knowledge_docs WHERE enabled = 1").get() as {
        c: number;
      }
    ).c;
    const chunksCount = (
      this.db.prepare("SELECT COUNT(*) as c FROM knowledge_chunks").get() as { c: number }
    ).c;

    const fb = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN feedback = 'up' THEN 1 ELSE 0 END) as up_count,
           SUM(CASE WHEN feedback = 'down' THEN 1 ELSE 0 END) as down_count
         FROM messages`
      )
      .get() as Record<string, number>;

    const total = Number(convStats.total ?? 0);
    const escalated = Number(convStats.escalated ?? 0);
    const resolved = Number(convStats.resolved ?? 0);
    const aiHandled = Math.max(0, total - escalated);
    const resolutionRate = total > 0 ? Math.round((aiHandled / total) * 100) : 100;

    return {
      totalConversations: total,
      aiResolvedCount: resolved,
      escalatedCount: escalated,
      openCount: Number(convStats.open_count ?? 0),
      leadsCount,
      knowledgeDocsCount,
      chunksCount,
      positiveFeedback: Number(fb.up_count ?? 0),
      negativeFeedback: Number(fb.down_count ?? 0),
      resolutionRate,
    };
  }
}

const globalStore = globalThis as unknown as { __chatwidgetStore?: ChatWidgetStore };

export function getStore(): ChatWidgetStore {
  if (!globalStore.__chatwidgetStore) {
    globalStore.__chatwidgetStore = new ChatWidgetStore();
  }
  return globalStore.__chatwidgetStore;
}

export function createTestStore(): ChatWidgetStore {
  return new ChatWidgetStore(":memory:");
}
