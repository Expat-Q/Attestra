"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAccount, useChainId } from "wagmi";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Menu,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CELO_MAINNET_CHAIN_ID } from "@/lib/celo/wagmi";
import { useAltana } from "@/components/providers/AltanaProvider";
import type { SelfIdentityState } from "@/lib/contracts/api";
import { truncateAddress } from "@/lib/utils";

interface WorkspaceHeaderProps {
  selfState: SelfIdentityState;
  onOpenWallet: () => void;
  onOpenSelf: () => void;
  onOpenSession: () => void;
}

export function WorkspaceHeader({
  selfState,
  onOpenWallet,
  onOpenSelf,
  onOpenSession,
}: WorkspaceHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { address: wagmiAddress, isConnected: isWagmiConnected } = useAccount();
  const { altanaAddress, sessionState } = useAltana();
  const chainId = useChainId();

  const activeAddress = altanaAddress || wagmiAddress;
  const isConnected = Boolean(activeAddress);
  const isAltana = Boolean(altanaAddress);
  const isWrongNetwork =
    !isAltana && isWagmiConnected && chainId !== CELO_MAINNET_CHAIN_ID;

  const selfLabel =
    selfState.status === "verified"
      ? "Verified"
      : selfState.status === "pending"
      ? "Pending"
      : selfState.status === "expired"
      ? "Expired"
      : "Unverified";

  const sessionLabel = !isAltana
    ? "Manual Sign"
    : sessionState.status === "active"
    ? `Active ($${sessionState.spendLimitUsdt.toFixed(0)})`
    : sessionState.status === "revoked"
    ? "Revoked"
    : sessionState.status === "expired"
    ? "Expired"
    : "Not Set";

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold text-[var(--text-primary)]"
          >
            <img
              src="/attestra-mark.png"
              alt="Attestra logo"
              className="h-8 w-8 rounded-md object-contain"
            />
            <span className="text-sm sm:text-base">Attestra</span>
          </Link>

          <span className="hidden md:inline-block h-4 w-px bg-[var(--border-default)]" />

          {isConnected && isWrongNetwork ? (
            <Badge variant="contradicted" className="hidden md:inline-flex">
              <AlertTriangle className="h-3 w-3" />
              Wrong Network
            </Badge>
          ) : (
            <Badge variant="agreed" className="hidden md:inline-flex">
              Celo Mainnet
            </Badge>
          )}
        </div>

        {/* Desktop Controls */}
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSelf}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Self ID: {selfLabel}</span>
          </button>

          {isAltana && (
            <button
              type="button"
              onClick={onOpenSession}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>Session Key: {sessionLabel}</span>
            </button>
          )}

          <Button
            variant={isWrongNetwork ? "danger" : "outline"}
            size="sm"
            onClick={onOpenWallet}
          >
            {isConnected ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span className="font-mono">
                  {truncateAddress(activeAddress || "")}
                </span>
              </>
            ) : (
              <>
                <Wallet className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </>
            )}
          </Button>

          <ThemeToggle />
        </div>

        {/* Mobile Compact Controls (Single Row) */}
        <div className="flex md:hidden items-center gap-1.5">
          <Button
            variant={isWrongNetwork ? "danger" : "outline"}
            size="sm"
            onClick={onOpenWallet}
          >
            <Wallet className="h-3.5 w-3.5" />
            <span className="font-mono">
              {isConnected
                ? isWrongNetwork
                  ? "Wrong Net"
                  : truncateAddress(activeAddress || "", 3)
                : "Sign In"}
            </span>
          </Button>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle workspace identity menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3.5 space-y-3">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-[var(--border-default)]">
            <span className="font-medium text-[var(--text-secondary)]">
              Network
            </span>
            {isConnected && isWrongNetwork ? (
              <Badge variant="contradicted" className="whitespace-nowrap">
                Wrong Network
              </Badge>
            ) : (
              <Badge variant="agreed" className="whitespace-nowrap">
                Celo Mainnet (42220)
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Identity &amp; Auto-Pay
            </p>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSelf();
              }}
              className="flex w-full items-center justify-between rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Self Agent ID
              </span>
              <span className="text-[var(--text-secondary)]">{selfLabel}</span>
            </button>
            {isAltana && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSession();
                }}
                className="flex w-full items-center justify-between rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                <span className="flex items-center gap-2">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  Altana Session Key
                </span>
                <span className="text-[var(--text-secondary)]">
                  {sessionLabel}
                </span>
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between text-xs">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              ← Back to Home
            </Link>
            <Link
              href="/agent-card.json"
              onClick={() => setMobileMenuOpen(false)}
              className="font-mono text-[11px] text-[var(--accent-primary)] hover:underline"
            >
              ERC-8004 Card
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
