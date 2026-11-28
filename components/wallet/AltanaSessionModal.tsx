"use client";

import React, { useEffect, useState } from "react";
import {
  useAccount,
  useBalance,
  useChainId,
  useConnect,
  useReadContract,
  useSendTransaction,
  useSwitchChain,
  useWaitForTransactionReceipt,
} from "wagmi";
import { encodeFunctionData, formatUnits, parseEther } from "viem";
import { toDataSuffix } from "@celo/attribution-tags";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldOff,
  Wallet,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { AltanaSessionKeyState } from "@/lib/contracts/api";
import {
  CELO_ATTRIBUTION_TAG,
  CELO_MAINNET_CHAIN_ID,
  CELO_USDT_ADDRESS,
  ERC20_BALANCE_ABI,
} from "@/lib/celo/wagmi";
import {
  getStoredOrCreatePasskeyWallet,
  grantVeriScholarSessionKey,
  loadStoredAltanaState,
  recoverExistingPasskeyWallet,
  revokeVeriScholarSessionKey,
  withdrawFromAltanaWallet,
} from "@/lib/celo/altanaClient";
import { CELOSCAN_TX_URL, truncateAddress } from "@/lib/utils";

interface AltanaSessionModalProps {
  open: boolean;
  onClose: () => void;
  walletAddress?: string;
  isWrongNetwork: boolean;
  sessionState: AltanaSessionKeyState;
  onStateChange: (next: AltanaSessionKeyState) => void;
}

const CAP_PRESETS = [1, 2, 5, 10];
const TOPUP_PRESETS = [1, 2, 5];

