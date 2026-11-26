"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  FileCheck2,
  GitCompareArrows,
  Globe,
  Loader2,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ComparisonMatrix } from "@/components/report/ComparisonMatrix";
import { CitationAuditList } from "@/components/report/CitationAuditList";
import { OnChainProofCard } from "@/components/report/OnChainProofCard";
import { MarkdownContent } from "@/components/report/MarkdownContent";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { VerificationReport } from "@/lib/contracts/api";
import {
  copyToClipboard,
  formatDateTime,
  formatUsdt,
  truncateAddress,
} from "@/lib/utils";

type ReportTab = "matrix" | "audit" | "onchain";

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const reportId = params?.id;

  const [report, setReport] = useState<VerificationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<ReportTab>("matrix");

  useEffect(() => {
    if (!reportId) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setErrorMessage(
            data.message || "Verification report not found or unavailable."
          );
          setReport(null);
          return;
        }
        setReport(data.report);
      } catch {
        if (!cancelled) {
          setErrorMessage("Unable to load verification report.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reportId]);

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(window.location.href);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && report) {
      try {
        await navigator.share({
          title: `Attestra Report: ${report.title}`,
          url: window.location.href,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }
    await handleCopyLink();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)]">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Workspace
          </Link>

          <Badge variant="neutral">
            <Globe className="h-3 w-3" />
            Publicly Accessible Report
          </Badge>
        </div>

        {loading && (
          <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-12 text-center space-y-3">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--accent-primary)]" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Loading verification report...
            </p>
          </div>
        )}

        {!loading && errorMessage && (
          <div className="rounded-lg border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-6 space-y-3">
            <div className="flex items-start gap-2.5 text-[var(--status-contradicted-text)]">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h1 className="text-base font-semibold">Report Not Found</h1>
                <p className="text-xs">{errorMessage}</p>
              </div>
            </div>
            <div>
              <Link href="/workspace">
                <Button size="sm" variant="outline">
                  Start a New Verification
                </Button>
              </Link>
            </div>
          </div>
        )}

        {!loading && report && (
          <div className="space-y-6">
            {/* 1. Compact Report Header */}
            <header className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">
                      {report.mode === "ask" ? "Ask & Verify" : "Audit a Draft"}
                    </Badge>
                    {report.selfVerified && (
                      <Badge variant="agreed">Self Agent ID Verified</Badge>
                    )}
                    <Badge variant="neutral">
                      {report.synthesis.confidenceSummary}
                    </Badge>
                  </div>
                  <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                    {report.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={handleCopyLink}>
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </>
                    )}
                  </Button>
                  <Button size="sm" onClick={handleNativeShare}>
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </Button>
                </div>
              </div>

              <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] whitespace-pre-wrap">
                <span className="font-semibold text-[var(--text-secondary)] mr-2">
                  Prompt:
                </span>
                {report.queryText}
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 pt-1 border-t border-[var(--border-default)]">
                <div>
                  <dt className="text-[var(--text-secondary)]">Date</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {formatDateTime(report.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-secondary)]">Wallet</dt>
                  <dd className="font-mono font-medium text-[var(--text-primary)]">
                    {truncateAddress(report.walletAddress, 6)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-secondary)]">Report ID</dt>
                  <dd className="font-mono font-medium text-[var(--text-primary)]">
                    {truncateAddress(report.id, 6)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-secondary)]">Payment</dt>
                  <dd className="font-mono font-semibold text-[var(--text-primary)]">
                    {formatUsdt(report.onchainProof.paymentAmountUsdt)}
                  </dd>
                </div>
              </dl>
            </header>

            {/* 2. Compact 3-Metric Summary Bar */}
            <section className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Model Agreement
                </p>
                <p className="font-mono text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                  {report.metrics.modelAgreementPercent}%
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Source Grounding
                </p>
                <p className="font-mono text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                  {report.metrics.sourcesGrounded} /{" "}
                  {report.metrics.sourcesChecked}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Contradictions
                </p>
                <p className="font-mono text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                  {report.metrics.contradictionsFlagged}
                </p>
              </div>
            </section>

            {/* 3. PRIMARY SECTION: Verified Step-by-Step Solution */}
            <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Verified Step-by-Step Answer
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Synthesized across {report.selectedModels?.length || 3}{" "}
                    models and external source checks.
                  </p>
                </div>
              </div>

              <MarkdownContent content={report.synthesis.finalAnswer} />
            </section>

            {/* 4. Organized Verification Audit Tabs (Eliminates Page Clutter) */}
            <section className="space-y-4">
              <div
                role="tablist"
                aria-label="Verification audit details"
                className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "matrix"}
                  onClick={() => setActiveTab("matrix")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "matrix"
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  Comparison Matrix ({report.steps.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "audit"}
                  onClick={() => setActiveTab("audit")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "audit"
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  Audit Notes &amp; Citations ({report.citations.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "onchain"}
                  onClick={() => setActiveTab("onchain")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "onchain"
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  On-Chain Proof
                </button>
              </div>

              {activeTab === "matrix" && (
                <ComparisonMatrix
                  steps={report.steps}
                  selectedModels={report.selectedModels}
                />
              )}

              {activeTab === "audit" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {report.synthesis.keyCorrections.length > 0 && (
                      <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                          Key Corrections
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                          {report.synthesis.keyCorrections.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {report.synthesis.missingReasoning.length > 0 && (
                      <div className="rounded-lg border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-4 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--status-missing-text)]">
                          Missing Reasoning Identified
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--status-missing-text)]">
                          {report.synthesis.missingReasoning.map(
                            (item, idx) => (
                              <li key={idx}>{item}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}

                    {report.synthesis.contradictionsIdentified.length > 0 && (
                      <div className="rounded-lg border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-4 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--status-contradicted-text)]">
                          Contradictions Identified
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--status-contradicted-text)]">
                          {report.synthesis.contradictionsIdentified.map(
                            (item, idx) => (
                              <li key={idx}>{item}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}

                    {report.synthesis.limitations.length > 0 && (
                      <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                          Evidence-Based Limitations
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                          {report.synthesis.limitations.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <CitationAuditList citations={report.citations} />
                </div>
              )}

              {activeTab === "onchain" && (
                <OnChainProofCard proof={report.onchainProof} />
              )}
            </section>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
