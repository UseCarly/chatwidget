# ChatWidget

**The open-source, BYOK alternative to Intercom Fin, Zendesk AI, and Chatbase — built for developers and teams coding with AI.**

Drop a Fin-grade, multi-tab AI support & lead-generation widget onto any website in 60 seconds. Zero Docker Compose jungle, zero per-seat fees, zero `$0.99/resolution` tax, and zero vendor lock-in.

- **Bring Your Own Key (BYOK):** OpenAI, Anthropic Claude, Google Gemini, OpenRouter, Ollama (local), or any OpenAI-compatible API — plus a **Local Demo Mode** that works immediately with zero keys.
- **Intercom Fin-Grade Widget UX:** Multi-tab Shadow DOM widget (**Home** hero + starter prompts, **Messages** with streaming SSE + citations + action cards + feedback, **Help Center** instant doc search). Completely CSS-isolated from your host site (`~36KB` single `widget.js` bundle).
- **Procedures & Guardrails:** Plain-English playbooks that control how the AI qualifies leads, handles refunds, books demos, or hands off to a human.
- **Built-in & Custom Webhook Actions:** Capture leads into a built-in CRM (CSV export), display meeting booking cards, escalate to Slack/webhook/CarlyEmail, or call your own REST APIs mid-chat.
- **Live Human Handoff Inbox:** When the AI escalates (or a visitor asks for a human), reply directly from the Studio Inbox — replies appear live inside the visitor's widget.
- **Proactive Page-Targeting Rules:** Trigger custom lead-gen greeting bubbles on high-intent pages (e.g., `/pricing*` after 6s, `/demo*` after 3s) right inside `widget.js`.
- **Hybrid Vector + BM25 RAG:** Works zero-key with local BM25, or compute vector embeddings via OpenAI (`text-embedding-3-small`), Gemini (`text-embedding-004`), or Ollama (`nomic-embed-text`) with 1-click re-indexing.
- **Built-in Eval Test Bench:** Verify answer accuracy, keywords, citations, and tool calls (`capture_lead`, `escalate_to_human`) in an isolated sandbox before shipping.
- **AI X-Ray Debugger:** Inspect exact retrieved knowledge chunks, retrieval mode (`Hybrid Vector+BM25` vs `BM25`), matched procedures, tool calls, and latency for every message.
- **Interactive Setup Wizard (`npm run setup`):** Zero-dependency CLI that configures your brand, colors, BYOK provider, booking link, and Slack alerts in 20 seconds.
- **Built for AI Coding Agents:** Clean TypeScript, flat `chatwidget.config.ts`, git-tracked `/knowledge/*.md`, plus `AGENTS.md`, `CLAUDE.md`, and `SKILL.md` so Claude Code, Cursor, or Antigravity can customize it in one prompt.

---

## Why ChatWidget?

| | Intercom Fin / Chatbase | Chatwoot / Dify | DIY Chat Bubble | **ChatWidget** |
|---|---|---|---|---|
| **Pricing** | $0.99/resolution + seats | Self-host heavy infra | Free | **MIT Free (BYOK)** |
| **Local Setup** | SaaS only | Docker + Postgres + Redis | Manual | **`npm run dev` (SQLite)** |
| **Multi-Tab Fin UX + Help Center** | Yes | Partial | No | **Yes (Shadow DOM)** |
| **Procedures + Webhook Actions** | Fin only ($$$) | Complex | No | **Yes (built-in)** |
| **Human Handoff Inbox + Leads** | Yes | Yes | No | **Yes (built-in)** |
| **AI-Coder Native (`AGENTS.md`)** | No | No | Manual | **Yes** |

---

## Quick Start (60 Seconds)

