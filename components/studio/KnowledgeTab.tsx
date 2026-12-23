"use client";

import React, { useState } from "react";
import {
  FileText,
  FolderSync,
  Globe,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import type { KnowledgeDoc } from "@/lib/types";

interface Props {
  docs: KnowledgeDoc[];
  onChanged: () => Promise<void>;
}

export function KnowledgeTab({ docs, onChanged }: Props) {
  const [crawlUrl, setCrawlUrl] = useState("");
  const [maxPages, setMaxPages] = useState(3);
  const [crawling, setCrawling] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("FAQ");
  const [content, setContent] = useState("");
  const [featured, setFeatured] = useState(true);
  const [saving, setSaving] = useState(false);

  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crawlUrl.trim()) return;
    setCrawling(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/knowledge/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: crawlUrl.trim(), maxPages }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Crawl failed");
      setCrawlUrl("");
      setStatusMsg({ type: "ok", text: `Indexed ${data.crawled} page(s).` });
      await onChanged();
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Crawl failed",
      });
    } finally {
      setCrawling(false);
    }
  };

  const handleSyncFolder = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/knowledge/sync", { method: "POST" });
      const data = await res.json();
      setStatusMsg({ type: "ok", text: `Synced ${data.synced} file(s).` });
      await onChanged();
    } finally {
      setSyncing(false);
    }
  };

  const handleReindexEmbeddings = async () => {
    setReindexing(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/knowledge/reindex", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Re-index failed");
      setStatusMsg({
        type: "ok",
        text: `Embedded ${data.embedded}/${data.total} chunks via ${data.provider}.`,
      });
      await onChanged();
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Re-index failed",
      });
    } finally {
      setReindexing(false);
    }
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          sourceType: "qa",
          content,
          featured,
          enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setTitle("");
      setContent("");
      setStatusMsg({ type: "ok", text: `Added "${data.doc.title}".` });
      await onChanged();
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await fetch("/api/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: file.name.replace(/\.(md|txt|json|csv|html)$/i, ""),
        category: "Uploaded",
        sourceType: "file",
        content: text,
        featured: false,
        enabled: true,
      }),
    });
    if (res.ok) {
      setStatusMsg({ type: "ok", text: `Uploaded "${file.name}".` });
      await onChanged();
    }
    e.target.value = "";
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/knowledge?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await onChanged();
  };

  const toggleFeatured = async (doc: KnowledgeDoc) => {
    await fetch("/api/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...doc, featured: !doc.featured }),
    });
    await onChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight">
            Sources
          </h1>
          <p className="text-xs text-[#71717A]">
            Docs, URLs, and Q&amp;As powering AI answers and the optional Help tab.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAFAFA]">
            <Upload className="h-3.5 w-3.5 text-[#71717A]" />
            Upload file
            <input
              type="file"
              accept=".md,.txt,.csv,.json,.html"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          <button
            onClick={handleSyncFolder}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAFAFA] disabled:opacity-50"
          >
            {syncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderSync className="h-3.5 w-3.5 text-[#71717A]" />
            )}
            Sync /knowledge
          </button>
          <button
            onClick={handleReindexEmbeddings}
            disabled={reindexing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECECEC] bg-white px-3 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] disabled:opacity-50"
          >
            {reindexing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {reindexing ? "Embedding..." : "Embed vectors"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-lg border px-3.5 py-2 text-xs font-medium ${
            statusMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleCrawl}
          className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Globe className="h-4 w-4 text-[#2563EB]" />
            Website URL
          </div>
          <div className="flex gap-2">
            <input
              value={crawlUrl}
              onChange={(e) => setCrawlUrl(e.target.value)}
              placeholder="https://docs.yourproduct.com"
              className="flex-1 rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
            <select
              value={maxPages}
              onChange={(e) => setMaxPages(Number(e.target.value))}
              className="rounded-lg border border-[#ECECEC] bg-white px-2.5 text-xs"
            >
              <option value={1}>1 page</option>
              <option value={3}>3 pages</option>
              <option value={5}>5 pages</option>
              <option value={10}>10 pages</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={crawling || !crawlUrl.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222] disabled:opacity-40"
          >
            {crawling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {crawling ? "Crawling..." : "Fetch & index"}
          </button>
        </form>

        <form
          onSubmit={handleAddDoc}
          className="rounded-xl border border-[#ECECEC] bg-white p-5 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Plus className="h-4 w-4 text-[#2563EB]" />
            Q&amp;A or Article
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            placeholder="Content (Markdown supported)..."
            className="w-full rounded-lg border border-[#ECECEC] bg-[#FAFAFA] px-3 py-2 text-xs outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-[#444444]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              Featured
            </label>
            <button
              type="submit"
              disabled={saving || !title.trim() || !content.trim()}
              className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#222222] disabled:opacity-40"
            >
              {saving ? "Saving..." : "Add source"}
            </button>
          </div>
        </form>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#ECECEC] bg-white">
        <div className="border-b border-[#ECECEC] px-5 py-2.5 text-xs font-medium text-[#71717A]">
          Indexed ({docs.length})
        </div>
        <div className="divide-y divide-[#ECECEC]">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-[#FAFAFA]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-lg bg-[#F4F4F5] p-2 text-[#444444]">
                  {doc.sourceType === "url" ? (
                    <Globe className="h-4 w-4" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-[#0A0A0A]">
                      {doc.title}
                    </span>
                    <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[10.5px] text-[#71717A]">
                      {doc.category}
                    </span>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {doc.chunkCount} chunks
                    </span>
                  </div>
                  <p className="truncate text-xs text-[#9CA3AF]">
                    {doc.sourceUrl || doc.content.slice(0, 100)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => void toggleFeatured(doc)}
                  title="Feature on Home tab"
                  className={`rounded-lg border p-1.5 transition ${
                    doc.featured
                      ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]"
                      : "border-[#ECECEC] text-[#9CA3AF] hover:text-[#444444]"
                  }`}
                >
                  <Star className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => void handleDelete(doc.id)}
                  title="Delete"
                  className="rounded-lg border border-[#ECECEC] p-1.5 text-[#9CA3AF] hover:border-rose-200 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