export function AltanaSessionModal({
  open,
  onClose,
  walletAddress,
  isWrongNetwork,
  sessionState,
  onStateChange,
}: AltanaSessionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [altanaWalletAddress, setAltanaWalletAddress] = useState<
    `0x${string}` | null
  >(null);
  const [spendCapInput, setSpendCapInput] = useState<string>(
    String(sessionState.spendLimitUsdt || 2)
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [copiedAltana, setCopiedAltana] = useState(false);
  const [isRefreshingBalance, setIsRefreshingBalance] = useState(false);
  const [activeTab, setActiveTab] = useState<"session" | "deposit" | "withdraw">(
    "session"
  );
  const [withdrawAsset, setWithdrawAsset] = useState<"USDT" | "CELO">("USDT");
  const [withdrawTo, setWithdrawTo] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [withdrawTxHash, setWithdrawTxHash] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const { address: wagmiAddress, isConnected: isWagmiConnected } = useAccount();
  const wagmiChainId = useChainId();
  const { connectors, connect, isPending: isConnectingWagmi } = useConnect();
  const { switchChain, isPending: isSwitchingWagmi } = useSwitchChain();
  const isWagmiWrongNet =
    isWagmiConnected && wagmiChainId !== CELO_MAINNET_CHAIN_ID;

  const { data: altanaUsdtRaw, refetch: refetchAltanaBalance } = useReadContract(
    {
      address: CELO_USDT_ADDRESS,
      abi: ERC20_BALANCE_ABI,
      functionName: "balanceOf",
      args: altanaWalletAddress ? [altanaWalletAddress] : undefined,
      chainId: CELO_MAINNET_CHAIN_ID,
      query: { enabled: Boolean(altanaWalletAddress) },
    }
  );

  const { data: altanaCeloRaw, refetch: refetchAltanaCelo } = useBalance({
    address: altanaWalletAddress ?? undefined,
    chainId: CELO_MAINNET_CHAIN_ID,
    query: { enabled: Boolean(altanaWalletAddress) },
  });

  const {
    sendTransaction,
    data: topupTxHash,
    isPending: isTopupPending,
    error: topupError,
  } = useSendTransaction();

  const { isLoading: isTopupConfirming, isSuccess: isTopupConfirmed } =
    useWaitForTransactionReceipt({
      hash: topupTxHash,
      chainId: CELO_MAINNET_CHAIN_ID,
    });

  useEffect(() => {
    if (isTopupConfirmed) {
      refetchAltanaBalance();
      refetchAltanaCelo();
    }
  }, [isTopupConfirmed, refetchAltanaBalance, refetchAltanaCelo]);

  useEffect(() => {
    const stored = loadStoredAltanaState();
    if (stored.walletAddress) {
      setAltanaWalletAddress(stored.walletAddress);
    }
    if (stored.spendLimitUsdt) {
      setSpendCapInput(String(stored.spendLimitUsdt));
    }
    if (stored.serializedSession && sessionState.status === "unauthorized") {
      onStateChange({
        status: "active",
        sessionPublicKey: stored.serializedSession.publicKey,
        spendLimitUsdt: stored.spendLimitUsdt ?? 2.0,
        authorizedContracts: [CELO_USDT_ADDRESS],
        expiresAt: new Date(
          stored.serializedSession.expiry * 1000
        ).toISOString(),
      });
    }
  }, [onStateChange, sessionState.status]);

  const parsedCap = Math.min(
    50,
    Math.max(0.5, Number.parseFloat(spendCapInput) || 2)
  );

  const altanaUsdtBalance =
    altanaUsdtRaw !== undefined
      ? Number(formatUnits(altanaUsdtRaw, 6)).toFixed(2)
      : null;

  const altanaCeloNum =
    altanaCeloRaw !== undefined
      ? Number(formatUnits(altanaCeloRaw.value, altanaCeloRaw.decimals))
      : null;
  const altanaCeloBalance =
    altanaCeloNum !== null ? altanaCeloNum.toFixed(2) : null;

  const needsCeloActivation =
    sessionState.status !== "active" &&
    (altanaCeloNum === null || altanaCeloNum < 20.2);

  const handleTopUp = (amountUsdt: number) => {
    if (!altanaWalletAddress || !isWagmiConnected || isWagmiWrongNet) return;
    const calldata = encodeFunctionData({
      abi: ERC20_BALANCE_ABI,
      functionName: "transfer",
      args: [altanaWalletAddress, BigInt(Math.round(amountUsdt * 1_000_000))],
    });
    const suffix = toDataSuffix(CELO_ATTRIBUTION_TAG).replace(/^0x/, "");
    sendTransaction({
      to: CELO_USDT_ADDRESS,
      data: `${calldata}${suffix}` as `0x${string}`,
      chainId: CELO_MAINNET_CHAIN_ID,
    });
  };

  const handleTopUpCelo = (amountCelo: number) => {
    if (!altanaWalletAddress || !isWagmiConnected || isWagmiWrongNet) return;
    sendTransaction({
      to: altanaWalletAddress,
      value: parseEther(String(amountCelo)),
      data: toDataSuffix(CELO_ATTRIBUTION_TAG) as `0x${string}`,
      chainId: CELO_MAINNET_CHAIN_ID,
    });
  };

  const handleRefreshBalances = async () => {
    setIsRefreshingBalance(true);
    try {
      await Promise.all([refetchAltanaBalance(), refetchAltanaCelo()]);
    } finally {
      setIsRefreshingBalance(false);
    }
  };

  const handleWithdraw = async () => {
    const trimmedTo = withdrawTo.trim();
    const parsedAmt = Number.parseFloat(withdrawAmount);
    if (!/^0x[a-fA-F0-9]{40}$/.test(trimmedTo)) {
      setWithdrawError("Enter a valid Celo 0x... recipient address.");
      return;
    }
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setWithdrawError("Enter a valid amount greater than 0.");
      return;
    }
    setIsWithdrawing(true);
    setWithdrawError(null);
    setWithdrawTxHash(null);
    try {
      const { wallet, signer } = await getStoredOrCreatePasskeyWallet();
      const res = await withdrawFromAltanaWallet({
        wallet,
        adminSigner: signer,
        to: trimmedTo as `0x${string}`,
        asset: withdrawAsset,
        amount: parsedAmt,
      });
      setWithdrawTxHash(res.txHash || null);
      setWithdrawAmount("");
      await Promise.all([refetchAltanaBalance(), refetchAltanaCelo()]);
    } catch (err) {
      setWithdrawError(
        err instanceof Error ? err.message : "Withdrawal failed."
      );
    } finally {
      setIsWithdrawing(false);
    }
  };

  const handleCopyAltana = async () => {
    if (!altanaWalletAddress) return;
    try {
      await navigator.clipboard.writeText(altanaWalletAddress);
      setCopiedAltana(true);
      setTimeout(() => setCopiedAltana(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAuthorize = async (useExistingPasskey = false) => {
    setIsSubmitting(true);
    setStatusNote("Prompting passkey for Altana smart wallet...");
    try {
      const { wallet, signer } = useExistingPasskey
        ? await recoverExistingPasskeyWallet()
        : await getStoredOrCreatePasskeyWallet();

      setAltanaWalletAddress(wallet.address);
      setStatusNote(
        `Granting spend-capped ($${parsedCap.toFixed(
          2
        )} USD₮) session key on Celo Mainnet...`
      );

      const granted = await grantVeriScholarSessionKey({
        wallet,
        adminSigner: signer,
        spendLimitUsdt: parsedCap,
      });

      await fetch("/api/auth/altana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "authorize",
          walletAddress: wallet.address,
          sessionPublicKey: granted.session.publicKey,
          spendLimitUsdt: granted.spendLimitUsdt,
          txHash: granted.txHash,
        }),
      }).catch(() => null);

      onStateChange({
        status: "active",
        sessionPublicKey: granted.session.publicKey,
        spendLimitUsdt: granted.spendLimitUsdt,
        spentUsdt: 0,
        authorizedContracts: [CELO_USDT_ADDRESS],
        expiresAt: granted.expiresAtIso,
        txHash: granted.txHash,
      });
      setStatusNote(null);
    } catch (err) {
      setStatusNote(null);
      const rawMsg =
        err instanceof Error
          ? err.message
          : "Altana session key authorization failed. Ensure your Altana wallet has USD₮ for gas.";
      const friendlyMsg = rawMsg.includes("no keys registered in KeyStore yet")
        ? "This passkey wallet hasn't been activated on-chain yet. Fund it with USD₮ in the Deposit tab and click 'Authorize Session Key' first."
        : rawMsg;
      onStateChange({
        ...sessionState,
        status: "error",
        errorMessage: friendlyMsg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    setIsSubmitting(true);
    setStatusNote("Confirm passkey to revoke session key in 1 transaction...");
    try {
      const { wallet, signer } = await recoverExistingPasskeyWallet();
      const revoked = await revokeVeriScholarSessionKey({
        wallet,
        adminSigner: signer,
      });

      await fetch("/api/auth/altana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "revoke",
          walletAddress: wallet.address,
          txHash: revoked.txHash,
        }),
      }).catch(() => null);

      onStateChange({
        status: "revoked",
        spendLimitUsdt: parsedCap,
        authorizedContracts: [],
        txHash: revoked.txHash,
      });
      setConfirmRevoke(false);
      setStatusNote(null);
    } catch (err) {
      setStatusNote(null);
      onStateChange({
        ...sessionState,
        status: "error",
        errorMessage:
          err instanceof Error ? err.message : "Failed to revoke session key.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setConfirmRevoke(false);
        onClose();
      }}
      title="Altana Session Key"
      description="Non-custodial, spend-capped auto-pay on Celo Mainnet."
    >
      <div className="space-y-3.5">
        {/* Compact Wallet & Status Strip */}
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3.5 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              {sessionState.status === "active" && (
                <Badge variant="agreed" className="whitespace-nowrap">
                  <CheckCircle2 className="h-3 w-3" />
                  Active
                </Badge>
              )}
              {sessionState.status === "expired" && (
                <Badge variant="contradicted" className="whitespace-nowrap">
                  Expired
                </Badge>
              )}
              {sessionState.status === "revoked" && (
                <Badge variant="neutral" className="whitespace-nowrap">
                  Revoked
                </Badge>
              )}
              {(sessionState.status === "unauthorized" ||
                sessionState.status === "error") && (
                <Badge variant="missing" className="whitespace-nowrap">
                  Not Authorized
                </Badge>
              )}
            </div>
            {altanaWalletAddress && (
              <div className="inline-flex items-center gap-1.5">
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  {altanaUsdtBalance !== null ? `${altanaUsdtBalance} USD₮` : "..."}{" "}
                  <span className="text-[var(--text-secondary)] font-normal">
                    · {altanaCeloBalance !== null ? `${altanaCeloBalance} CELO` : "..."}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleRefreshBalances}
                  disabled={isRefreshingBalance}
                  title="Refresh wallet balances"
                  aria-label="Refresh wallet balances"
                  className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isRefreshingBalance ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            )}
          </div>

          {altanaWalletAddress && (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-default)] text-xs">
              <span className="text-[var(--text-secondary)]">Altana Wallet</span>
              <button
                type="button"
                onClick={handleCopyAltana}
                className="inline-flex items-center gap-1.5 font-mono text-[var(--text-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                title="Copy full Altana wallet address"
              >
                <span>{truncateAddress(altanaWalletAddress, 6)}</span>
                {copiedAltana ? (
                  <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Clean 3-Tab Switcher */}
        <div className="grid grid-cols-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab("session")}
            className={`rounded px-2 py-1.5 transition-colors cursor-pointer ${
              activeTab === "session"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Session Key
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("deposit")}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-2 py-1.5 transition-colors cursor-pointer ${
              activeTab === "deposit"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span>Deposit</span>
            {altanaWalletAddress &&
              (altanaUsdtBalance === "0.00" || needsCeloActivation) && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--status-missing-text)]"
                title="Funding needed before first activation"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("withdraw")}
            className={`rounded px-2 py-1.5 transition-colors cursor-pointer ${
              activeTab === "withdraw"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Withdraw
          </button>
        </div>

        {activeTab === "session" ? (
          <div className="space-y-3">
            {sessionState.status !== "active" && (
              <div className="rounded-md border border-[var(--border-default)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="altana-spend-cap"
                    className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                  >
                    Weekly Spend Cap
                  </label>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    $0.50 – $50.00
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CAP_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSpendCapInput(String(preset))}
                      className={`rounded-md border py-1 font-mono text-xs font-medium cursor-pointer transition-colors ${
                        Number(spendCapInput) === preset
                          ? "border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                          : "border-[var(--border-default)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      ${preset}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[var(--text-secondary)]">
                    $
                  </span>
                  <input
                    id="altana-spend-cap"
                    type="number"
                    min={0.5}
                    max={50}
                    step={0.5}
                    value={spendCapInput}
                    onChange={(e) => setSpendCapInput(e.target.value)}
                    className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-2.5 py-1 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <span className="text-xs font-mono text-[var(--text-secondary)]">
                    USD₮
                  </span>
                </div>
              </div>
            )}

            {/* Compact 2x2 Permissions Grid */}
            <div className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border-default)] p-3 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)]">
                  Spend Cap
                </div>
                <div className="font-mono font-semibold mt-0.5">
                  $
                  {(sessionState.status === "active"
                    ? sessionState.spendLimitUsdt
                    : parsedCap
                  ).toFixed(2)}{" "}
                  / wk
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)]">
                  Expiry
                </div>
                <div className="font-medium mt-0.5">
                  {sessionState.expiresAt
                    ? new Date(sessionState.expiresAt).toLocaleDateString()
                    : "7 days"}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)]">
                  Allowlist
                </div>
                <div className="font-mono mt-0.5">USD₮, x402</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)]">
                  Revocation
                </div>
                <div className="font-medium mt-0.5">1-tx on-chain</div>
              </div>
              {sessionState.txHash && (
                <div className="col-span-2 flex items-center justify-between pt-2 mt-1 border-t border-[var(--border-default)]">
                  <span className="text-[var(--text-secondary)]">
                    On-Chain Proof
                  </span>
                  <a
                    href={CELOSCAN_TX_URL(sessionState.txHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[var(--accent-primary)] hover:underline"
                  >
                    {truncateAddress(sessionState.txHash, 6)}
                  </a>
                </div>
              )}
            </div>

            {needsCeloActivation && (
              <p className="rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                First-time KeyStore activation requires{" "}
                <strong className="text-[var(--text-primary)]">~20.2 CELO</strong>{" "}
                + <strong className="text-[var(--text-primary)]">USD₮</strong>{" "}
                for fees. Want zero setup? Sign in with an{" "}
                <strong className="text-[var(--text-primary)]">
                  External Wallet
                </strong>{" "}
                instead.
              </p>
            )}
          </div>
        ) : activeTab === "deposit" ? (
          <div className="rounded-md border border-[var(--border-default)] p-3.5 space-y-3">
            {!altanaWalletAddress ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Create or connect your Altana passkey wallet first to view your
                deposit address.
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Deposit Address (Celo USD₮)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyAltana}
                      className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      {copiedAltana ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Full Address
                        </>
                      )}
                    </button>
                  </div>
                  <div className="rounded border border-[var(--border-default)] bg-[var(--bg-main)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)] break-all">
                    {altanaWalletAddress}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-default)] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Or Send from Browser Wallet
                    </span>
                    {isWagmiConnected && wagmiAddress && (
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        {truncateAddress(wagmiAddress, 4)}
                      </span>
                    )}
                  </div>

                  {!isWagmiConnected ? (
                    <div className="flex flex-wrap gap-2">
                      {connectors.map((connector) => (
                        <Button
                          key={connector.uid}
                          variant="outline"
                          size="sm"
                          disabled={isConnectingWagmi}
                          onClick={() =>
                            connect({
                              connector,
                              chainId: CELO_MAINNET_CHAIN_ID,
                            })
                          }
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          {isConnectingWagmi
                            ? "Connecting..."
                            : `Connect ${connector.name}`}
                        </Button>
                      ))}
                    </div>
                  ) : isWagmiWrongNet ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isSwitchingWagmi}
                      onClick={() =>
                        switchChain({ chainId: CELO_MAINNET_CHAIN_ID })
                      }
                    >
                      {isSwitchingWagmi
                        ? "Switching..."
                        : "Switch Wallet to Celo"}
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        {TOPUP_PRESETS.map((amt) => (
                          <Button
                            key={amt}
                            variant="outline"
                            size="sm"
                            disabled={isTopupPending || isTopupConfirming}
                            onClick={() => handleTopUp(amt)}
                          >
                            ${amt.toFixed(0)} USD₮
                            <ArrowUpRight className="h-3 w-3" />
                          </Button>
                        ))}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        disabled={isTopupPending || isTopupConfirming}
                        onClick={() => handleTopUpCelo(21)}
                      >
                        Send 21 CELO (First-Time KeyStore Activation)
                        <ArrowUpRight className="h-3 w-3" />
                      </Button>
                    </div>
                  )}

                  {topupTxHash && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {isTopupConfirming
                        ? "Confirming transfer on Celo..."
                        : isTopupConfirmed
                        ? "Top-up confirmed: "
                        : "Submitted: "}
                      <a
                        href={CELOSCAN_TX_URL(topupTxHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-[var(--accent-primary)] hover:underline"
                      >
                        {truncateAddress(topupTxHash, 6)}
                      </a>
                    </p>
                  )}
                  {topupError && (
                    <p className="text-xs text-[var(--status-contradicted-text)]">
                      {topupError.message}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-[var(--border-default)] p-3.5 space-y-3">
            {!altanaWalletAddress ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Create or connect your Altana passkey wallet first to withdraw
                funds.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Withdraw from Altana Wallet
                  </span>
                  <div className="inline-flex rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] p-0.5 text-[11px]">
                    {(["USDT", "CELO"] as const).map((asset) => (
                      <button
                        key={asset}
                        type="button"
                        onClick={() => setWithdrawAsset(asset)}
                        className={`rounded px-2 py-0.5 font-mono cursor-pointer ${
                          withdrawAsset === asset
                            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {asset === "USDT" ? "USD₮" : "CELO"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="altana-withdraw-to"
                      className="text-[var(--text-secondary)]"
                    >
                      Recipient Address (Celo)
                    </label>
                    {isWagmiConnected && wagmiAddress && (
                      <button
                        type="button"
                        onClick={() => setWithdrawTo(wagmiAddress)}
                        className="text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        Use {truncateAddress(wagmiAddress, 4)}
                      </button>
                    )}
                  </div>
                  <input
                    id="altana-withdraw-to"
                    type="text"
                    placeholder="0x..."
                    value={withdrawTo}
                    onChange={(e) => setWithdrawTo(e.target.value)}
                    className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <label htmlFor="altana-withdraw-amt">Amount</label>
                    <span className="font-mono">
                      Available:{" "}
                      {withdrawAsset === "USDT"
                        ? `${altanaUsdtBalance ?? "0.00"} USD₮`
                        : `${altanaCeloBalance ?? "0.00"} CELO`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="altana-withdraw-amt"
                      type="number"
                      min={0}
                      step="any"
                      placeholder={withdrawAsset === "USDT" ? "1.00" : "0.50"}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <Button
                      size="sm"
                      disabled={isWithdrawing}
                      onClick={handleWithdraw}
                    >
                      {isWithdrawing ? "Sending..." : "Withdraw"}
                    </Button>
                  </div>
                </div>

                {withdrawTxHash && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Withdrawn:{" "}
                    <a
                      href={CELOSCAN_TX_URL(withdrawTxHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[var(--accent-primary)] hover:underline"
                    >
                      {truncateAddress(withdrawTxHash, 6)}
                    </a>
                  </p>
                )}
                {withdrawError && (
                  <p className="text-xs text-[var(--status-contradicted-text)]">
                    {withdrawError}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {statusNote && (
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--accent-subtle)] p-2.5 text-xs text-[var(--accent-primary)]">
            {statusNote}
          </div>
        )}

        {sessionState.status === "error" && sessionState.errorMessage && (
          <div className="rounded-md border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-2.5 text-xs text-[var(--status-contradicted-text)]">
            {sessionState.errorMessage}
          </div>
        )}

        {confirmRevoke && sessionState.status === "active" && (
          <div className="rounded-md border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-3 space-y-2 text-xs text-[var(--status-missing-text)]">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4" />
              Confirm Session Key Revocation
            </div>
            <p>
              Revoking this key immediately blocks any further autonomous x402
              payments until you authorize a new key.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="danger"
                size="sm"
                disabled={isSubmitting}
                onClick={handleRevoke}
              >
                {isSubmitting ? "Revoking..." : "Confirm Revoke"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmRevoke(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {sessionState.status === "active" ? (
            !confirmRevoke && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmRevoke(true)}
              >
                <ShieldOff className="h-3.5 w-3.5" />
                Revoke Key
              </Button>
            )
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={isWrongNetwork || isSubmitting}
                onClick={() => handleAuthorize(true)}
              >
                Use Existing
              </Button>
              <Button
                size="sm"
                disabled={isWrongNetwork || isSubmitting}
                onClick={() => handleAuthorize(false)}
              >
                <KeyRound className="h-3.5 w-3.5" />
                {isSubmitting ? "Authorizing..." : "Authorize Key"}
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
