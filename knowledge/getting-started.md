---
title: Getting Started with ChatWidget
category: Getting Started
url: https://github.com/UseCarly/chatwidget#quick-start
featured: true
---

# Getting Started with ChatWidget

ChatWidget is an open-source, bring-your-own-key (BYOK) AI customer support and lead-generation chat widget built for developers and teams using AI coding tools.

## Quick Setup

1. Clone the repository and run `npm install && npm run dev`.
2. Open the Studio at `http://localhost:3000` to customize your branding, upload docs or crawl your website, and configure your LLM provider.
3. Paste the single `<script>` tag onto any website (Next.js, Webflow, Shopify, Framer, WordPress, or plain HTML).

## Supported AI Providers (BYOK)

You can connect your own API key from:
- **OpenAI** (`gpt-4o-mini`, `gpt-4o`, `gpt-4.1`)
- **Anthropic** (`claude-sonnet-4-5`, `claude-haiku-4-5`)
- **Google Gemini** (`gemini-2.5-flash`, `gemini-2.5-pro`)
- **OpenRouter** (hundreds of models via one key)
- **Ollama / Custom OpenAI-compatible** (run 100% locally or via Groq, DeepSeek, Together)

If no API key is configured, ChatWidget runs in **Local Demo Mode** using built-in hybrid BM25 retrieval so you can test the full experience immediately.
