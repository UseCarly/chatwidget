"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, MessageSquare } from "lucide-react";
import { ChatWidgetEmbed } from "@/components/ChatWidgetEmbed";

export default function DemoHostSitePage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0A0A0A]">
      <ChatWidgetEmbed
        identify={{
          name: "Demo Visitor",
          plan: "trial",
        }}
      />

      <header className="border-b border-[#ECECEC]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-base font-semibold tracking-tight">
              Acme
            </span>
            <span className="rounded-full border border-[#ECECEC] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A]">
              Live widget.js demo
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#444444] transition hover:bg-[#FAFAFA] hover:text-[#0A0A0A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Studio
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-28 pt-20">
        <p className="text-xs font-medium uppercase tracking-wider text-[#2563EB]">
          Shadow DOM Embed
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#0A0A0A] sm:text-5xl">
          One script tag. Your AI support widget on any site.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[#444444]">
          This page loads the real standalone{" "}
          <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-sm text-[#0A0A0A]">
            /widget.js
          </code>{" "}
          bundle. Every setting you edit in Studio updates here automatically.
        </p>

        <div className="mt-8 flex flex-wrap gap-2.5">
          <button
            onClick={() => window.ChatWidget?.open()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1D4ED8]"
          >
            <MessageSquare className="h-4 w-4" />
            Open widget
          </button>
          <button
            onClick={() =>
              window.ChatWidget?.ask("How does pricing and BYOK work?")
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-4 py-2.5 text-sm font-medium text-[#0A0A0A] transition hover:bg-[#FAFAFA]"
          >
            Ask pricing
            <ArrowUpRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
          </button>
          <button
            onClick={() =>
              window.ChatWidget?.ask(
                "I'd like to book a demo for Acme Labs. My name is Alex Rivera and my email is alex@acmelabs.io."
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-4 py-2.5 text-sm font-medium text-[#0A0A0A] transition hover:bg-[#FAFAFA]"
          >
            Book demo + capture lead
            <ArrowUpRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
          </button>
          <button
            onClick={() => window.ChatWidget?.ask("Can I talk to a human?")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-4 py-2.5 text-sm font-medium text-[#0A0A0A] transition hover:bg-[#FAFAFA]"
          >
            Escalate to human
            <ArrowUpRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
          </button>
        </div>
      </main>
    </div>
  );
}
