import test from "node:test";
import assert from "node:assert/strict";
import { chunkText, parseMarkdownFrontmatter } from "../lib/knowledge/chunker";
import { htmlToMarkdown } from "../lib/knowledge/crawler";
import { retrieveChunks } from "../lib/knowledge/retrieval";
import { createTestStore } from "../lib/db/store";
import { runAgent } from "../lib/ai/agent";
import { runEvalSuite } from "../lib/evals/runner";
import { resolveEmbeddingConfig } from "../lib/ai/embeddings";
import { renderMarkdownHtml } from "../lib/markdown";

test("parseMarkdownFrontmatter extracts metadata and body", () => {
  const raw = `---
title: Billing FAQ
category: Billing
url: https://example.com/billing
featured: true
---

# Billing FAQ

We offer a 14-day refund window.`;

  const parsed = parseMarkdownFrontmatter(raw, "fallback");
  assert.equal(parsed.title, "Billing FAQ");
  assert.equal(parsed.category, "Billing");
  assert.equal(parsed.url, "https://example.com/billing");
  assert.equal(parsed.featured, true);
  assert.match(parsed.body, /14-day refund window/);
});

test("chunkText splits heading-structured markdown cleanly", () => {
  const longText = [
    "# Overview",
    "Intro paragraph about ChatWidget.",
    "## Pricing",
    "Self-hosting is completely free under MIT license. ".repeat(25),
    "## Security",
    "All secrets stay server-side. ".repeat(20),
  ].join("\n\n");

  const chunks = chunkText(longText, { maxChars: 500, overlapChars: 60 });
  assert.ok(chunks.length >= 3, `expected >= 3 chunks, got ${chunks.length}`);
  assert.equal(chunks[0].chunkIndex, 0);
});

