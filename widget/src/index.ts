import { escapeHtml, renderMarkdown } from "./markdown";
import { WIDGET_CSS } from "./styles";

interface HelpArticle {
  id: string;
  title: string;
  category: string;
  url: string;
  featured: boolean;
  excerpt: string;
  content: string;
}

interface StarterPrompt {
  id: string;
  label: string;
  prompt: string;
}

interface ProactiveRule {
  id: string;
  urlPattern: string;
  message: string;
  delaySeconds: number;
  enabled: boolean;
}

interface PublicConfig {
  appearance: {
    brandName: string;
    tagline: string;
    greetingTitle: string;
    greetingSubtitle: string;
    initialMessage: string;
    inputPlaceholder: string;
    statusText: string;
    accentColor: string;
    accentEndColor: string;
    headerStyle: "light" | "solid" | "gradient";
    borderRadius: "sharp" | "soft" | "rounded";
    themeMode: "light" | "dark" | "auto";
    position: "bottom-right" | "bottom-left";
    launcherStyle: "pill" | "circle";
    launcherLabel: string;
    avatarText: string;
    avatarUrl: string;
    showHomeTab: boolean;
    showHelpTab: boolean;
    showCitations: boolean;
    showFeedback: boolean;
    showBranding: boolean;
    emailCollectionMode: "off" | "before_chat" | "after_first_message" | "manual";
    emailCollectionTitle: string;
    collectName: boolean;
    collectCompany: boolean;
    allowSkipEmail: boolean;
    proactiveMessage: string;
    proactiveRules?: ProactiveRule[];
    bookingUrl: string;
    bookingLabel: string;
    starterPrompts: StarterPrompt[];
    theme?: {
      bgColor?: string;
      surfaceColor?: string;
      borderColor?: string;
      textColor?: string;
      mutedColor?: string;
      userBubbleBg?: string;
      userBubbleText?: string;
      botBubbleBg?: string;
      botBubbleText?: string;
      launcherBg?: string;
      launcherText?: string;
      fontFamily?: string;
      panelWidth?: number;
      panelHeight?: number;
      panelRadius?: number;
      bubbleRadius?: number;
      shadowStyle?: "none" | "subtle" | "elevated";
    };
    customCss?: string;
  };
  features: {
    leadCapture: boolean;
    humanHandoff: boolean;
    meetingBooking: boolean;
  };
  helpArticles: HelpArticle[];
}

interface WidgetMessage {
  id: string;
  role: "user" | "assistant" | "human";
  content: string;
  citations?: Array<{ docId: string; title: string; url: string; excerpt: string }>;
  toolCalls?: Array<{
    name: string;
    uiCard?: {
      type: string;
      title: string;
      subtitle: string;
      url?: string;
      ctaLabel?: string;
    };
  }>;
  feedback?: "up" | "down" | null;
}

interface VisitorIdentity {
  name?: string;
  email?: string;
  company?: string;
  [key: string]: string | undefined;
}

const ICONS = {
  chat: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  send: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>`,
  home: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  help: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`,
  arrow: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
  plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  mail: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
};

class ChatWidgetRuntime {
  private apiBase: string;
  private host: HTMLDivElement;
  private shadow: ShadowRoot;
  private customStyleEl: HTMLStyleElement;
  private root: HTMLDivElement;

  private config: PublicConfig | null = null;
  private openState = false;
  private activeTab: "home" | "chat" | "help" = "home";
  private proactiveDismissed = false;
  private activeProactiveText = "";
  private proactiveTimer: number | null = null;
  private showManualLeadForm = false;
  private leadDismissed = false;
  private leadSubmitted = false;

  private visitorId: string;
  private identity: VisitorIdentity = {};
  private conversationId: string | null = null;
  private messages: WidgetMessage[] = [];
  private streaming = false;

  private helpQuery = "";
  private activeArticleId: string | null = null;
  private pollTimer: number | null = null;

