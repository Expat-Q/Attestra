import React from "react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <img
                src="/attestra-mark.png"
                alt="Attestra logo"
                className="h-7 w-7 rounded-md object-contain"
              />
              <span>Attestra</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Multi-AI academic research and assignment verification built on
              Celo Mainnet. Don&apos;t just trust an answer—verify how it was
              reached.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Product
            </h3>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <a
                  href="#how-it-works"
                  className="hover:text-[var(--text-primary)]"
                >
                  How It Works
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  className="hover:text-[var(--text-primary)]"
                >
                  Pricing &amp; Quotas
                </a>
              </li>
              <li>
                <Link
                  href="/workspace"
                  className="hover:text-[var(--text-primary)]"
                >
                  Verification Workspace
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Network
            </h3>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>Celo Mainnet (Chain ID: 42220)</li>
              <li>Settlement Asset: USD₮</li>
              <li>Identity: ERC-8004 &amp; Self Agent ID</li>
              <li>Session Keys: Altana Protocol</li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Documentation
            </h3>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <a
                  href="https://docs.celo.org/build-on-celo/build-with-ai/overview"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  Celo Build with AI Docs
                </a>
              </li>
              <li>
                <a
                  href="https://docs.self.xyz/docs/agent-id/overview/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  Self Agent ID Docs
                </a>
              </li>
              <li>
                <a
                  href="https://docs.altana.network"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  Altana Wallets Docs
                </a>
              </li>
              <li>
                <a
                  href="https://x402.celo.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  x402 on Celo
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-default)] pt-6 text-xs text-[var(--text-secondary)] sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Attestra. Built for Celo Agents Open for Business.</p>
          <p>Settled on Celo Mainnet with ERC-8021 Attribution.</p>
        </div>
      </div>
    </footer>
  );
}
