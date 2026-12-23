---
title: Procedures, Custom Actions & Human Handoff
category: Features
url: https://github.com/UseCarly/chatwidget#features
featured: true
---

# Procedures, Custom Actions & Human Handoff

ChatWidget goes far beyond a basic FAQ bot with three Intercom Fin-inspired capabilities:

## 1. Plain-English Procedures & Guardrails
Write natural-language rules that teach the AI how to handle specific scenarios—like qualifying enterprise leads, handling refund requests, triaging bug reports, or enforcing tone guidelines.

## 2. Built-in & Custom Webhook Actions
The AI agent can call structured tools during a conversation:
- **Lead Capture (`capture_lead`)**: Collects visitor name, email, company, and intent right inside the chat and saves them to the Leads dashboard.
- **Meeting Booking (`book_meeting`)**: Displays a rich booking card linking to your Cal.com, Calendly, or Carly scheduling link.
- **Human Escalation (`escalate_to_human`)**: Summarizes the thread, captures visitor contact details, and routes the conversation to your Inbox, Slack, email, or webhook.
- **Custom Webhook Actions**: Define any HTTP endpoint (e.g., check order status, look up subscription, create a Linear/GitHub issue) and let the AI fetch live data mid-chat.

## 3. Built-in Live Human Inbox
When a conversation is escalated, your team can view the full AI summary and reply directly from the Studio Inbox. Replies appear automatically inside the visitor's open widget.