Requirements: **Node.js 22.5+** (uses Node's native `node:sqlite` — zero external database or Docker required).

```bash
git clone https://github.com/UseCarly/chatwidget.git
cd chatwidget
npm install
npm run setup   # optional interactive wizard (brand, colors, BYOK key)
npm run dev
```

1. Open **`http://localhost:3000`** for **ChatWidget Studio** (Playground + X-Ray Debugger, Appearance, Knowledge Base, Procedures, Actions, Inbox & Leads).
2. Open **`http://localhost:3000/demo`** to test the real floating `<script src="/widget.js">` Shadow DOM bundle on a live page.
3. Optional: add your OpenAI, Anthropic, Gemini, OpenRouter, or Ollama key in `.env` (see `.env.example`) or inside Studio → **AI Model (BYOK)**.

---

## Embedding on Any Website

### Option 1: Universal `<script>` tag (HTML, Webflow, Shopify, Framer, WordPress)

```html
<script
  src="https://your-chatwidget-host.com/widget.js"
  data-api-base="https://your-chatwidget-host.com"
  async
></script>
```

### Option 2: React / Next.js Component

```tsx
import { ChatWidgetEmbed } from "@/components/ChatWidgetEmbed";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ChatWidgetEmbed
        apiBase="https://your-chatwidget-host.com"
        identify={{ name: "Jane Doe", email: "jane@acme.com", plan: "pro" }}
      />
    </>
  );
}
```

### Programmatic JavaScript API

```js
window.ChatWidget?.open();
window.ChatWidget?.close();
window.ChatWidget?.toggle();
window.ChatWidget?.identify({ name: "Jane", email: "jane@acme.com" });
window.ChatWidget?.ask("How does enterprise pricing work?");
```

---

## Zero-Human Setup for AI Agents (Claude Code, Cursor, ChatGPT, Codex)

Point any AI coding agent at this repo (or `/llms.txt`) and it can configure, train, evaluate, and embed ChatWidget with **zero manual clicks**:

```bash
# 1. Non-interactive CLI setup (supports --mode simple | leadgen | messenger)
npm run cli -- setup \
  --brand "Acme" \
  --color "#2563EB" \
  --mode leadgen \
  --email-capture after_first_message \
  --provider openrouter \
  --model "openai/gpt-4o-mini" \
  --crawl "https://acme.com" \
  --json

# 2. Verify answer quality & tool calls automatically in sandbox
npm run cli -- eval --json

# 3. Print exact embed snippet
npm run cli -- embed --host "https://chat.acme.com" --format html
```

- **Single-Call HTTP Setup:** `POST /api/setup` configures appearance, email capture, BYOK model, docs, website crawl, procedures, and webhook actions in one JSON request.
- **Built-in MCP Server:** Run `npm run mcp` (or add `node /path/to/chatwidget/bin/chatwidget.mjs mcp` to Claude Code / Cursor / Claude Desktop).
- **Machine-Readable Docs:** Served automatically at `/llms.txt`, alongside [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and [`SKILL.md`](./SKILL.md).

---

## Customize with Claude Code, Cursor, or Antigravity

ChatWidget ships with [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and [`SKILL.md`](./SKILL.md). Point your AI coding assistant at this repo and try:

- *"Match ChatWidget's colors, border radius, and copy in `chatwidget.config.ts` and `widget/src/styles.ts` to our landing page, then rebuild `widget.js`."*
- *"Add a `lookup_order_status` tool in `lib/actions/executor.ts` that queries our Shopify/Stripe API."*
- *"Drop our docs into `/knowledge` as Markdown files and add a Procedure for enterprise demos."*

---

## Self-Hosting (Docker / Railway / Fly.io / Render)

ChatWidget ships with a production multi-stage `Dockerfile` and persists its SQLite database in `/app/data/chatwidget.db`:

```bash
docker build -t chatwidget .
docker run -p 3000:3000 \
  -v chatwidget_data:/app/data \
  -e CHATWIDGET_PROVIDER=openai \
  -e OPENAI_API_KEY=sk-... \
  -e CHATWIDGET_ADMIN_TOKEN=your-secret-token \
  chatwidget
```

---

## Development & Tests

```bash
npm run build:widget   # Compile widget/src -> public/widget.js (Shadow DOM IIFE)
npm run typecheck      # Strict TypeScript check
npm test               # Run unit & integration test suite
npm run build          # Full widget + Next.js production build
```

---

## Don't Want to Self-Host?

**ChatWidget** is built and maintained under the MIT license by **[UseCarly](https://github.com/UseCarly)**.

If you'd rather skip hosting, crawling infrastructure, and server maintenance, check out **[CarlyChat](https://carlychat.com)** — our fully managed AI support chatbot platform with automatic website syncing, hosted widgets, and MCP support.

---

## License

MIT © [UseCarly](https://github.com/UseCarly)
