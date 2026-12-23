"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { MarkdownText } from "@/components/MarkdownText";
import type { EvalCase, EvalCaseResult } from "@/lib/types";

interface Props {
  cases: EvalCase[];
  onReload: () => Promise<void>;
}

export function EvalsTab({ cases, onReload }: Props) {
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<{
    passed: number;
    failed: number;
    passRate: number;
    results: EvalCaseResult[];
  } | null>(null);

  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [expectedTool, setExpectedTool] = useState("");

  const runSuite = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/evals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run" }),
      });
      if (res.ok) {
        setSummary(await res.json());
      }
    } finally {
      setRunning(false);
    }
  };

  const addCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !question.trim()) return;
    await fetch("/api/evals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        name,
        question,
        expectedKeywords: keywordsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        expectedTool,
      }),
    });
    setName("");
    setQuestion("");
    setKeywordsText("");
    setExpectedTool("");
    await onReload();
  };

  const removeCase = async (id: string) => {
    await fetch(`/api/evals?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await onReload();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight">
            Evals
          </h1>
          <p className="text-xs text-[#71717A]">
            Test accuracy and tool calls in an isolated sandbox.
          </p>
        </div>
        <button
          onClick={() => void runSuite()}
          disabled={running || cases.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-40"
        >
          {running ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {running ? "Running..." : `Run ${cases.length} evals`}
        </button>
      </div>

      {summary && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#ECECEC] bg-white p-4">
            <div className="text-[11px] font-medium text-[#71717A]">Pass rate</div>
            <div className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A]">
              {summary.passRate}%
            </div>
          </div>
          <div className="rounded-xl border border-[#ECECEC] bg-white p-4">
            <div className="text-[11px] font-medium text-[#71717A]">Passed</div>
            <div className="mt-1 font-display text-2xl font-semibold text-emerald-600">
              {summary.passed}
            </div>
          </div>
          <div className="rounded-xl border border-[#ECECEC] bg-white p-4">
            <div className="text-[11px] font-medium text-[#71717A]">Failed</div>
            <div className="mt-1 font-display text-2xl font-semibold text-rose-600">
              {summary.failed}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {cases.map((c) => {
          const result = summary?.results.find((r) => r.caseId === c.id);
          return (
            <div
              key={c.id}
              className="rounded-xl border border-[#ECECEC] bg-white p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {result ? (
                      result.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )
                    ) : (
                      <FlaskConical className="h-4 w-4 text-[#2563EB]" />
                    )}
                    <span className="text-sm font-medium">{c.name}</span>
                    {c.expectedTool && (
                      <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10.5px] text-[#444444]">
                        {c.expectedTool}
                      </span>
                    )}
                    {result && (
                      <span className="text-[11px] text-[#9CA3AF]">
                        {result.latencyMs}ms
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#444444]">&ldquo;{c.question}&rdquo;</div>
                  {c.expectedKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {c.expectedKeywords.map((kw) => {
                        const hit = result?.matchedKeywords.includes(kw);
                        const miss = result?.missingKeywords.includes(kw);
                        return (
                          <span
                            key={kw}
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                              hit
                                ? "bg-emerald-50 text-emerald-700"
                                : miss
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-[#F4F4F5] text-[#71717A]"
                            }`}
                          >
                            {kw}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => void removeCase(c.id)}
                  className="rounded-lg border border-[#ECECEC] p-1.5 text-[#9CA3AF] hover:border-rose-200 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {result && (
                <div className="rounded-lg bg-[#FAFAFA] p-3 text-xs text-[#444444]">
                  <MarkdownText content={result.reply} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={addCase}
        className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-2.5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Plus className="h-4 w-4 text-[#2563EB]" />
          New eval case
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Test name"
            className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <select
            value={expectedTool}
            onChange={(e) => setExpectedTool(e.target.value)}
            className="rounded-lg border border-[#ECECEC] bg-white px-3 py-2 text-xs"
          >
            <option value="">Expected tool: None</option>
            <option value="capture_lead">capture_lead</option>
            <option value="book_meeting">book_meeting</option>
            <option value="escalate_to_human">escalate_to_human</option>
          </select>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Question..."
            className="sm:col-span-2 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <input
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            placeholder="Expected keywords (comma-separated)"
            className="sm:col-span-2 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>
        <button
          type="submit"
          disabled={!name.trim() || !question.trim()}
          className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222] disabled:opacity-40"
        >
          Add eval
        </button>
      </form>
    </div>
  );
}
