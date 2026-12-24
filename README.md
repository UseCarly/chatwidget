# ChatWidget

**The open-source, BYOK alternative to Intercom Fin, Zendesk AI, and Chatbase — built for developers and teams coding with AI.**

Drop a Fin-grade, 100% customizable AI support & lead-generation widget onto any website in 60 seconds. Zero Docker Compose jungle, zero per-seat fees, zero `$0.99/resolution` tax, and zero vendor lock-in.

![ChatWidget embedded on a SaaS pricing page](./docs/widget-embed.png)

- **Bring Your Own Key (BYOK):** OpenAI, Anthropic Claude, Google Gemini, OpenRouter, Ollama (local), or any OpenAI-compatible API — plus a **Local Demo Mode** that works immediately with zero keys.
- **100% UI Customizability:** Switch in one click between **Simple Chatbot**, **Chatbot + Auto Email Collection**, and **Full Fin Messenger** (Home + Chat + Help Center). Customize every color, font, size, radius, and Shadow DOM CSS — or use the headless `useChatWidget()` React hook for a completely bespoke UI.
- **Zero-Human AI Agent Setup:** Non-interactive CLI (`npm run cli -- setup ... --json`), single-call `POST /api/setup`, built-in stdio MCP server (`npm run mcp`), and `/llms.txt` so Claude Code, Cursor, or ChatGPT can install and verify it with zero manual clicks.
- **Procedures, Actions & Alerts:** Plain-English playbooks for sales, refunds, or escalations; built-in `capture_lead`, `book_meeting`, and `escalate_to_human` tools; custom REST webhooks; Slack & CarlyEmail alerts.
- **Live Human Handoff Inbox & Leads CRM:** Reply directly from Studio Inbox — replies stream right back into the visitor's live widget. Export captured leads to CSV anytime.
- **Hybrid Vector + BM25 RAG & Eval Test Bench:** Crawl URLs, upload files, sync `/knowledge/*.md`, compute OpenAI/Gemini/Ollama vector embeddings, and verify accuracy & tool calls in an isolated sandbox.

### Studio: Customize Everything & Inspect Every Answer

| Visual Customizer & Widget Modes | Live Playground & Retrieval Inspector |
|---|---|
| ![ChatWidget Studio Customizer](./docs/studio-customize.png) | ![ChatWidget Studio Playground & Inspector](./docs/studio-playground.png) |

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
