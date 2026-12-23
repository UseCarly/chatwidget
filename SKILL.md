---
name: chatwidget
description: Install, customize, and embed ChatWidget — an open-source, BYOK, Intercom Fin-grade AI support & lead-gen chat widget with Shadow DOM isolation, RAG knowledge base, procedures, actions, and human handoff inbox.
---

# ChatWidget Agent Skill

Use this skill when the user wants to add a customizable, self-hosted, bring-your-own-key AI chat / customer support / lead-gen widget to their website.

## Steps (Zero-Human Agent Flow)

1. **Install**
   - Clone `https://github.com/UseCarly/chatwidget` (or work directly inside this repo) and run `npm install`.

2. **Configure in 1 Non-Interactive Command**
   ```bash
   npm run cli -- setup \
     --brand "Acme" \
     --color "#2563EB" \
     --mode leadgen \
     --email-capture after_first_message \
     --provider openrouter \
     --model "openai/gpt-4o-mini" \
     --crawl "https://acme.com" \
     --json
   ```
   - Modes: `simple` (pure chat-only widget), `leadgen` (chat + auto email collection), `messenger` (Home + Chat + Help Center).
   - Or call `POST /api/setup` with a single JSON payload when the server is running, or attach the built-in MCP server via `npm run mcp`.

3. **Verify Automatically**
   ```bash
   npm run cli -- eval --json
   ```

4. **Embed on the User's Website**
   - Run `npm run cli -- embed --host "https://YOUR_HOST" --format html` (or `--format react`).
   - For any HTML / Webflow / Shopify / Framer / WordPress site, add before `</body>`:
     ```html
     <script src="https://YOUR_CHATWIDGET_HOST/widget.js" data-api-base="https://YOUR_CHATWIDGET_HOST" async></script>
     ```
   - For React / Next.js apps, use `components/ChatWidgetEmbed.tsx` and optionally pass `identify={{ name, email }}`.
   - Full machine-readable reference is also served at `/llms.txt`.
