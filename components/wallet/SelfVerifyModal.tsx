"use client";

import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { SelfIdentityState } from "@/lib/contracts/api";

interface SelfVerifyModalProps {
  open: boolean;
  onClose: () => void;
  walletAddress?: string;
  selfState: SelfIdentityState;
  onStateChange: (next: SelfIdentityState) => void;
}

export function SelfVerifyModal({
  open,
  onClose,
  walletAddress,
  selfState,
  onStateChange,
}: SelfVerifyModalProps) {
  const [isRequesting, setIsRequesting] = useState(false);

  // Poll Self Agent ID status every 4s while pending
  useEffect(() => {
    if (!open || selfState.status !== "pending" || !walletAddress) return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/auth/self?walletAddress=${encodeURIComponent(walletAddress)}`
        );
        const data = await res.json();
        if (data.status === "verified") {
          onStateChange({
            status: "verified",
            nullifierHash: data.nullifierHash,
          });
        } else if (data.status === "expired") {
          onStateChange({
            status: "expired",
          });
        }
      } catch {
        // ignore transient poll errors
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [open, selfState.status, walletAddress, onStateChange]);

  const startVerification = async () => {
    if (!walletAddress) return;
    setIsRequesting(true);
    try {
      const res = await fetch("/api/auth/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onStateChange({
          status: "error",
          errorMessage:
            data.message || "Unable to initiate Self Agent ID verification.",
        });
        return;
      }

      if (data.status === "verified") {
        onStateChange({
          status: "verified",
          nullifierHash: data.nullifierHash,
        });
        return;
      }

      onStateChange({
        status: "pending",
        qrUrl: data.qrUrl,
        sessionId: data.sessionId,
        expiresAt: data.expiresAt,
      });
    } catch (err) {
      onStateChange({
        status: "error",
        errorMessage:
          err instanceof Error
            ? err.message
            : "Unable to reach Self verification endpoint.",
      });
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Self Agent ID Verification"
      description="Zero-knowledge proof of humanity on Celo for subsidized academic pricing."
    >
      <div className="space-y-4">
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium">Current Status</span>
            {selfState.status === "verified" && (
              <Badge variant="agreed">
                <CheckCircle2 className="h-3 w-3" />
                Verified Human
              </Badge>
            )}
            {selfState.status === "pending" && (
              <Badge variant="missing">
                <Clock className="h-3 w-3" />
                Verification Pending
              </Badge>
            )}
            {selfState.status === "expired" && (
              <Badge variant="contradicted">
                <AlertCircle className="h-3 w-3" />
                Verification Expired
              </Badge>
            )}
            {(selfState.status === "unverified" ||
              selfState.status === "error") && (
              <Badge variant="neutral">Not Verified</Badge>
            )}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Self Agent ID binds your agent keypair to a unique human nullifier
            via passport ZK proof. No personal name or document data is stored
            or exposed.
          </p>
        </div>

        <div className="rounded-md border border-[var(--border-default)] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              3-Step Setup
            </h3>
            <a
              href="https://docs.self.xyz/docs/self-enterprise/reference/supported-countries"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Supported IDs
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <ol className="list-decimal pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
            <li>
              <span className="font-medium text-[var(--text-primary)]">
                Install Self App:
              </span>{" "}
              Scan your NFC passport or supported ID once in the Self mobile app.
            </li>
            <li>
              <span className="font-medium text-[var(--text-primary)]">
                Generate QR:
              </span>{" "}
              Tap{" "}
              <span className="font-medium text-[var(--text-primary)]">
                Start Self Verification
              </span>{" "}
              below.
            </li>
            <li>
              <span className="font-medium text-[var(--text-primary)]">
                Scan &amp; Unlock:
              </span>{" "}
              Approve in Self to unlock{" "}
              <span className="font-mono font-medium text-[var(--accent-primary)]">
                $0.02+ discounts &amp; 10/day
              </span>
              .
            </li>
          </ol>
        </div>

        <div className="rounded-md border border-[var(--border-default)] p-3 space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Subsidized Pricing Benefit
          </h3>
          <ul className="space-y-1 text-xs text-[var(--text-primary)]">
            <li className="flex items-center justify-between gap-2">
              <span>First 3 daily (Fast / Frontier)</span>
              <span className="font-mono font-semibold text-[var(--accent-primary)] whitespace-nowrap">
                $0.02 / $0.06
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>Standard human (up to 10/day)</span>
              <span className="font-mono font-medium whitespace-nowrap">
                $0.05 / $0.08
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
              <span>Unverified (max 2/day)</span>
              <span className="font-mono whitespace-nowrap">$0.10 / $0.15</span>
            </li>
          </ul>
        </div>

        {selfState.status === "pending" && selfState.qrUrl && (
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-center space-y-3">
            <div className="mx-auto inline-flex rounded-md border border-[var(--border-default)] bg-white p-3">
              <QRCodeSVG value={selfState.qrUrl} size={168} level="M" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">
                Scan with the Self Mobile App
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Waiting for onchain confirmation on Celo Mainnet...
              </p>
            </div>
            <a
              href={selfState.qrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Open Self Deep Link
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        {selfState.status === "verified" && (
          <div className="rounded-md border border-[var(--status-agreed-border)] bg-[var(--status-agreed-bg)] p-3 text-xs text-[var(--status-agreed-text)] space-y-1">
            <div className="font-medium flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              Self Agent ID Active
            </div>
            {selfState.nullifierHash && (
              <p className="font-mono">{selfState.nullifierHash}</p>
            )}
          </div>
        )}

        {selfState.status === "error" && selfState.errorMessage && (
          <div className="rounded-md border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-3 text-xs text-[var(--status-contradicted-text)]">
            {selfState.errorMessage}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {selfState.status !== "verified" && (
            <Button
              size="sm"
              disabled={!walletAddress || isRequesting}
              onClick={startVerification}
            >
              {isRequesting
                ? "Initializing..."
                : selfState.status === "expired"
                ? "Renew Self Verification"
                : "Start Self Verification"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
