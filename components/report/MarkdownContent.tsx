"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface MarkdownContentProps {
  content: string;
}

/**
 * Normalize LaTeX delimiters (\(...\), \[...\], and backtick-wrapped math)
 * into remark-math compatible $...$ and $$...$$ outside fenced code blocks.
 */
function normalizeLatexDelimiters(markdown: string): string {
  const segments = markdown.split(/(```[\s\S]*?```)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg; // preserve fenced code blocks
      return seg
        .replace(/`\\\[([\s\S]*?)\\\]`/g, (_, inner: string) => `\n$$\n${inner.trim()}\n$$\n`)
        .replace(/`\\\(([\s\S]*?)\\\)`/g, (_, inner: string) => `$${inner.trim()}$`)
        .replace(/`\$([^`\n]+?)\$`/g, (_, inner: string) => `$${inner.trim()}$`)
        .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner: string) => `\n$$\n${inner.trim()}\n$$\n`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_, inner: string) => `$${inner.trim()}$`);
    })
    .join("");
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  const normalizedContent = normalizeLatexDelimiters(content);
  return (
    <div className="attestra-prose text-sm leading-relaxed text-[var(--text-primary)] space-y-4">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [rehypeKatex, { output: "html", strict: false, throwOnError: false }],
        ]}
        components={{
          h1: ({ children }) => (
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] pt-2">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)] pt-3 border-t border-[var(--border-default)]">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-sm font-semibold text-[var(--text-primary)] pt-2">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-sm leading-relaxed text-[var(--text-primary)]">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-primary)]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[var(--text-primary)]">
              {children}
            </ol>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-md border border-[var(--border-default)] my-3">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-default)]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-semibold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-t border-[var(--border-default)] text-[var(--text-primary)]">
              {children}
            </td>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return (
                <pre className="overflow-x-auto rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 font-mono text-xs text-[var(--text-primary)]">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[var(--accent-primary)] pl-3 text-xs text-[var(--text-secondary)]">
              {children}
            </blockquote>
          ),
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
}
