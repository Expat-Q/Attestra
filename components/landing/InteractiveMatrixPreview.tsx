"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

type FlowPhase = "prompt" | "pipeline" | "matrix";

interface PreviewScenario {
  id: "stem" | "citation" | "code";
  label: string;
  mode: string;
  promptText: string;
  models: string;
  agreement: string;
  grounded: string;
  rows: Array<{
    step: string;
    claim: string;
    status: "agreed" | "missing" | "contradicted";
    statusLabel: string;
    detail: string;
  }>;
}

const SCENARIOS: PreviewScenario[] = [
  {
    id: "stem",
    label: "STEM Proof",
    mode: "Ask & Verify",
    promptText:
      "Prove that the sum of the first n odd positive integers equals n² for all n ≥ 0.",
    models: "3 Models · Math & Logic",
    agreement: "67%",
    grounded: "2/3",
    rows: [
      {
        step: "Step 1",
        claim: "Inductive step for sum of first n odd integers = n²",
        status: "agreed",
        statusLabel: "Agreed",
        detail:
          "All 3 models independently derived (k² + (2k + 1)) = (k + 1)².",
      },
      {
        step: "Step 2",
        claim: "Boundary condition check for n = 0 base case",
        status: "missing",
        statusLabel: "Missing in Some",
        detail:
          "Two models started at n = 1 and omitted the empty-sum n = 0 edge case.",
      },
      {
        step: "Step 3",
        claim: "Domain restriction to non-negative integers",
        status: "agreed",
        statusLabel: "Agreed",
        detail:
          "All 3 models explicitly stated k ∈ ℤ≥0 before generalizing.",
      },
    ],
  },
  {
    id: "citation",
    label: "Citation Audit",
    mode: "Audit a Draft",
    promptText:
      "Check arXiv:2502.20379 claims and the 2024 clinical trial sample size (N=420 vs N=1,200).",
    models: "3 Models · arXiv + Tavily",
    agreement: "67%",
    grounded: "2/3",
    rows: [
      {
        step: "Step 1",
        claim: "Aspect Verifiers scale test-time compute (arXiv:2502.20379)",
        status: "agreed",
        statusLabel: "Agreed",
        detail:
          "Confirmed directly against arXiv:2502.20379 abstract and authors.",
      },
      {
        step: "Step 2",
        claim: "2024 clinical trial sample size assertion",
        status: "contradicted",
        statusLabel: "Contradictory",
        detail:
          "Model A cited N=420 while Model B cited N=1,200; live search flagged N=1,200.",
      },
      {
        step: "Step 3",
        claim: "Weak-to-strong verifier generalization claim",
        status: "agreed",
        statusLabel: "Agreed",
        detail: "Verified against Multi-Agent Verification benchmark findings.",
      },
    ],
  },
  {
    id: "code",
    label: "Code Audit",
    mode: "Audit a Draft",
    promptText:
      "Verify whether Array.prototype.sort() without a comparator sorts numbers numerically.",
    models: "3 Models · JS / TypeScript",
    agreement: "33%",
    grounded: "3/3",
    rows: [
      {
        step: "Step 1",
        claim: "Array.prototype.sort() without comparator sorts numerically",
        status: "contradicted",
        statusLabel: "Contradictory",
        detail:
          "Flagged as false: default .sort() converts elements to UTF-16 strings ([10, 2]).",
      },
      {
        step: "Step 2",
        claim: "In-place mutation side effect on original array",
        status: "missing",
        statusLabel: "Missing in Some",
        detail:
          "One model omitted that .sort() mutates the input array unless .toSorted() is used.",
      },
      {
        step: "Step 3",
        claim: "Explicit numeric comparator (a, b) => a - b fix",
        status: "agreed",
        statusLabel: "Agreed",
        detail: "All 3 models recommended (a, b) => a - b for numeric ordering.",
      },
    ],
  },
];

