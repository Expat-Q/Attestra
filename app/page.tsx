import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  GitCompareArrows,
  Globe,
  KeyRound,
  Layers,
  Scale,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { Badge } from "@/components/ui/Badge";
import { Reveal } from "@/components/ui/Reveal";
import { InteractiveMatrixPreview } from "@/components/landing/InteractiveMatrixPreview";

const STAGES = [
  {
    step: "01",
    title: "Independent AI Analysis",
    description:
      "Three independent model families solve the prompt or audit your draft in parallel—preventing cross-model contamination.",
    icon: Layers,
  },
  {
    step: "02",
    title: "Step-by-Step Comparison",
    description:
      "Reasoning steps are extracted and aligned side-by-side to expose consensus, omitted assumptions, and direct contradictions.",
    icon: GitCompareArrows,
  },
  {
    step: "03",
    title: "Live Research Verification",
    description:
      "Disputed claims and citations are checked against live Tavily Search, arXiv papers, and Celo Buy data sources.",
    icon: Globe,
  },
  {
    step: "04",
    title: "Calibrated Final Report",
    description:
      "Receive a structured synthesis with decomposed agreement and grounding metrics, plus a shareable report URL.",
    icon: FileSearch,
  },
];

const DIFFERENTIATORS = [
  {
    title: "Three Independent Model Families",
    body: "Avoids single-model blind spots by running structurally distinct frontier or free-tier models in parallel.",
    icon: Layers,
  },
  {
    title: "Transparent Reasoning Comparison",
    body: "Inspect every step across all three models instead of trusting an opaque single-paragraph summary.",
    icon: GitCompareArrows,
  },
  {
    title: "External Source Verification",
    body: "Empirical claims and citations are tested against live web and arXiv records, not model memory.",
    icon: Globe,
  },
  {
    title: "Missing & Contradictory Steps Flagged",
    body: "Detects skipped derivation steps, unstated edge cases, and conflicting factual assertions.",
    icon: Scale,
  },
  {
    title: "Sybil-Proof Subsidized Access",
    body: "Self Agent ID zero-knowledge proofs let real humans unlock $0.02 subsidized audits without bot abuse.",
    icon: ShieldCheck,
  },
  {
    title: "Shareable Verification Reports",
    body: "Every completed audit generates a permanent, publicly verifiable report with onchain payment proof.",
    icon: Share2,
  },
];

