"use client";

import { useEffect } from "react";

export interface ChatWidgetEmbedProps {
  /** Base URL of your ChatWidget server (defaults to current origin) */
  apiBase?: string;
  /** Optional logged-in user identity to prefill in the widget */
  identify?: {
    name?: string;
    email?: string;
    [key: string]: string | undefined;
  };
}

/**
 * Drop-in React / Next.js component that loads the isolated Shadow DOM widget.
 */
export function ChatWidgetEmbed({ apiBase = "", identify }: ChatWidgetEmbedProps) {
  useEffect(() => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-chatwidget-embed="true"]'
    );
    const applyIdentity = () => {
      if (identify && window.ChatWidget) {
        window.ChatWidget.identify(identify);
      }
    };

    if (existing) {
      applyIdentity();
      return;
    }

    const script = document.createElement("script");
    script.src = `${apiBase.replace(/\/+$/, "")}/widget.js`;
    if (apiBase) script.setAttribute("data-api-base", apiBase);
    script.setAttribute("data-chatwidget-embed", "true");
    script.async = true;
    script.onload = applyIdentity;
    document.body.appendChild(script);
  }, [apiBase, identify]);

  return null;
}