export function InteractiveMatrixPreview() {
  const [activeId, setActiveId] = useState<PreviewScenario["id"]>("stem");
  const [phase, setPhase] = useState<FlowPhase>("prompt");
  const [expandedStep, setExpandedStep] = useState<string | null>("Step 2");
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const delay =
      phase === "prompt" ? 2200 : phase === "pipeline" ? 2400 : 4200;
    const timer = setTimeout(() => {
      if (phase === "prompt") {
        setPhase("pipeline");
      } else if (phase === "pipeline") {
        const current =
          SCENARIOS.find((s) => s.id === activeId) || SCENARIOS[0];
        const flagged =
          current.rows.find((r) => r.status !== "agreed") ?? current.rows[0];
        setExpandedStep(flagged.step);
        setPhase("matrix");
      } else {
        const idx = SCENARIOS.findIndex((s) => s.id === activeId);
        const next = SCENARIOS[(idx + 1) % SCENARIOS.length];
        setActiveId(next.id);
        setPhase("prompt");
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [isPaused, phase, activeId]);

  const scenario = SCENARIOS.find((s) => s.id === activeId) || SCENARIOS[0];
  const agreementPct = Number.parseInt(scenario.agreement, 10) || 67;

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="mx-auto w-full max-w-[390px] rounded-[34px] border-[6px] border-[#18231F] dark:border-[#2a3730] bg-[var(--bg-main)] shadow-xl overflow-hidden transition-transform duration-300 hover:-translate-y-0.5"
    >
      {/* Phone Status Bar + Dynamic Island */}
      <div className="flex items-center justify-between bg-[var(--bg-surface)] px-5 pt-2.5 pb-1.5 text-[10px] font-mono text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">9:41</span>
        <div className="h-3.5 w-20 rounded-full bg-[#18231F] dark:bg-[#0d120f]" />
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)] animate-pulse" />
          Celo
        </span>
      </div>

      {/* Attestra In-App Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2">
        <div className="flex items-center gap-1.5">
          <img
            src="/attestra-mark.png"
            alt="Attestra"
            className="h-4 w-4 rounded-sm object-contain"
          />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Attestra
          </span>
        </div>
        <span className="rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
          x402 · $0.02 USD₮
        </span>
      </div>

      {/* Scenario Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5">
        {SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setIsPaused(true);
              setActiveId(item.id);
              const flagged =
                item.rows.find((r) => r.status !== "agreed") ?? item.rows[0];
              setExpandedStep(flagged.step);
            }}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer truncate ${
              activeId === item.id
                ? "bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* End-to-End Flow Phase Pills */}
      <div className="grid grid-cols-3 gap-1 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[10px] font-mono">
        {(
          [
            { id: "prompt", label: "1. Prompt" },
            { id: "pipeline", label: "2. Pipeline" },
            { id: "matrix", label: "3. Matrix" },
          ] as const
        ).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setIsPaused(true);
              setPhase(p.id);
            }}
            className={`rounded py-0.5 text-center transition-colors cursor-pointer ${
              phase === p.id
                ? "bg-[var(--bg-surface)] text-[var(--accent-primary)] font-semibold shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Phone Screen Body (Matches Actual Attestra Flow) */}
      <div className="min-h-[252px] bg-[var(--bg-main)]">
        {phase === "prompt" && (
          <div className="animate-fade-up p-4 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-0.5 font-medium text-[var(--text-primary)]">
                {scenario.mode}
              </span>
              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                {scenario.models}
              </span>
            </div>

            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Research Question / Draft
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                {scenario.promptText}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                3 Models · Self ID Ready
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-medium text-white shadow-xs">
                <Send className="h-3 w-3" />
                Verify Answer
              </span>
            </div>
          </div>
        )}

        {phase === "pipeline" && (
          <div className="animate-fade-up p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
              <span>Running 4-Stage Pipeline</span>
              <span className="text-[var(--accent-primary)] font-semibold">
                78%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-default)]">
              <div className="h-full w-4/5 rounded-full bg-[var(--accent-primary)] transition-all duration-500" />
            </div>

            <div className="space-y-2 pt-1 text-xs">
              {[
                {
                  label: "Stage 01 · 3 Independent Models",
                  detail: "Claude · Gemini · DeepSeek",
                  done: true,
                },
                {
                  label: "Stage 02 · Step Alignment",
                  detail: "Extracting & comparing steps",
                  done: true,
                },
                {
                  label: "Stage 03 · Citation Grounding",
                  detail: "Tavily + arXiv + Celo Buy",
                  done: true,
                },
                {
                  label: "Stage 04 · Calibrated Synthesis",
                  detail: "Building final matrix & proof...",
                  done: false,
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2"
                >
                  <div>
                    <div className="text-[11px] font-medium text-[var(--text-primary)]">
                      {s.label}
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      {s.detail}
                    </div>
                  </div>
                  {s.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-agreed-text)]" />
                  ) : (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-primary)]" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === "matrix" && (
          <div className="animate-fade-up">
            {/* Animated Consensus Bar */}
            <div className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
                <span>{scenario.models}</span>
                <span className="text-[var(--text-primary)] font-semibold">
                  Agreement {scenario.agreement}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-default)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500 ease-out"
                  style={{ width: `${agreementPct}%` }}
                />
              </div>
            </div>

            {/* Step Rows */}
            <div className="divide-y divide-[var(--border-default)] text-xs">
              {scenario.rows.map((row) => {
                const isOpen = expandedStep === row.step;
                return (
                  <div key={row.step} className="bg-[var(--bg-surface)]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaused(true);
                        setExpandedStep(isOpen ? null : row.step);
                      }}
                      className="flex w-full items-start justify-between gap-2 px-4 py-2.5 text-left hover:bg-[var(--bg-elevated)]/50 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-secondary)]">
                          {isOpen ? (
                            <ChevronDown className="h-3 w-3 shrink-0" />
                          ) : (
                            <ChevronRight className="h-3 w-3 shrink-0" />
                          )}
                          <span>{row.step}</span>
                        </div>
                        <p className="text-xs font-medium leading-snug text-[var(--text-primary)]">
                          {row.claim}
                        </p>
                      </div>
                      <Badge variant={row.status} className="shrink-0 mt-0.5">
                        {row.statusLabel}
                      </Badge>
                    </button>
                    {isOpen && (
                      <div className="animate-fade-up border-t border-[var(--border-default)] bg-[var(--bg-main)] px-4 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {row.detail}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer + Phone Home Indicator */}
      <div className="border-t border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 pt-2 pb-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
          <span>{isPaused ? "Paused · Tap to inspect" : "Live Demo · Auto-cycling"}</span>
          <span className="text-[var(--text-primary)]">
            Grounded: {scenario.grounded}
          </span>
        </div>
        <div className="mx-auto h-1 w-24 rounded-full bg-[var(--border-default)]" />
      </div>
    </div>
  );
}
