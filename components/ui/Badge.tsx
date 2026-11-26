import React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "agreed"
  | "missing"
  | "contradicted"
  | "neutral"
  | "accent";

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}

export function Badge({
  variant = "neutral",
  className,
  children,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium leading-5 whitespace-normal sm:whitespace-nowrap max-w-full",
        {
          "bg-[var(--status-agreed-bg)] text-[var(--status-agreed-text)] border-[var(--status-agreed-border)]":
            variant === "agreed",
          "bg-[var(--status-missing-bg)] text-[var(--status-missing-text)] border-[var(--status-missing-border)]":
            variant === "missing",
          "bg-[var(--status-contradicted-bg)] text-[var(--status-contradicted-text)] border-[var(--status-contradicted-border)]":
            variant === "contradicted",
          "bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)] border-[var(--status-neutral-border)]":
            variant === "neutral",
          "bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--status-agreed-border)]":
            variant === "accent",
        },
        className
      )}
    >
      {children}
    </span>
  );
}