const INFRASTRUCTURE = [
  {
    name: "Celo Mainnet",
    role: "Sub-cent, fast-finality settlement layer for USDT verification payments.",
  },
  {
    name: "ERC-8004 Agent Identity",
    role: "Onchain verifiable identity registry for the Attestra verification agent.",
  },
  {
    name: "Self Agent ID",
    role: "Zero-knowledge proof of humanity unlocking Sybil-resistant subsidized pricing.",
  },
  {
    name: "Altana Session Keys",
    role: "Non-custodial, user-capped keys revocable in one onchain transaction.",
  },
  {
    name: "x402 Payments",
    role: "Gasless HTTP-native per-query stablecoin settlement without subscriptions.",
  },
  {
    name: "ERC-8021 Attribution",
    role: "Transparent onchain attribution tags attached to every mainnet transaction.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
          <div
            aria-hidden="true"
            className="attestra-hero-grid pointer-events-none absolute inset-0"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 space-y-5">
                <div className="animate-fade-up">
                  <Badge variant="accent">
                    Multi-AI Verification Protocol on Celo Mainnet
                  </Badge>
                </div>
                <h1
                  style={{ animationDelay: "70ms" }}
                  className="animate-fade-up text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[44px] leading-[1.12]"
                >
                  Don&apos;t Just Trust the Answer. Verify It.
                </h1>
                <p
                  style={{ animationDelay: "140ms" }}
                  className="animate-fade-up text-base leading-relaxed text-[var(--text-secondary)] max-w-xl"
                >
                  Verify academic answers and research drafts using three
                  independent AI models, live research sources, and transparent
                  step-by-step comparisons.
                </p>
                <div
                  style={{ animationDelay: "210ms" }}
                  className="animate-fade-up flex flex-col sm:flex-row gap-3 pt-1"
                >
                  <Link
                    href="/workspace"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-5 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-all duration-150 hover:-translate-y-0.5"
                  >
                    Start Verifying
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#how-it-works"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    See How It Works
                  </a>
                </div>
              </div>

              <div
                style={{ animationDelay: "160ms" }}
                className="animate-fade-up lg:col-span-6"
              >
                <InteractiveMatrixPreview />
              </div>
            </div>

            {/* Celo Agent Protocol Telemetry Strip */}
            <div
              style={{ animationDelay: "260ms" }}
              className="animate-fade-up mt-10 grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-main)] p-3.5 text-xs sm:grid-cols-4"
            >
              <div className="space-y-0.5">
                <span className="text-[var(--text-secondary)]">Network</span>
                <p className="font-mono font-medium text-[var(--text-primary)]">
                  Celo Mainnet (42220)
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[var(--text-secondary)]">
                  Payment Rail
                </span>
                <p className="font-mono font-medium text-[var(--text-primary)]">
                  x402 Gasless USDT
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[var(--text-secondary)]">
                  Agent Identity
                </span>
                <p className="font-mono font-medium">
                  <Link
                    href="/agent-card.json"
                    className="text-[var(--accent-primary)] hover:underline"
                  >
                    ERC-8004 Card
                  </Link>
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[var(--text-secondary)]">
                  Attribution
                </span>
                <p className="font-mono font-medium text-[var(--text-primary)]">
                  ERC-8021 Tagged
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                How It Works
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                A deterministic four-stage pipeline engineered to surface
                reasoning gaps rather than mask them.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {STAGES.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.step} delayMs={idx * 70}>
                    <div className="h-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/40 hover:shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                          STAGE {item.step}
                        </span>
                        <Icon className="h-4 w-4 text-[var(--text-secondary)]" />
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.description}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why Attestra (Balanced 3x2) */}
        <section
          id="verification-process"
          className="border-y border-[var(--border-default)] bg-[var(--bg-surface)] py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Why Attestra
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Built as a verification layer for students and researchers—not a
                single-model chat wrapper.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {DIFFERENTIATORS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.title} delayMs={(idx % 3) * 65}>
                    <div className="h-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-main)] p-5 space-y-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/40 hover:shadow-xs">
                      <Icon className="h-4 w-4 text-[var(--accent-primary)]" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.body}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Pay-Per-Verification Pricing
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Settled per request in USDT on Celo Mainnet via x402. Eligibility,
                selected model ensemble, and daily quota determine the charged
                rate (Free Test ensembles run at $0.00).
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Verified Human (Self Agent ID)
                  </h3>
                  <Badge variant="agreed" className="whitespace-nowrap">
                    Subsidized Tier
                  </Badge>
                </div>
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-semibold text-[var(--text-primary)]">
                      From $0.02
                    </span>
                    <span className="font-mono text-sm font-medium text-[var(--text-secondary)]">
                      USD₮ / paid audit
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Plus $0.00 Free Test preset · up to 10 verifications/day
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span>
                      <strong>Balanced Fast:</strong> $0.02 USD₮ for first
                      3/day, then $0.05 USD₮
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span>
                      <strong>Frontier Deep Audit:</strong> $0.06 USD₮ for first
                      3/day, then $0.08 USD₮
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <span>
                      <strong>Free Test (:free):</strong> $0.00 USD₮ · 10/day
                      limit via ZK proof-of-humanity
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Unverified Wallet
                  </h3>
                  <Badge variant="neutral" className="whitespace-nowrap">
                    Standard Rate
                  </Badge>
                </div>
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-semibold text-[var(--text-primary)]">
                      From $0.10
                    </span>
                    <span className="font-mono text-sm font-medium text-[var(--text-secondary)]">
                      USD₮ / paid audit
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Plus $0.00 Free Test preset · 2 verifications/day limit
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
                  <li className="flex items-start gap-2">
                    <KeyRound className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                    <span>
                      <strong>Balanced Fast:</strong> $0.10 USD₮ per audit
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <KeyRound className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                    <span>
                      <strong>Frontier Deep Audit:</strong> $0.15 USD₮ per audit
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <KeyRound className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                    <span>
                      <strong>Free Test (:free):</strong> $0.00 USD₮ · verify
                      Self Agent ID anytime for 10/day
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Trust & Infrastructure */}
        <section className="border-t border-[var(--border-default)] bg-[var(--bg-surface)] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Trust &amp; Infrastructure
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Every identity check, spend cap, and payment settles
                transparently on Celo Mainnet.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INFRASTRUCTURE.map((item, idx) => (
                <Reveal key={item.name} delayMs={(idx % 3) * 60}>
                  <div className="h-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-main)] p-4 space-y-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/40">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.name}
                    </h3>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.role}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA (Consistent Left-Aligned Grid) */}
        <section className="border-t border-[var(--border-default)] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <div className="flex flex-col gap-5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5 max-w-xl">
                  <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                    Make Every Answer Accountable.
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Connect your wallet on Celo Mainnet, run a three-model audit,
                    and inspect every reasoning step before citing or submitting.
                  </p>
                </div>
                <Link
                  href="/workspace"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-6 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] transition-all duration-150 hover:-translate-y-0.5"
                >
                  Verify Your First Answer
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
