"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAccount, useChainId } from "wagmi";
import { Menu, Wallet, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { WalletModal } from "@/components/wallet/WalletModal";
import { CELO_MAINNET_CHAIN_ID } from "@/lib/celo/wagmi";
import { useAltana } from "@/components/providers/AltanaProvider";
import { truncateAddress } from "@/lib/utils";

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const { address: wagmiAddress, isConnected: isWagmiConnected } = useAccount();
  const { altanaAddress } = useAltana();
  const chainId = useChainId();

  const activeAddress = altanaAddress || wagmiAddress;
  const isConnected = Boolean(activeAddress);
  const isWrongNetwork =
    !altanaAddress && isWagmiConnected && chainId !== CELO_MAINNET_CHAIN_ID;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[var(--text-primary)] font-semibold tracking-tight"
          >
            <img
              src="/attestra-mark.png"
              alt="Attestra logo"
              className="h-8 w-8 rounded-md object-contain"
            />
            <span className="text-base font-semibold tracking-tight">Attestra</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm text-[var(--text-secondary)]"
          >
            <a
              href="#how-it-works"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              How It Works
            </a>
            <a
              href="#verification-process"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Verification Process
            </a>
            <a
              href="#pricing"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Pricing
            </a>
            <Link
              href="/workspace"
              className="hover:text-[var(--text-primary)] transition-colors font-medium text-[var(--text-primary)]"
            >
              Workspace
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <ThemeToggle />
            <Button
              variant={isWrongNetwork ? "danger" : "outline"}
              size="sm"
              onClick={() => setWalletOpen(true)}
            >
              <Wallet className="h-3.5 w-3.5" />
              {isConnected
                ? isWrongNetwork
                  ? "Wrong Network"
                  : truncateAddress(activeAddress || "")
                : "Connect Wallet"}
            </Button>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-4 space-y-3">
            <nav className="flex flex-col space-y-2.5 text-sm">
              <a
                href="#how-it-works"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                How It Works
              </a>
              <a
                href="#verification-process"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Verification Process
              </a>
              <a
                href="#pricing"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Pricing
              </a>
              <Link
                href="/workspace"
                onClick={() => setMobileOpen(false)}
                className="py-1 font-medium text-[var(--text-primary)]"
              >
                Verification Workspace
              </Link>
            </nav>
            <div className="pt-2 border-t border-[var(--border-default)]">
              <Button
                variant={isWrongNetwork ? "danger" : "outline"}
                size="md"
                className="w-full"
                onClick={() => {
                  setMobileOpen(false);
                  setWalletOpen(true);
                }}
              >
                <Wallet className="h-4 w-4" />
                {isConnected
                  ? isWrongNetwork
                    ? "Switch to Celo Mainnet"
                    : truncateAddress(activeAddress || "")
                  : "Connect Wallet"}
              </Button>
            </div>
          </div>
        )}
      </header>

      <WalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </>
  );
}
