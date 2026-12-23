"use client";

import React from "react";
import { renderMarkdownHtml } from "@/lib/markdown";

interface Props {
  content: string;
  inverted?: boolean;
  className?: string;
}

export function MarkdownText({ content, inverted = false, className = "" }: Props) {
  return (
    <div
      className={`cw-md ${inverted ? "cw-md-inv" : ""} ${className}`}
      dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(content) }}
    />
  );
}
