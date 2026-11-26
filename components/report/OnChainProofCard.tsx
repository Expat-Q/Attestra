import React from "react";
import { ExternalLink } from "lucide-react";
import type { OnChainProof } from "@/lib/contracts/api";
import { CELOSCAN_TX_URL, formatUsdt, truncateAddress } from "@/lib/utils";

interface OnChainProofCardProps {
  proof: OnChainProof;
}

export function OnChainProofCard({ proof }: OnChainProofCardProps) {
  return (
    <section className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          On-Chain Transaction Proof
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Verified settlement and attribution metadata on {proof.network} (Chain{" "}
          {proof.chainId}).
        </p>
      </div>

      <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 space-y-1">
          <dt className="text-[var(--text-secondary)]">Payment Amount</dt>
          <dd className="font-mono font-semibold text-[var(--text-primary)]">
            {formatUsdt(proof.paymentAmountUsdt)}
          </dd>
        </div>

        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 space-y-1">
          <dt className="text-[var(--text-secondary)]">Network</dt>
          <dd className="font-medium text-[var(--text-primary)]">
            {proof.network} ({proof.chainId})
          </dd>
        </div>

        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 space-y-1">
          <dt className="text-[var(--text-secondary)]">x402 Settlement Tx</dt>
          <dd className="font-mono">
            {proof.x402TxHash ? (
              <a
                href={CELOSCAN_TX_URL(proof.x402TxHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
              >
                {truncateAddress(proof.x402TxHash, 8)}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="text-[var(--text-secondary)]">Unavailable</span>
            )}
          </dd>
        </div>

        {proof.celoBuyTxHash && (
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 space-y-1">
            <dt className="text-[var(--text-secondary)]">Celo Buy Tx</dt>
            <dd className="font-mono">
              <a
                href={CELOSCAN_TX_URL(proof.celoBuyTxHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
              >
                {truncateAddress(proof.celoBuyTxHash, 8)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </dd>
          </div>
        )}

        {proof.attributionTag && (
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3 space-y-1">
            <dt className="text-[var(--text-secondary)]">
              ERC-8021 Attribution Tag
            </dt>
            <dd className="font-mono text-[var(--text-primary)]">
              {proof.attributionTag}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
