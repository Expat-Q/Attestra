"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { getModelLabel } from "@/lib/ai/catalog";
import type { AlignedStep, StepAlignmentOutcome } from "@/lib/contracts/api";

interface ComparisonMatrixProps {
  steps: AlignedStep[];
  selectedModels?: string[];
}

function OutcomeBadge({ outcome }: { outcome: StepAlignmentOutcome }) {
  if (outcome === "agreed") return <Badge variant="agreed">Agreed</Badge>;
  if (outcome === "missing_in_some")
    return <Badge variant="missing">Missing in Some</Badge>;
  return <Badge variant="contradicted">Contradictory</Badge>;
}

export function ComparisonMatrix({
  steps,
  selectedModels,
}: ComparisonMatrixProps) {
  const [filter, setFilter] = useState<"all" | StepAlignmentOutcome>("all");
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>(
    {}
  );

  const models =
    selectedModels && selectedModels.length > 0
      ? selectedModels
      : Object.keys(steps[0]?.models || {});

  const toggleExpand = (stepNumber: number) => {
    setExpandedSteps((prev) => ({
      ...prev,
      [stepNumber]: !prev[stepNumber],
    }));
  };

  const filteredSteps =
    filter === "all" ? steps : steps.filter((s) => s.outcome === filter);

  return (
    <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[var(--border-default)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Step-by-Step Comparison Matrix
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Click any step to expand the full reasoning from each independent
            model.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "all", label: `All (${steps.length})` },
              {
                key: "agreed",
                label: `Agreed (${
                  steps.filter((s) => s.outcome === "agreed").length
                })`,
              },
              {
                key: "missing_in_some",
                label: `Missing (${
                  steps.filter((s) => s.outcome === "missing_in_some").length
                })`,
              },
              {
                key: "contradictory",
                label: `Contradictory (${
                  steps.filter((s) => s.outcome === "contradictory").length
                })`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                filter === tab.key
                  ? "border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                  : "border-[var(--border-default)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop & Tablet Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
              <th className="py-3 pl-5 pr-3 font-medium w-16">Step</th>
              <th className="py-3 px-3 font-medium min-w-[200px]">
                Claim / Reasoning
              </th>
              {models.map((modelId) => (
                <th key={modelId} className="py-3 px-3 font-medium min-w-[140px]">
                  {getModelLabel(modelId)}
                </th>
              ))}
              <th className="py-3 pl-3 pr-5 font-medium text-right w-36">
                Result
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {filteredSteps.map((step) => {
              const isExpanded = Boolean(expandedSteps[step.stepNumber]);
              return (
                <React.Fragment key={step.stepNumber}>
                  <tr
                    onClick={() => toggleExpand(step.stepNumber)}
                    className="hover:bg-[var(--bg-elevated)]/60 transition-colors cursor-pointer align-top"
                  >
                    <td className="py-3.5 pl-5 pr-3 font-mono font-semibold text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                        #{step.stepNumber}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-[var(--text-primary)]">
                      {step.claim}
                    </td>
                    {models.map((modelId) => {
                      const m = step.models[modelId] || {
                        present: false,
                        summary: "Omitted",
                        fullReasoning: "",
                      };
                      return (
                        <td
                          key={modelId}
                          className="py-3.5 px-3 text-[var(--text-secondary)]"
                        >
                          {m.present ? (
                            <span>{m.summary}</span>
                          ) : (
                            <span className="italic text-[var(--status-missing-text)]">
                              Step omitted
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <OutcomeBadge outcome={step.outcome} />
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-[var(--bg-main)]">
                      <td colSpan={models.length + 3} className="px-5 py-4">
                        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                          {models.map((modelId) => {
                            const m = step.models[modelId] || {
                              present: false,
                              summary: "Omitted",
                              fullReasoning: "",
                            };
                            return (
                              <div
                                key={modelId}
                                className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                    {getModelLabel(modelId)}
                                  </span>
                                  <Badge
                                    variant={m.present ? "agreed" : "missing"}
                                  >
                                    {m.present ? "Included" : "Omitted"}
                                  </Badge>
                                </div>
                                <p className="text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                                  {m.fullReasoning || m.summary}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                        {step.notes && (
                          <p className="mt-3 text-xs text-[var(--text-secondary)]">
                            <span className="font-semibold text-[var(--text-primary)]">
                              Alignment Note:{" "}
                            </span>
                            {step.notes}
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card Layout */}
      <div className="md:hidden divide-y divide-[var(--border-default)]">
        {filteredSteps.map((step) => {
          const isExpanded = Boolean(expandedSteps[step.stepNumber]);
          return (
            <div key={step.stepNumber} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
                  Step #{step.stepNumber}
                </span>
                <OutcomeBadge outcome={step.outcome} />
              </div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {step.claim}
              </p>
              <button
                type="button"
                onClick={() => toggleExpand(step.stepNumber)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] cursor-pointer"
              >
                {isExpanded ? "Hide model reasoning" : "Inspect model reasoning"}
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>

              {isExpanded && (
                <div className="space-y-2.5 pt-1">
                  {models.map((modelId) => {
                    const m = step.models[modelId] || {
                      present: false,
                      summary: "Omitted",
                      fullReasoning: "",
                    };
                    return (
                      <div
                        key={modelId}
                        className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold truncate">
                            {getModelLabel(modelId)}
                          </span>
                          <span className="text-[var(--text-secondary)] shrink-0">
                            {m.present ? "Included" : "Omitted"}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          {m.fullReasoning || m.summary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredSteps.length === 0 && (
        <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
          No steps match the selected filter.
        </div>
      )}
    </section>
  );
}
