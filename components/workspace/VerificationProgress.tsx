"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { getModelLabel } from "@/lib/ai/catalog";
import type {
  ExecutionStatus,
  ExternalSourceName,
  VerificationProgressState,
} from "@/lib/contracts/api";

interface VerificationProgressProps {
  progress: VerificationProgressState;
  errorMessage?: string | null;
  onRetry?: () => void;
  onCancel?: () => void;
}

const SOURCES: ExternalSourceName[] = ["Tavily Search", "arXiv", "Celo Buy"];

function StatusIcon({ status }: { status: ExecutionStatus }) {
  if (status === "completed") {
    return (
      <CheckCircle2 className="h-4 w-4 text-[var(--status-agreed-text)] shrink-0" />
    );
  }
  if (status === "running") {
    return (
      <Loader2 className="h-4 w-4 text-[var(--accent-primary)] animate-spin shrink-0" />
    );
  }
  if (status === "failed") {
    return (
      <AlertCircle className="h-4 w-4 text-[var(--status-contradicted-text)] shrink-0" />
    );
  }
  return <Circle className="h-4 w-4 text-[var(--text-secondary)] shrink-0" />;
}

function StatusLabel({ status }: { status: ExecutionStatus }) {
  if (status === "completed") return <Badge variant="agreed">Completed</Badge>;
  if (status === "running") return <Badge variant="accent">Running</Badge>;
  if (status === "failed")
    return <Badge variant="contradicted">Failed</Badge>;
  return <Badge variant="neutral">Pending</Badge>;
}

export function VerificationProgress({
  progress,
  errorMessage,
  onRetry,
  onCancel,
}: VerificationProgressProps) {
  const models = progress.selectedModels;
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (errorMessage || progress.synthesis.status === "completed") return;
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsedSec((Date.now() - start) / 1000);
    }, 100);
    return () => clearInterval(timer);
  }, [errorMessage, progress.synthesis.status]);

  const stageStep =
    progress.synthesis.status === "completed" ||
    progress.synthesis.status === "running"
      ? 4
      : progress.stage === "stage_3_grounding"
      ? 3
      : progress.stage === "stage_2_alignment"
      ? 2
      : 1;

  const progressPct =
    progress.synthesis.status === "completed"
      ? 100
      : stageStep === 4
      ? 88
      : stageStep === 3
      ? 65
      : stageStep === 2
      ? 42
      : 18;

  const stepperLabels = [
    { step: 1, label: "1. Models" },
    { step: 2, label: "2. Align" },
    { step: 3, label: "3. Ground" },
    { step: 4, label: "4. Synthesize" },
  ];

  return (
    <div className="animate-fade-up space-y-5">
      {/* Live 4-Stage Stepper + Elapsed Timer */}
      <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            {!errorMessage && progress.synthesis.status !== "completed" && (
              <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)] animate-pulse" />
            )}
            <span>
              {errorMessage
                ? "Verification Paused"
                : progress.synthesis.status === "completed"
                ? "Verification Complete"
                : "Running 4-Stage Verification Pipeline"}
            </span>
          </div>
          <span className="font-mono text-[var(--text-secondary)]">
            {elapsedSec.toFixed(1)}s
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-default)]">
          <div
            className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-4 gap-2 text-[11px] font-mono">
          {stepperLabels.map((item) => {
            const isDone =
              progress.synthesis.status === "completed" ||
              stageStep > item.step;
            const isCurrent =
              !errorMessage &&
              progress.synthesis.status !== "completed" &&
              stageStep === item.step;
            return (
              <div
                key={item.step}
                className={`truncate transition-colors ${
                  isDone
                    ? "text-[var(--status-agreed-text)] font-medium"
                    : isCurrent
                    ? "text-[var(--accent-primary)] font-semibold"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {isDone ? "✓ " : isCurrent ? "• " : ""}
                {item.label}
              </div>
            );
          })}
        </div>
      </div>
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-4 space-y-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-[var(--status-contradicted-text)]">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Verification Interrupted</p>
              <p className="mt-0.5 text-xs">{errorMessage}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onRetry && (
              <Button size="sm" variant="outline" onClick={onRetry}>
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Verification
              </Button>
            )}
            {onCancel && (
              <Button size="sm" variant="ghost" onClick={onCancel}>
                Back to Editor
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Stage 1: Independent AI Analysis */}
      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
            STAGE 01
          </span>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Independent AI Analysis
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Three selected models process your input independently in parallel.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {models.map((modelId) => {
            const state = progress.models[modelId] || { status: "pending" };
            return (
              <div
                key={modelId}
                className={`rounded-md border bg-[var(--bg-main)] p-3.5 space-y-2 transition-all duration-300 ${
                  state.status === "running"
                    ? "border-[var(--accent-primary)]/45"
                    : state.status === "completed"
                    ? "border-[var(--status-agreed-border)]"
                    : "border-[var(--border-default)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
                    <StatusIcon status={state.status} />
                    <span className="truncate">{getModelLabel(modelId)}</span>
                  </span>
                  <StatusLabel status={state.status} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {state.status === "completed" && state.latencyMs
                    ? `Completed in ${(state.latencyMs / 1000).toFixed(1)}s`
                    : state.status === "failed"
                    ? state.error || "Model unavailable"
                    : state.status === "running"
                    ? "Generating independent reasoning..."
                    : "Waiting in queue"}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage 2: Step Extraction & Alignment */}
      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <StatusIcon status={progress.alignment.status} />
            <div>
              <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                STAGE 02
              </span>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Step Extraction &amp; Alignment
              </h2>
            </div>
          </div>
          <StatusLabel status={progress.alignment.status} />
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Extracting atomic reasoning steps and aligning claims across your
          selected models.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="agreed">
            Agreed: {progress.alignment.agreedCount ?? "—"}
          </Badge>
          <Badge variant="missing">
            Missing in Some: {progress.alignment.missingCount ?? "—"}
          </Badge>
          <Badge variant="contradicted">
            Contradictory: {progress.alignment.contradictoryCount ?? "—"}
          </Badge>
        </div>
      </section>

      {/* Stage 3: External Research & Fact Checking */}
      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
            STAGE 03
          </span>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            External Research &amp; Fact Checking
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Verifying disputed claims and citations against live external
            sources.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SOURCES.map((source) => {
            const state = progress.grounding[source];
            return (
              <div
                key={source}
                className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <StatusIcon status={state.status} />
                    {source}
                  </span>
                  <StatusLabel status={state.status} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {state.error && state.status === "failed"
                    ? state.error
                    : state.resultsFound !== undefined
                    ? [
                        state.resultsFound === 0
                          ? "No results found"
                          : `${state.resultsFound} result${
                              state.resultsFound === 1 ? "" : "s"
                            } found`,
                        state.detail,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : state.detail
                    ? state.detail
                    : state.status === "running"
                    ? "Querying source..."
                    : "Pending alignment"}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage 4: Calibrated Synthesis */}
      <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <StatusIcon status={progress.synthesis.status} />
            <div>
              <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                STAGE 04
              </span>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Calibrated Synthesis &amp; Report
              </h2>
            </div>
          </div>
          <StatusLabel status={progress.synthesis.status} />
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Compiling final calibrated synthesis, confidence indicators, and
          onchain transaction proof.
        </p>
      </section>
    </div>
  );
}
