import React from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { CitationAuditItem, CitationStatus } from "@/lib/contracts/api";

interface CitationAuditListProps {
  citations: CitationAuditItem[];
}

function CitationBadge({ status }: { status: CitationStatus }) {
  if (status === "verified") return <Badge variant="agreed">Verified</Badge>;
  if (status === "unsupported")
    return <Badge variant="contradicted">Unsupported</Badge>;
  if (status === "outdated") return <Badge variant="missing">Outdated</Badge>;
  return <Badge variant="neutral">Inconclusive</Badge>;
}

export function CitationAuditList({ citations }: CitationAuditListProps) {
  return (
    <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          External Citation Audit
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Empirical claims and references cross-checked against live external
          sources.
        </p>
      </div>

      {citations.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          No external empirical citations were flagged for verification in this
          report.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {citations.map((item) => (
            <article
              key={item.id}
              className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-mono text-[var(--text-secondary)]">
                  {item.provider}
                </span>
                <CitationBadge status={item.status} />
              </div>

              <p className="text-sm font-medium text-[var(--text-primary)]">
                {item.claim}
              </p>

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {item.explanation}
              </p>

              {(item.sourceTitle || item.sourceUrl) && (
                <div className="pt-2 border-t border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-[var(--text-secondary)]">
                    {item.sourceDomain && (
                      <span className="font-mono">{item.sourceDomain}</span>
                    )}
                    {item.publishedDate && (
                      <span> · {item.publishedDate}</span>
                    )}
                  </div>
                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      {item.sourceTitle || "View Source"}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
