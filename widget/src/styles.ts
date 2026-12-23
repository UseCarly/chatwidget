export const WIDGET_CSS = `
:host {
  all: initial;
  --cw-font: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-family: var(--cw-font);
  --cw-accent: #2563EB;
  --cw-accent-end: #1D4ED8;
  --cw-width: 392px;
  --cw-height: 600px;
  --cw-radius: 16px;
  --cw-bubble-radius: 14px;
  --cw-bg: #ffffff;
  --cw-surface: #fafafa;
  --cw-surface-hover: #f4f4f5;
  --cw-border: #ececec;
  --cw-text: #0a0a0a;
  --cw-body: #444444;
  --cw-muted: #71717a;
  --cw-user-bg: #2563EB;
  --cw-user-text: #ffffff;
  --cw-bubble-ai: #f4f4f5;
  --cw-bubble-ai-text: #111827;
  --cw-launcher-bg: #2563EB;
  --cw-launcher-text: #ffffff;
  --cw-shadow: 0 20px 50px -12px rgba(10, 10, 10, 0.16), 0 0 0 1px rgba(10, 10, 10, 0.06);
}

.cw-root.cw-dark {
  --cw-bg: #0f1115;
  --cw-surface: #161920;
  --cw-surface-hover: #1e222c;
  --cw-border: rgba(255, 255, 255, 0.09);
  --cw-text: #fafafa;
  --cw-body: #d4d4d8;
  --cw-muted: #9ca3af;
  --cw-bubble-ai: #1b1f27;
  --cw-bubble-ai-text: #f4f4f5;
  --cw-shadow: 0 24px 60px -12px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255,255,255,0.08);
}

* { box-sizing: border-box; }

.cw-root {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 2147483640;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
  color: var(--cw-text);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

.cw-root.cw-left {
  right: auto;
  left: 20px;
  align-items: flex-start;
}

.cw-proactive {
  background: var(--cw-bg);
  color: var(--cw-text);
  border: 1px solid var(--cw-border);
  box-shadow: 0 10px 28px -8px rgba(10, 10, 10, 0.14);
  border-radius: 14px;
  padding: 10px 14px;
  max-width: 268px;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  animation: cwFadeUp 0.22s ease;
}

.cw-proactive-close {
  border: none;
  background: transparent;
  color: var(--cw-muted);
  cursor: pointer;
  padding: 2px;
  font-size: 15px;
  line-height: 1;
}

.cw-launcher {
  border: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--cw-launcher-text);
  background: var(--cw-launcher-bg);
  box-shadow: 0 10px 26px -6px rgba(10, 10, 10, 0.24), 0 2px 6px rgba(0,0,0,0.08);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
  font-weight: 600;
  font-size: 14px;
  letter-spacing: -0.01em;
  font-family: inherit;
}

.cw-launcher.cw-grad {
  background: linear-gradient(135deg, var(--cw-accent), var(--cw-accent-end));
}

.cw-launcher.cw-pill {
  height: 48px;
  padding: 0 18px;
  border-radius: 999px;
}

.cw-launcher.cw-circle {
  width: 54px;
  height: 54px;
  border-radius: 999px;
  padding: 0;
}

.cw-launcher:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px -6px rgba(10, 10, 10, 0.32);
}

.cw-panel {
  width: var(--cw-width);
  max-width: calc(100vw - 24px);
  height: var(--cw-height);
  max-height: calc(100vh - 104px);
  background: var(--cw-bg);
  border-radius: var(--cw-radius);
  box-shadow: var(--cw-shadow);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: cwPop 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: bottom right;
}

.cw-root.cw-left .cw-panel { transform-origin: bottom left; }

@keyframes cwPop {
  from { opacity: 0; transform: translateY(10px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes cwFadeUp {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Home Hero */
.cw-hero {
  padding: 20px 20px 22px;
  border-bottom: 1px solid var(--cw-border);
  background: var(--cw-bg);
  color: var(--cw-text);
}

.cw-hero.cw-hero-solid {
  background: var(--cw-accent);
  color: #ffffff;
  border-bottom-color: transparent;
}

.cw-hero.cw-hero-gradient {
  background: linear-gradient(135deg, var(--cw-accent), var(--cw-accent-end));
  color: #ffffff;
  border-bottom-color: transparent;
}

.cw-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}

.cw-brand-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cw-logo {
  height: 24px;
  max-width: 110px;
  object-fit: contain;
  display: block;
}

.cw-close-btn {
  border: 1px solid var(--cw-border);
  background: transparent;
  color: var(--cw-muted);
  width: 30px;
  height: 30px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.cw-close-btn:hover { background: var(--cw-surface-hover); color: var(--cw-text); }

.cw-hero-solid .cw-close-btn,
.cw-hero-gradient .cw-close-btn {
  border-color: rgba(255,255,255,0.22);
  color: #ffffff;
}

.cw-hero-solid .cw-close-btn:hover,
.cw-hero-gradient .cw-close-btn:hover {
  background: rgba(255,255,255,0.16);
}

.cw-hero-title {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.025em;
  margin: 0 0 4px;
}

.cw-hero-sub {
  font-size: 13.5px;
  color: var(--cw-muted);
  margin: 0;
}

.cw-hero-solid .cw-hero-sub,
.cw-hero-gradient .cw-hero-sub {
  color: rgba(255,255,255,0.85);
}

.cw-status {
  margin-top: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--cw-muted);
}

.cw-hero-solid .cw-status,
.cw-hero-gradient .cw-status {
  color: rgba(255,255,255,0.9);
}

.cw-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #10b981;
}

/* Body */
.cw-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cw-card {
  background: var(--cw-bg);
  border: 1px solid var(--cw-border);
  border-radius: 12px;
  padding: 13px 14px;
  transition: background 0.14s, border-color 0.14s;
}

.cw-card-btn {
  width: 100%;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--cw-text);
  font-family: inherit;
}

.cw-card-btn:hover {
  background: var(--cw-surface);
  border-color: rgba(37, 99, 235, 0.35);
}

.cw-card-title { font-weight: 600; font-size: 13.5px; color: var(--cw-text); }
.cw-card-sub { font-size: 12px; color: var(--cw-muted); margin-top: 2px; }

.cw-section-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--cw-muted);
  margin: 6px 2px -2px;
}

.cw-chips { display: flex; flex-wrap: wrap; gap: 6px; }

.cw-chip {
  border: 1px solid var(--cw-border);
  background: var(--cw-bg);
  color: var(--cw-text);
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.14s, border-color 0.14s;
}

.cw-chip:hover {
  background: var(--cw-surface);
  border-color: var(--cw-accent);
  color: var(--cw-accent);
}

/* Header */
.cw-header {
  padding: 12px 16px;
  border-bottom: 1px solid var(--cw-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: var(--cw-bg);
  color: var(--cw-text);
}

.cw-header.cw-header-solid {
  background: var(--cw-accent);
  color: #ffffff;
  border-bottom-color: transparent;
}

.cw-header.cw-header-gradient {
  background: linear-gradient(135deg, var(--cw-accent), var(--cw-accent-end));
  color: #ffffff;
  border-bottom-color: transparent;
}

.cw-header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.cw-header-title { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cw-header-sub { font-size: 11.5px; color: var(--cw-muted); }
.cw-header-solid .cw-header-sub,
.cw-header-gradient .cw-header-sub { color: rgba(255,255,255,0.82); }

.cw-icon-btn {
  border: 1px solid var(--cw-border);
  background: transparent;
  color: var(--cw-muted);
  width: 29px;
  height: 29px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}

.cw-icon-btn:hover { background: var(--cw-surface-hover); color: var(--cw-text); }

.cw-header-solid .cw-icon-btn,
.cw-header-gradient .cw-icon-btn {
  border-color: rgba(255,255,255,0.22);
  color: #ffffff;
}

/* Messages */
.cw-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cw-msg-wrap {
  display: flex;
  flex-direction: column;
  max-width: 86%;
  gap: 5px;
}

.cw-msg-wrap.cw-user { align-self: flex-end; align-items: flex-end; }
.cw-msg-wrap.cw-ai,
.cw-msg-wrap.cw-human { align-self: flex-start; align-items: flex-start; }

.cw-role-tag {
  font-size: 11px;
  font-weight: 500;
  color: var(--cw-muted);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cw-human-badge {
  background: #ecfdf5;
  color: #047857;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
}

.cw-bubble {
  padding: 10px 13px;
  border-radius: var(--cw-bubble-radius);
  font-size: 13.5px;
  line-height: 1.55;
  word-wrap: break-word;
}

.cw-user .cw-bubble {
  background: var(--cw-user-bg);
  color: var(--cw-user-text);
  border-bottom-right-radius: 4px;
}

.cw-ai .cw-bubble,
.cw-human .cw-bubble {
  background: var(--cw-bubble-ai);
  color: var(--cw-bubble-ai-text);
  border-bottom-left-radius: 4px;
}

.cw-human .cw-bubble {
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.cw-p { margin: 0 0 7px; }
.cw-p:last-child { margin-bottom: 0; }
.cw-h { font-weight: 650; margin: 6px 0 4px; font-size: 13.5px; }
.cw-ul, .cw-ol { margin: 4px 0 7px; padding-left: 18px; }
.cw-ul li, .cw-ol li { margin-bottom: 3px; }
.cw-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  background: rgba(10, 10, 10, 0.06);
  padding: 1px 5px;
  border-radius: 5px;
}
.cw-pre {
  background: #111827;
  color: #f3f4f6;
  padding: 10px;
  border-radius: 9px;
  overflow-x: auto;
  font-size: 11.5px;
  margin: 6px 0;
}
.cw-quote {
  margin: 6px 0;
  padding: 6px 10px;
  border-left: 2px solid var(--cw-accent);
  background: var(--cw-surface);
  border-radius: 0 6px 6px 0;
  font-size: 12.5px;
}
.cw-link { color: var(--cw-accent); text-decoration: underline; text-underline-offset: 2px; }
.cw-user .cw-link { color: #ffffff; }

/* Citations & Action Cards */
.cw-citations { display: flex; flex-wrap: wrap; gap: 5px; }

.cw-cite-pill {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--cw-border);
  background: var(--cw-bg);
  color: var(--cw-muted);
  text-decoration: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: inherit;
}

.cw-cite-pill:hover { color: var(--cw-text); border-color: var(--cw-accent); }

.cw-action-card {
  width: 100%;
  background: var(--cw-bg);
  border: 1px solid var(--cw-border);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cw-action-title { font-weight: 600; font-size: 13px; color: var(--cw-text); }
.cw-action-sub { font-size: 12px; color: var(--cw-muted); }

.cw-action-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 6px;
  padding: 8px 12px;
  border-radius: 9px;
  background: var(--cw-accent);
  color: #ffffff;
  text-decoration: none;
  font-weight: 600;
  font-size: 12.5px;
}

.cw-feedback-row { display: flex; align-items: center; gap: 4px; }

.cw-fb-btn {
  border: 1px solid transparent;
  background: transparent;
  color: var(--cw-muted);
  border-radius: 6px;
  padding: 2px 6px;
  font-size: 11px;
  cursor: pointer;
}

.cw-fb-btn:hover { background: var(--cw-surface-hover); }
.cw-fb-btn.cw-active { border-color: var(--cw-accent); color: var(--cw-accent); }

/* Email Gate / Inline Lead Form */
.cw-lead-card {
  background: var(--cw-surface);
  border: 1px solid var(--cw-border);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cw-lead-title { font-size: 13px; font-weight: 600; color: var(--cw-text); }

.cw-lead-input {
  width: 100%;
  border: 1px solid var(--cw-border);
  background: var(--cw-bg);
  color: var(--cw-text);
  border-radius: 9px;
  padding: 8px 10px;
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.cw-lead-input:focus { border-color: var(--cw-accent); }

.cw-lead-actions { display: flex; gap: 8px; align-items: center; margin-top: 2px; }

.cw-lead-submit {
  flex: 1;
  border: none;
  background: var(--cw-accent);
  color: #ffffff;
  border-radius: 9px;
  padding: 8px 12px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.cw-lead-skip {
  border: none;
  background: transparent;
  color: var(--cw-muted);
  font-size: 12px;
  cursor: pointer;
  padding: 6px 8px;
  font-family: inherit;
}

/* Composer */
.cw-composer {
  padding: 10px 12px;
  border-top: 1px solid var(--cw-border);
  background: var(--cw-bg);
  display: flex;
  gap: 8px;
  align-items: flex-end;
}

.cw-input {
  flex: 1;
  border: 1px solid var(--cw-border);
  background: var(--cw-surface);
  color: var(--cw-text);
  border-radius: 11px;
  padding: 9px 12px;
  font-family: inherit;
  font-size: 13.5px;
  outline: none;
  resize: none;
  max-height: 96px;
  min-height: 38px;
}

.cw-input:focus { border-color: var(--cw-accent); background: var(--cw-bg); }

.cw-send-btn {
  border: none;
  background: var(--cw-accent);
  color: #ffffff;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cw-send-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* Help Search */
.cw-search {
  width: 100%;
  border: 1px solid var(--cw-border);
  background: var(--cw-surface);
  color: var(--cw-text);
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 13.5px;
  font-family: inherit;
  outline: none;
}

.cw-search:focus { border-color: var(--cw-accent); background: var(--cw-bg); }

/* Bottom Tabs */
.cw-tabs {
  display: flex;
  border-top: 1px solid var(--cw-border);
  background: var(--cw-bg);
  padding: 6px 8px;
  gap: 4px;
}

.cw-tab {
  flex: 1;
  border: none;
  background: transparent;
  color: var(--cw-muted);
  padding: 7px 4px;
  border-radius: 9px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
}

.cw-tab.cw-active { color: var(--cw-text); background: var(--cw-surface-hover); font-weight: 600; }

.cw-footer {
  text-align: center;
  font-size: 11px;
  color: var(--cw-muted);
  padding: 4px 8px 8px;
  background: var(--cw-bg);
}

.cw-footer a { color: var(--cw-muted); text-decoration: none; font-weight: 600; }
.cw-footer a:hover { color: var(--cw-text); }

.cw-typing { display: inline-flex; gap: 4px; padding: 4px 2px; }
.cw-typing span {
  width: 6px; height: 6px; border-radius: 999px; background: var(--cw-muted);
  animation: cwBounce 1.1s infinite ease-in-out;
}
.cw-typing span:nth-child(2) { animation-delay: 0.16s; }
.cw-typing span:nth-child(3) { animation-delay: 0.32s; }

@keyframes cwBounce {
  0%, 80%, 100% { transform: scale(0.7); opacity: 0.45; }
  40% { transform: scale(1); opacity: 1; }
}
`;