  constructor(apiBase: string) {
    this.apiBase = apiBase.replace(/\/+$/, "");
    this.visitorId = this.getOrCreateVisitorId();
    this.conversationId = localStorage.getItem("cw_conversation_id");
    this.leadSubmitted = localStorage.getItem("cw_lead_submitted") === "1";

    this.host = document.createElement("div");
    this.host.id = "chatwidget-host";
    document.body.appendChild(this.host);

    this.shadow = this.host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = WIDGET_CSS;
    this.shadow.appendChild(style);

    this.customStyleEl = document.createElement("style");
    this.shadow.appendChild(this.customStyleEl);

    this.root = document.createElement("div");
    this.root.className = "cw-root";
    this.shadow.appendChild(this.root);

    void this.init();
  }

  private getOrCreateVisitorId(): string {
    const existing = localStorage.getItem("cw_visitor_id");
    if (existing) return existing;
    const id = `vis_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem("cw_visitor_id", id);
    return id;
  }

  private async init() {
    await this.refreshConfig();
    if (this.conversationId) {
      await this.loadConversation(this.conversationId);
    }
    this.render();
  }

  public async refreshConfig() {
    try {
      const res = await fetch(`${this.apiBase}/api/widget/config`);
      if (res.ok) {
        this.config = (await res.json()) as PublicConfig;
        if (!this.config.appearance.showHomeTab && this.activeTab === "home") {
          this.activeTab = "chat";
        }
        this.applyThemeVars();
        this.scheduleProactiveTrigger();
        this.render();
      }
    } catch {
      // ignore
    }
  }

  private applyThemeVars() {
    if (!this.config) return;
    const {
      accentColor,
      accentEndColor,
      borderRadius,
      themeMode,
      position,
      theme,
      customCss,
    } = this.config.appearance;

    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = themeMode === "dark" || (themeMode === "auto" && prefersDark);

    const radiusPx = theme?.panelRadius
      ? `${theme.panelRadius}px`
      : borderRadius === "sharp"
        ? "10px"
        : borderRadius === "rounded"
          ? "24px"
          : "16px";

    const set = (k: string, v?: string) => {
      if (v) this.host.style.setProperty(k, v);
    };

    set("--cw-accent", accentColor || "#2563EB");
    set("--cw-accent-end", accentEndColor || accentColor || "#1D4ED8");
    set("--cw-radius", radiusPx);
    if (theme?.bubbleRadius) set("--cw-bubble-radius", `${theme.bubbleRadius}px`);
    if (theme?.panelWidth) set("--cw-width", `${theme.panelWidth}px`);
    if (theme?.panelHeight) set("--cw-height", `${theme.panelHeight}px`);
    if (theme?.fontFamily) set("--cw-font", theme.fontFamily);

    set("--cw-user-bg", theme?.userBubbleBg || accentColor || "#2563EB");
    set("--cw-user-text", theme?.userBubbleText || "#ffffff");
    set("--cw-launcher-bg", theme?.launcherBg || accentColor || "#2563EB");
    set("--cw-launcher-text", theme?.launcherText || "#ffffff");

    if (!isDark && theme) {
      set("--cw-bg", theme.bgColor);
      set("--cw-surface", theme.surfaceColor);
      set("--cw-border", theme.borderColor);
      set("--cw-text", theme.textColor);
      set("--cw-muted", theme.mutedColor);
      set("--cw-bubble-ai", theme.botBubbleBg);
      set("--cw-bubble-ai-text", theme.botBubbleText);
    }

    if (theme?.shadowStyle === "none") {
      set("--cw-shadow", "0 0 0 1px var(--cw-border)");
    } else if (theme?.shadowStyle === "elevated") {
      set("--cw-shadow", "0 28px 70px -12px rgba(10,10,10,0.26), 0 0 0 1px rgba(10,10,10,0.08)");
    }

    this.customStyleEl.textContent = customCss || "";
    this.root.classList.toggle("cw-dark", isDark);
    this.root.classList.toggle("cw-left", position === "bottom-left");
  }

  private matchesPattern(pattern: string, pathname: string): boolean {
    const clean = pattern.trim();
    if (!clean || clean === "*") return true;
    const escaped = clean
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*");
    return new RegExp(`^${escaped}$`, "i").test(pathname);
  }

  private scheduleProactiveTrigger() {
    if (!this.config || this.proactiveDismissed || this.openState) return;
    if (sessionStorage.getItem("cw_proactive_dismissed") === "1") {
      this.proactiveDismissed = true;
      return;
    }
    if (this.proactiveTimer) {
      clearTimeout(this.proactiveTimer);
      this.proactiveTimer = null;
    }

    const pathname = window.location.pathname || "/";
    const rules = this.config.appearance.proactiveRules ?? [];
    const matched = rules.find(
      (r) => r.enabled && r.message.trim() && this.matchesPattern(r.urlPattern, pathname)
    );

    if (matched) {
      const delayMs = Math.max(0, Number(matched.delaySeconds || 0)) * 1000;
      this.proactiveTimer = window.setTimeout(() => {
        if (!this.openState && !this.proactiveDismissed) {
          this.activeProactiveText = matched.message;
          this.render();
        }
      }, delayMs);
    } else if (this.config.appearance.proactiveMessage) {
      this.activeProactiveText = this.config.appearance.proactiveMessage;
    }
  }

  private async loadConversation(id: string) {
    try {
      const res = await fetch(
        `${this.apiBase}/api/widget/conversations?conversationId=${encodeURIComponent(id)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { messages: WidgetMessage[] };
        this.messages = data.messages ?? [];
      } else {
        this.conversationId = null;
        localStorage.removeItem("cw_conversation_id");
      }
    } catch {
      // ignore
    }
  }

  private startPolling() {
    if (this.pollTimer) return;
    this.pollTimer = window.setInterval(async () => {
      if (!this.openState || !this.conversationId || this.streaming) return;
      const prevLen = this.messages.length;
      await this.loadConversation(this.conversationId);
      if (this.messages.length !== prevLen) {
        this.render();
        this.scrollMessages();
      }
    }, 5000);
  }

  private stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  public open() {
    this.openState = true;
    this.proactiveDismissed = true;
    this.startPolling();
    this.render();
    this.scrollMessages();
  }

  public close() {
    this.openState = false;
    this.stopPolling();
    this.render();
  }

  public toggle() {
    if (this.openState) this.close();
    else this.open();
  }

  public identify(info: VisitorIdentity) {
    this.identity = { ...this.identity, ...info };
    if (info.email) this.leadSubmitted = true;
  }

  public ask(prompt: string) {
    this.openState = true;
    this.activeTab = "chat";
    this.startPolling();
    this.render();
    void this.sendMessage(prompt);
  }

  private scrollMessages() {
    requestAnimationFrame(() => {
      const el = this.shadow.querySelector(".cw-messages");
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  private needsPreChatGate(): boolean {
    if (!this.config) return false;
    const mode = this.config.appearance.emailCollectionMode;
    return (
      mode === "before_chat" &&
      !this.leadSubmitted &&
      !this.leadDismissed &&
      !this.identity.email &&
      this.messages.length === 0
    );
  }

  private needsAfterFirstPrompt(): boolean {
    if (!this.config) return false;
    const mode = this.config.appearance.emailCollectionMode;
    const aiReplies = this.messages.filter((m) => m.role === "assistant" && m.content).length;
    return (
      mode === "after_first_message" &&
      !this.leadSubmitted &&
      !this.leadDismissed &&
      !this.identity.email &&
      !this.streaming &&
      aiReplies >= 1
    );
  }

  private async sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || this.streaming) return;

    this.activeTab = "chat";
    this.streaming = true;
    this.messages.push({ id: `tmp_u_${Date.now()}`, role: "user", content: trimmed });
    const assistantMsg: WidgetMessage = {
      id: `tmp_a_${Date.now()}`,
      role: "assistant",
      content: "",
      citations: [],
      toolCalls: [],
    };
    this.messages.push(assistantMsg);
    this.render();
    this.scrollMessages();

    try {
      const meta: Record<string, string> = {};
      for (const [k, v] of Object.entries(this.identity)) {
        if (k !== "name" && k !== "email" && v) meta[k] = String(v);
      }

      const res = await fetch(`${this.apiBase}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: this.conversationId || undefined,
          visitorId: this.visitorId,
          message: trimmed,
          visitorName: this.identity.name,
          visitorEmail: this.identity.email,
          visitorMeta: meta,
          pageUrl: window.location.href,
          stream: true,
        }),
      });

      if (!res.ok || !res.body) throw new Error("Could not reach server.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const chunk of events) {
          const eventMatch = chunk.match(/^event:\s*(.+)$/m);
          const dataMatch = chunk.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;
          const ev = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]);

          if (ev === "meta" && payload.conversationId) {
            this.conversationId = payload.conversationId;
            localStorage.setItem("cw_conversation_id", payload.conversationId);
          } else if (ev === "tool") {
            assistantMsg.toolCalls = [...(assistantMsg.toolCalls ?? []), payload];
            this.render();
            this.scrollMessages();
          } else if (ev === "delta" && payload.text) {
            assistantMsg.content += payload.text;
            const liveEl = this.shadow.querySelector(`[data-msg-id="${assistantMsg.id}"]`);
            if (liveEl) {
              liveEl.innerHTML = renderMarkdown(assistantMsg.content);
            }
            this.scrollMessages();
          } else if (ev === "done" && payload.message) {
            Object.assign(assistantMsg, payload.message);
          }
        }
      }
    } catch (err) {
      assistantMsg.content =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
    } finally {
      this.streaming = false;
      this.render();
      this.scrollMessages();
    }
  }

  private async sendFeedback(messageId: string, feedback: "up" | "down") {
    const msg = this.messages.find((m) => m.id === messageId);
    if (!msg) return;
    msg.feedback = feedback;
    this.render();
    try {
      await fetch(`${this.apiBase}/api/widget/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, feedback }),
      });
    } catch {
      // ignore
    }
  }

  private async submitLead(name: string, email: string, company: string) {
    if (!email.includes("@")) return;
    this.identity.name = name || this.identity.name;
    this.identity.email = email;
    this.identity.company = company || this.identity.company;
    try {
      const res = await fetch(`${this.apiBase}/api/widget/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: this.conversationId || undefined,
          name,
          email,
          company,
          pageUrl: window.location.href,
        }),
      });
      if (res.ok) {
        this.leadSubmitted = true;
        this.showManualLeadForm = false;
        localStorage.setItem("cw_lead_submitted", "1");
        this.render();
      }
    } catch {
      // ignore
    }
  }

  private renderAvatar(): string {
    const a = this.config?.appearance;
    if (a?.avatarUrl) {
      return `<img class="cw-logo" src="${escapeHtml(a.avatarUrl)}" alt="${escapeHtml(a.brandName)}" />`;
    }
    return "";
  }

  private renderLeadFormCard(ctaLabel = "Continue"): string {
    const a = this.config!.appearance;
    return `
      <form class="cw-lead-card" data-form="lead">
        <div class="cw-lead-title">${escapeHtml(a.emailCollectionTitle || "Leave your email")}</div>
        ${
          a.collectName
            ? `<input class="cw-lead-input" name="name" placeholder="Name" value="${escapeHtml(this.identity.name || "")}" />`
            : ""
        }
        <input class="cw-lead-input" name="email" type="email" required placeholder="Work email" value="${escapeHtml(this.identity.email || "")}" />
        ${
          a.collectCompany
            ? `<input class="cw-lead-input" name="company" placeholder="Company" value="${escapeHtml(this.identity.company || "")}" />`
            : ""
        }
        <div class="cw-lead-actions">
          <button class="cw-lead-submit" type="submit">${escapeHtml(ctaLabel)}</button>
          ${
            a.allowSkipEmail
              ? `<button class="cw-lead-skip" type="button" data-action="skip-lead">Skip</button>`
              : ""
          }
        </div>
      </form>
    `;
  }

  private renderHomeTab(): string {
    const a = this.config!.appearance;
    const featured = this.config!.helpArticles.filter((h) => h.featured).slice(0, 3);
    const heroClass =
      a.headerStyle === "solid"
        ? "cw-hero cw-hero-solid"
        : a.headerStyle === "gradient"
          ? "cw-hero cw-hero-gradient"
          : "cw-hero";

    return `
      <div class="${heroClass}">
        <div class="cw-hero-top">
          <div class="cw-brand-row">
            ${this.renderAvatar()}
            <div style="font-weight:650;font-size:14px">${escapeHtml(a.brandName)}</div>
          </div>
          <button class="cw-close-btn" data-action="close" aria-label="Close">${ICONS.close}</button>
        </div>
        <h2 class="cw-hero-title">${escapeHtml(a.greetingTitle)}</h2>
        <p class="cw-hero-sub">${escapeHtml(a.greetingSubtitle)}</p>
        <div class="cw-status"><span class="cw-dot"></span>${escapeHtml(a.statusText)}</div>
      </div>

      <div class="cw-body">
        <button class="cw-card cw-card-btn" data-action="go-chat">
          <div>
            <div class="cw-card-title">${this.messages.length > 0 ? "Continue chat" : "Ask a question"}</div>
            <div class="cw-card-sub">${this.messages.length > 0 ? `${this.messages.length} messages` : a.statusText}</div>
          </div>
          <span style="color:var(--cw-accent)">${ICONS.arrow}</span>
        </button>

        ${
          a.starterPrompts.length > 0
            ? `
          <div class="cw-section-label">Suggested</div>
          <div class="cw-chips">
            ${a.starterPrompts
              .map(
                (sp) =>
                  `<button class="cw-chip" data-starter="${escapeHtml(sp.prompt)}">${escapeHtml(sp.label)}</button>`
              )
              .join("")}
          </div>`
            : ""
        }

        ${
          featured.length > 0 && a.showHelpTab
            ? `
          <div class="cw-section-label">Help</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${featured
              .map(
                (art) => `
              <button class="cw-card cw-card-btn" style="padding:10px 12px" data-article="${escapeHtml(art.id)}">
                <div style="min-width:0">
                  <div class="cw-card-title" style="font-size:13px">${escapeHtml(art.title)}</div>
                </div>
                <span style="color:var(--cw-muted)">${ICONS.arrow}</span>
              </button>`
              )
              .join("")}
          </div>`
            : ""
        }

        ${
          a.bookingUrl && this.config!.features.meetingBooking
            ? `
          <a class="cw-card cw-card-btn" style="text-decoration:none" href="${escapeHtml(a.bookingUrl)}" target="_blank" rel="noopener noreferrer">
            <div class="cw-card-title">${escapeHtml(a.bookingLabel || "Book a demo")}</div>
            <span style="color:var(--cw-accent)">${ICONS.arrow}</span>
          </a>`
            : ""
        }
      </div>
    `;
  }

  private renderChatTab(): string {
    const a = this.config!.appearance;
    const headerClass =
      a.headerStyle === "solid"
        ? "cw-header cw-header-solid"
        : a.headerStyle === "gradient"
          ? "cw-header cw-header-gradient"
          : "cw-header";

    const preChatGate = this.needsPreChatGate();

    const welcomeBubble =
      this.messages.length === 0 && a.initialMessage
        ? `
        <div class="cw-msg-wrap cw-ai">
          <div class="cw-bubble">${renderMarkdown(a.initialMessage)}</div>
        </div>
        ${
          a.starterPrompts.length > 0 && !preChatGate
            ? `<div class="cw-chips">${a.starterPrompts
                .slice(0, 3)
                .map(
                  (sp) =>
                    `<button class="cw-chip" data-starter="${escapeHtml(sp.prompt)}">${escapeHtml(sp.label)}</button>`
                )
                .join("")}</div>`
            : ""
        }`
        : "";

    const msgsHtml = this.messages
      .map((m) => {
        const cls =
          m.role === "user" ? "cw-user" : m.role === "human" ? "cw-human" : "cw-ai";
        const isEmptyStreaming = this.streaming && m.role === "assistant" && !m.content;
        const body = isEmptyStreaming
          ? `<div class="cw-typing"><span></span><span></span><span></span></div>`
          : m.role === "user"
            ? escapeHtml(m.content).replace(/\n/g, "<br/>")
            : renderMarkdown(m.content);

        const cards = (m.toolCalls ?? [])
          .filter((tc) => tc.uiCard)
          .map((tc) => {
            const c = tc.uiCard!;
            return `
              <div class="cw-action-card">
                <div class="cw-action-title">${escapeHtml(c.title)}</div>
                <div class="cw-action-sub">${escapeHtml(c.subtitle)}</div>
                ${
                  c.url
                    ? `<a class="cw-action-cta" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.ctaLabel || "Open")}</a>`
                    : ""
                }
              </div>`;
          })
          .join("");

        const citations =
          a.showCitations && m.role === "assistant" && m.citations && m.citations.length > 0
            ? `<div class="cw-citations">${m.citations
                .map((c) =>
                  c.url && /^https?:\/\//i.test(c.url)
                    ? `<a class="cw-cite-pill" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(c.title)}</a>`
                    : `<button class="cw-cite-pill" data-article="${escapeHtml(c.docId)}">${escapeHtml(c.title)}</button>`
                )
                .join("")}</div>`
            : "";

        const fb =
          a.showFeedback && m.role === "assistant" && !this.streaming && !m.id.startsWith("tmp_")
            ? `<div class="cw-feedback-row">
                <button class="cw-fb-btn ${m.feedback === "up" ? "cw-active" : ""}" data-fb="${escapeHtml(m.id)}:up">Helpful</button>
                <button class="cw-fb-btn ${m.feedback === "down" ? "cw-active" : ""}" data-fb="${escapeHtml(m.id)}:down">Not helpful</button>
              </div>`
            : "";

        const roleLabel =
          m.role === "human"
            ? `<div class="cw-role-tag"><span class="cw-human-badge">Human Team</span></div>`
            : "";

        return `
          <div class="cw-msg-wrap ${cls}">
            ${roleLabel}
            <div class="cw-bubble" data-msg-id="${escapeHtml(m.id)}">${body}</div>
            ${cards}
            ${citations}
            ${fb}
          </div>`;
      })
      .join("");

    const inlineEmailCard = preChatGate
      ? this.renderLeadFormCard("Start chat")
      : this.needsAfterFirstPrompt() || this.showManualLeadForm
        ? this.renderLeadFormCard("Save")
        : "";

    const showMailBtn =
      a.emailCollectionMode !== "off" &&
      this.config!.features.leadCapture &&
      !this.leadSubmitted;

    return `
      <div class="${headerClass}">
        <div class="cw-header-left">
          ${this.renderAvatar()}
          <div style="min-width:0">
            <div class="cw-header-title">${escapeHtml(a.brandName)}</div>
            <div class="cw-header-sub">${this.leadSubmitted ? "Email saved" : escapeHtml(a.statusText)}</div>
          </div>
        </div>
        <div style="display:flex;gap:5px">
          ${showMailBtn ? `<button class="cw-icon-btn" data-action="toggle-lead" title="Leave email">${ICONS.mail}</button>` : ""}
          <button class="cw-icon-btn" data-action="new-chat" title="New chat">${ICONS.plus}</button>
          <button class="cw-icon-btn" data-action="close" title="Close">${ICONS.close}</button>
        </div>
      </div>

      <div class="cw-messages">
        ${welcomeBubble}
        ${msgsHtml}
        ${inlineEmailCard}
      </div>

      ${
        preChatGate
          ? ""
          : `<form class="cw-composer" data-form="chat">
              <textarea class="cw-input" name="message" rows="1" placeholder="${escapeHtml(a.inputPlaceholder || "Message...")}" ${this.streaming ? "disabled" : ""}></textarea>
              <button class="cw-send-btn" type="submit" aria-label="Send" ${this.streaming ? "disabled" : ""}>${ICONS.send}</button>
            </form>`
      }
    `;
  }

  private renderHelpTab(): string {
    const articles = this.config!.helpArticles;
    const selected = this.activeArticleId
      ? articles.find((x) => x.id === this.activeArticleId) ?? null
      : null;

    if (selected) {
      return `
        <div class="cw-header">
          <div class="cw-header-left">
            <button class="cw-icon-btn" data-action="back-help" title="Back">←</button>
            <div style="min-width:0">
              <div class="cw-header-title">${escapeHtml(selected.title)}</div>
              <div class="cw-header-sub">${escapeHtml(selected.category)}</div>
            </div>
          </div>
          <button class="cw-icon-btn" data-action="close" title="Close">${ICONS.close}</button>
        </div>
        <div class="cw-body">
          <div style="font-size:13.5px;line-height:1.6">${renderMarkdown(selected.content)}</div>
          <button class="cw-card cw-card-btn" style="margin-top:8px" data-starter="${escapeHtml(`I have a question about: ${selected.title}`)}">
            <div>
              <div class="cw-card-title">Still need help?</div>
              <div class="cw-card-sub">Ask AI about this article</div>
            </div>
            <span style="color:var(--cw-accent)">${ICONS.arrow}</span>
          </button>
        </div>
      `;
    }

    const q = this.helpQuery.toLowerCase().trim();
    const filtered = q
      ? articles.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q) ||
            a.content.toLowerCase().includes(q)
        )
      : articles;

    return `
      <div class="cw-header">
        <div class="cw-header-left"><div class="cw-header-title">Help</div></div>
        <button class="cw-icon-btn" data-action="close" title="Close">${ICONS.close}</button>
      </div>
      <div class="cw-body">
        <input class="cw-search" data-input="help-search" placeholder="Search articles..." value="${escapeHtml(this.helpQuery)}" />
        ${
          filtered.length === 0
            ? `<div style="text-align:center;color:var(--cw-muted);padding:24px 8px">No matching articles.</div>`
            : filtered
                .map(
                  (art) => `
                <button class="cw-card cw-card-btn" data-article="${escapeHtml(art.id)}">
                  <div style="min-width:0">
                    <div class="cw-card-title">${escapeHtml(art.title)}</div>
                    <div class="cw-card-sub">${escapeHtml(art.category)}</div>
                  </div>
                  <span style="color:var(--cw-muted)">${ICONS.arrow}</span>
                </button>`
                )
                .join("")
        }
      </div>
    `;
  }

  private render() {
    if (!this.config) return;
    const a = this.config.appearance;

    const showTabs = a.showHomeTab || a.showHelpTab;
    const tabBar = showTabs
      ? `
      <div class="cw-tabs">
        ${
          a.showHomeTab
            ? `<button class="cw-tab ${this.activeTab === "home" ? "cw-active" : ""}" data-tab="home">${ICONS.home}<span>Home</span></button>`
            : ""
        }
        <button class="cw-tab ${this.activeTab === "chat" ? "cw-active" : ""}" data-tab="chat">${ICONS.chat}<span>Chat</span></button>
        ${
          a.showHelpTab
            ? `<button class="cw-tab ${this.activeTab === "help" ? "cw-active" : ""}" data-tab="help">${ICONS.help}<span>Help</span></button>`
            : ""
        }
      </div>`
      : "";

    const footer = a.showBranding
      ? `<div class="cw-footer">Powered by <a href="https://github.com/UseCarly/chatwidget" target="_blank" rel="noopener noreferrer">ChatWidget</a></div>`
      : "";

    const panelContent =
      this.activeTab === "home" && a.showHomeTab
        ? this.renderHomeTab()
        : this.activeTab === "help" && a.showHelpTab
          ? this.renderHelpTab()
          : this.renderChatTab();

    const panelHtml = this.openState
      ? `<div class="cw-panel">${panelContent}${tabBar}${footer}</div>`
      : "";

    const proactiveText = this.activeProactiveText || a.proactiveMessage;
    const proactiveHtml =
      !this.openState && !this.proactiveDismissed && proactiveText
        ? `<div class="cw-proactive" data-action="open">
            <span>${escapeHtml(proactiveText)}</span>
            <button class="cw-proactive-close" data-action="dismiss-proactive" aria-label="Dismiss">×</button>
          </div>`
        : "";

    const launcherClass = [
      "cw-launcher",
      a.launcherStyle === "circle" ? "cw-circle" : "cw-pill",
      a.headerStyle === "gradient" ? "cw-grad" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const launcherBody = this.openState
      ? ICONS.close
      : a.launcherStyle === "circle"
        ? ICONS.chat
        : `${ICONS.chat}<span>${escapeHtml(a.launcherLabel || "Chat")}</span>`;

    this.root.innerHTML = `
      ${panelHtml}
      ${proactiveHtml}
      <button class="${launcherClass}" data-action="toggle" aria-label="Open chat">
        ${launcherBody}
      </button>
    `;

    this.bindEvents();
  }

  private bindEvents() {
    this.root.querySelectorAll("[data-action]").forEach((el) => {
      el.addEventListener("click", (e) => {
        const action = (el as HTMLElement).dataset.action;
        if (action === "dismiss-proactive") {
          e.stopPropagation();
          this.proactiveDismissed = true;
          sessionStorage.setItem("cw_proactive_dismissed", "1");
          this.render();
          return;
        }
        if (action === "toggle") this.toggle();
        if (action === "open") this.open();
        if (action === "close") this.close();
        if (action === "go-chat") {
          this.activeTab = "chat";
          this.render();
          this.scrollMessages();
        }
        if (action === "new-chat") {
          this.conversationId = null;
          localStorage.removeItem("cw_conversation_id");
          this.messages = [];
          this.render();
        }
        if (action === "toggle-lead") {
          this.showManualLeadForm = !this.showManualLeadForm;
          this.render();
          this.scrollMessages();
        }
        if (action === "skip-lead") {
          this.leadDismissed = true;
          this.showManualLeadForm = false;
          this.render();
        }
        if (action === "back-help") {
          this.activeArticleId = null;
          this.render();
        }
      });
    });

    this.root.querySelectorAll("[data-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        const tab = (el as HTMLElement).dataset.tab as "home" | "chat" | "help";
        this.activeTab = tab;
        this.activeArticleId = null;
        this.render();
        if (tab === "chat") this.scrollMessages();
      });
    });

    this.root.querySelectorAll("[data-starter]").forEach((el) => {
      el.addEventListener("click", () => {
        const prompt = (el as HTMLElement).dataset.starter || "";
        void this.sendMessage(prompt);
      });
    });

    this.root.querySelectorAll("[data-article]").forEach((el) => {
      el.addEventListener("click", () => {
        this.activeArticleId = (el as HTMLElement).dataset.article || null;
        this.activeTab = "help";
        this.render();
      });
    });

    this.root.querySelectorAll("[data-fb]").forEach((el) => {
      el.addEventListener("click", () => {
        const [msgId, val] = ((el as HTMLElement).dataset.fb || "").split(":");
        if (msgId && (val === "up" || val === "down")) {
          void this.sendFeedback(msgId, val);
        }
      });
    });

    const chatForm = this.root.querySelector('[data-form="chat"]') as HTMLFormElement | null;
    if (chatForm) {
      const textarea = chatForm.querySelector("textarea") as HTMLTextAreaElement | null;
      textarea?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          chatForm.requestSubmit();
        }
      });
      chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!textarea) return;
        const val = textarea.value;
        textarea.value = "";
        void this.sendMessage(val);
      });
    }

    const leadForm = this.root.querySelector('[data-form="lead"]') as HTMLFormElement | null;
    if (leadForm) {
      leadForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(leadForm);
        void this.submitLead(
          String(fd.get("name") || ""),
          String(fd.get("email") || ""),
          String(fd.get("company") || "")
        );
      });
    }

    const helpInput = this.root.querySelector('[data-input="help-search"]') as HTMLInputElement | null;
    if (helpInput) {
      helpInput.focus();
      helpInput.setSelectionRange(helpInput.value.length, helpInput.value.length);
      helpInput.addEventListener("input", () => {
        this.helpQuery = helpInput.value;
        this.render();
      });
    }
  }
}

declare global {
  interface Window {
    ChatWidget?: {
      open: () => void;
      close: () => void;
      toggle: () => void;
      identify: (info: VisitorIdentity) => void;
      ask: (prompt: string) => void;
      refreshConfig: () => Promise<void>;
    };
  }
}

(function bootstrap() {
  if (typeof window === "undefined" || window.ChatWidget) return;

  const currentScript = document.currentScript as HTMLScriptElement | null;
  const scriptSrc = currentScript?.src || "";
  let inferredOrigin = window.location.origin;
  if (scriptSrc) {
    try {
      inferredOrigin = new URL(scriptSrc).origin;
    } catch {
      // fallback
    }
  }
  const apiBase = currentScript?.getAttribute("data-api-base") || inferredOrigin;

  const mount = () => {
    const runtime = new ChatWidgetRuntime(apiBase);
    window.ChatWidget = {
      open: () => runtime.open(),
      close: () => runtime.close(),
      toggle: () => runtime.toggle(),
      identify: (info) => runtime.identify(info),
      ask: (prompt) => runtime.ask(prompt),
      refreshConfig: () => runtime.refreshConfig(),
    };
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
