# AGENTS.md — AI Coding Agent Guide for ChatWidget

This repository is intentionally structured to be **fast and effortless for AI coding agents** (Claude Code, Cursor, Codex, Antigravity, Windsurf) to customize, extend, and embed.

## Architecture Map

| Path | Purpose |
|---|---|
| `chatwidget.config.ts` | Single readable defaults file (brand, colors, starter prompts, system guidance, default procedures). |
| `knowledge/*.md` | Git-tracked Markdown docs auto-indexed into the Knowledge Base & Help Center tab. Supports YAML frontmatter (`title`, `category`, `url`, `featured`). |
| `widget/src/` | Standalone **Shadow DOM** embeddable widget (`index.ts`, `styles.ts`, `markdown.ts`). Compiled to `public/widget.js` via `npm run build:widget`. |
| `components/ChatWidgetEmbed.tsx` | Drop-in React / Next.js wrapper component around `widget.js`. |
| `lib/db/store.ts` | Zero-config embedded SQLite store (`node:sqlite`, stored at `./data/chatwidget.db`). |
| `lib/knowledge/` | `chunker.ts` (heading-aware chunking), `crawler.ts` (URL crawler -> Markdown), `retrieval.ts` (hybrid BM25 + optional vector RRF). |
| `lib/ai/` | `providers.ts` (BYOK adapters: OpenAI, Anthropic, Gemini, OpenRouter, Ollama, Custom), `embeddings.ts` (OpenAI/Gemini/Ollama vector embeddings), `agent.ts` (RAG + Procedures + tool loop + Local Demo Engine). |
| `lib/evals/runner.ts` | Isolated sandbox Eval Test Bench runner (verifies keywords, citations & tool calls without polluting Inbox/Leads). |
| `bin/setup.mjs` | Interactive zero-dependency setup CLI (`npm run setup`). |
| `lib/actions/executor.ts` | Built-in tools (`capture_lead`, `escalate_to_human`, `book_meeting`) + custom HTTP webhook actions. |
| `lib/escalation/notify.ts` | Outbound alerts for escalations & leads (Slack webhook, generic webhook, CarlyEmail). |
| `app/api/` | Public CORS-enabled widget endpoints (`/api/chat`, `/api/widget/*`) and Studio admin endpoints (`/api/settings`, `/api/knowledge/*`, `/api/procedures`, `/api/actions`, `/api/conversations/*`, `/api/leads`, `/api/metrics`). |
| `components/StudioApp.tsx` | Full Studio UI (Playground + X-Ray Debugger, Appearance Customizer, Knowledge Base, Procedures, Actions, Human Handoff Inbox, Leads CRM, BYOK Model Config, Embed & Recipes). |
| `app/demo/page.tsx` | Sample host site running the real `<script src="/widget.js">` Shadow DOM bundle. |

## Common Tasks

### 1. Rebrand & restyle the widget
- Edit `chatwidget.config.ts` for copy, accent gradient, theme, starter prompts, and booking URL.
- Edit CSS variables or rules in `widget/src/styles.ts` for deeper visual customization.
- Run `npm run build:widget` to rebuild `public/widget.js`.

### 2. Add product documentation
- Drop `.md` files into `knowledge/` with optional frontmatter (`title`, `category`, `url`, `featured: true`), then click **Sync /knowledge folder** in Studio (or `POST /api/knowledge/sync`).
- Or crawl live URLs via `POST /api/knowledge/crawl`.

### 3. Add a custom backend tool (e.g., Stripe lookup, order tracking, ticket creation)
- **No-code / Webhook:** Add it via Studio → **Actions & Alerts** (`POST /api/actions`).
- **In-code:** Add a tool schema in `buildAvailableTools()` and a handler branch in `executeToolCall()` inside `lib/actions/executor.ts`.

### 4. Verification commands
- `npm run build:widget` — rebuilds `public/widget.js` (~15ms)
- `npm run typecheck` — strict TypeScript check
- `npm test` — runs `tests/**/*.test.ts` with `tsx --test`
- `npm run build` — builds widget + production Next.js standalone bundle
