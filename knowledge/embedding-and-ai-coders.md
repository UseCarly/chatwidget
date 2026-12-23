---
title: Embedding & Customizing with Claude Code or Cursor
category: Developers
url: https://github.com/UseCarly/chatwidget#embedding
featured: true
---

# Embedding & AI-Assisted Customization

## One-Line Script Embed (Any Website)

Paste this snippet before `</body>` on any HTML, Webflow, Shopify, Framer, or WordPress site:

```html
<script
  src="https://your-chatwidget-host.com/widget.js"
  data-api-base="https://your-chatwidget-host.com"
  async
></script>
```

The widget renders inside an isolated **Shadow DOM**, so your site's CSS (Tailwind, Bootstrap, Webflow styles) will never conflict with the widget—and vice versa.

## JavaScript API

Control the widget programmatically via `window.ChatWidget`:
- `window.ChatWidget.open()` / `.close()` / `.toggle()`
- `window.ChatWidget.identify({ name: "Jane", email: "jane@acme.com", plan: "pro" })`
- `window.ChatWidget.ask("How does pricing work?")`

## Customize with Claude Code, Cursor, or Antigravity

Edit `chatwidget.config.ts` or drop markdown files into `/knowledge`. Check `AGENTS.md` in the repo root for copy-paste AI prompts to restyle the theme, add custom webhook tools, or deploy in minutes.