test("htmlToMarkdown strips nav/scripts and extracts title + links", () => {
  const html = `
    <html>
      <head><title>Acme Docs</title><style>.x{color:red}</style></head>
      <body>
        <nav><a href="/nav">Ignore Nav</a></nav>
        <main>
          <h1>API Reference</h1>
          <p>Authenticate with a Bearer token.</p>
          <a href="/guides/quickstart">Quickstart</a>
          <a href="https://external.example.com">External</a>
        </main>
        <script>console.log("ignore")</script>
      </body>
    </html>
  `;

  const page = htmlToMarkdown(html, "https://docs.acme.io/api");
  assert.equal(page.title, "Acme Docs");
  assert.match(page.content, /# API Reference/);
  assert.match(page.content, /Bearer token/);
  assert.doesNotMatch(page.content, /console\.log/);
  assert.ok(page.links.includes("https://docs.acme.io/guides/quickstart"));
  assert.ok(!page.links.includes("https://external.example.com/"));
});

test("hybrid retrieval ranks relevant docs first", () => {
  const store = createTestStore();
  store.upsertKnowledgeDoc({
    title: "SSO & Enterprise Security",
    category: "Security",
    sourceType: "qa",
    content: "We support SAML 2.0, Okta SSO, SOC 2 Type II compliance, and audit logs.",
  });
  store.upsertKnowledgeDoc({
    title: "Dark Mode Theme",
    category: "Design",
    sourceType: "qa",
    content: "Switch between light, dark, and auto system theme modes in Appearance.",
  });

  const chunks = store.listActiveChunks();
  const hits = retrieveChunks("Do you support SAML Okta SSO?", chunks, { topK: 3 });
  assert.ok(hits.length > 0);
  assert.equal(hits[0].docTitle, "SSO & Enterprise Security");
});

test("agent runs grounded RAG, lead capture, demo booking, and human escalation in demo mode", async () => {
  const store = createTestStore();
  store.upsertKnowledgeDoc({
    title: "Pricing Guide",
    category: "Pricing",
    sourceType: "qa",
    content: "Self-hosting ChatWidget is $0/month under MIT license with BYOK.",
  });

  const conv = store.getOrCreateConversation({
    visitorId: "vis_test_1",
    pageUrl: "https://example.com/pricing",
  });

  // 1. Grounded knowledge question
  const r1 = await runAgent({
    store,
    conversationId: conv.id,
    userMessage: "What is the pricing for self-hosting?",
    pageUrl: "https://example.com/pricing",
  });
  assert.match(r1.reply, /\$0\/month|MIT/i);
  assert.ok(r1.citations.length >= 1);
  assert.equal(r1.xray.mode, "demo");

  // 2. Demo request + email captures lead AND surfaces booking card
  const r2 = await runAgent({
    store,
    conversationId: conv.id,
    userMessage: "I want to book a demo for my team. Email me at founder@acme.io",
    pageUrl: "https://example.com/pricing",
  });
  const toolNames = r2.toolCalls.map((t) => t.name);
  assert.ok(toolNames.includes("capture_lead"));
  assert.ok(toolNames.includes("book_meeting"));
  const leads = store.listLeads();
  assert.equal(leads.length, 1);
  assert.equal(leads[0].email, "founder@acme.io");

  // 3. Human handoff escalates conversation
  const r3 = await runAgent({
    store,
    conversationId: conv.id,
    userMessage: "Please let me talk to a human agent",
    pageUrl: "https://example.com/pricing",
  });
  assert.ok(r3.toolCalls.some((t) => t.name === "escalate_to_human"));
  const updated = store.getConversation(conv.id);
  assert.equal(updated?.status, "escalated");

  // 4. Metrics reflect captured lead and escalation
  const metrics = store.getMetrics();
  assert.equal(metrics.leadsCount, 1);
  assert.equal(metrics.escalatedCount, 1);
});

test("hybrid RRF retrieval boosts matching vector embeddings", () => {
  const store = createTestStore();
  const d1 = store.upsertKnowledgeDoc({
    title: "Cancellation Policy",
    category: "Billing",
    sourceType: "qa",
    content: "Manage your subscription anytime from workspace settings.",
  });
  const d2 = store.upsertKnowledgeDoc({
    title: "API Rate Limits",
    category: "Developers",
    sourceType: "qa",
    content: "Standard accounts allow 120 requests per minute.",
  });

  const chunks = store.listActiveChunks();
  const c1 = chunks.find((c) => c.docId === d1.id)!;
  const c2 = chunks.find((c) => c.docId === d2.id)!;
  store.setChunkEmbedding(c1.id, [1, 0, 0]);
  store.setChunkEmbedding(c2.id, [0, 1, 0]);

  const refreshed = store.listActiveChunks();
  const hits = retrieveChunks("how do I end my plan", refreshed, {
    topK: 2,
    queryEmbedding: [0.98, 0.05, 0],
  });
  assert.equal(hits[0].docId, d1.id);
});

test("eval suite runs in isolated sandbox without polluting real inbox or leads", async () => {
  const store = createTestStore();
  store.ensureSeeded();
  const beforeLeads = store.listLeads().length;
  const beforeConvs = store.listConversations().length;

  const cases = store.listEvalCases();
  assert.ok(cases.length >= 4);

  const report = await runEvalSuite(store, cases);
  assert.equal(report.results.length, cases.length);
  assert.equal(report.passed, cases.length, JSON.stringify(report.results, null, 2));
  assert.equal(report.passRate, 100);

  // Confirm zero pollution of real store
  assert.equal(store.listLeads().length, beforeLeads);
  assert.equal(store.listConversations().length, beforeConvs);
});

test("resolveEmbeddingConfig selects local when no keys exist and openai when configured", () => {
  const localCfg = resolveEmbeddingConfig({
    provider: "demo",
    model: "demo-hybrid-rag",
    embeddingProvider: "local",
    temperature: 0.2,
    maxTokens: 500,
    baseUrl: "",
    apiKey: "",
    systemGuidance: "",
    fallbackMessage: "",
    strictGrounding: true,
    enableLeadCapture: true,
    enableHumanHandoff: true,
    enableMeetingBooking: true,
  });
  assert.equal(localCfg.provider, "local");

  const openaiCfg = resolveEmbeddingConfig({
    provider: "openai",
    model: "gpt-4o-mini",
    embeddingProvider: "auto",
    temperature: 0.2,
    maxTokens: 500,
    baseUrl: "",
    apiKey: "sk-test-key",
    systemGuidance: "",
    fallbackMessage: "",
    strictGrounding: true,
    enableLeadCapture: true,
    enableHumanHandoff: true,
    enableMeetingBooking: true,
  });
  assert.equal(openaiCfg.provider, "openai");
  assert.equal(openaiCfg.model, "text-embedding-3-small");
});

test("renderMarkdownHtml renders nested bold links and lists without raw asterisks", () => {
  const input = [
    "Hi Alex!",
    "",
    "**[Schedule Your Enterprise Setup Demo](https://carlychat.com)**",
    "",
    "[**Book Your Demo**](https://carlychat.com)",
    "",
    "1. **Pricing**: Free under MIT",
    "- **BYOK**: OpenAI, Claude, OpenRouter",
  ].join("\n");

  const html = renderMarkdownHtml(input);
  assert.doesNotMatch(html, /\*\*/);
  assert.doesNotMatch(html, /\[Schedule Your/);
  assert.match(html, /<strong><a href="https:\/\/carlychat\.com"[^>]*>Schedule Your Enterprise Setup Demo<\/a><\/strong>/);
  assert.match(html, /<a href="https:\/\/carlychat\.com"[^>]*><strong>Book Your Demo<\/strong><\/a>/);
  assert.match(html, /<ol class="cw-ol">/);
  assert.match(html, /<ul class="cw-ul">/);
});
