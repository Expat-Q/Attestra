"use client";

import React, { useState } from "react";
import {
  useAccount,
  useBalance,
  useChainId,
  useConnect,
  useDisconnect,
  useReadContract,
  useSwitchChain,
} from "wagmi";
import { formatUnits } from "viem";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  CELO_MAINNET_CHAIN_ID,
  CELO_USDT_ADDRESS,
  ERC20_BALANCE_ABI,
} from "@/lib/celo/wagmi";
import { useAltana } from "@/components/providers/AltanaProvider";
import { truncateAddress } from "@/lib/utils";

interface WalletModalProps {
  open: boolean;
  onClose: () => void;
}

export function WalletModal({ open, onClose }: WalletModalProps) {
  const { address: wagmiAddress, isConnected: isWagmiConnected } = useAccount();
  const chainId = useChainId();
  const { connectors, connect, isPending, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const {
    switchChain,
    isPending: isSwitching,
    error: switchError,
  } = useSwitchChain();

  const { altanaAddress, connectAltanaPasskey, disconnectAltana } = useAltana();
  const [altanaBusy, setAltanaBusy] = useState(false);
  const [altanaError, setAltanaError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isAltanaActive = Boolean(altanaAddress);
  const activeAddress = altanaAddress || wagmiAddress;
  const isAnyConnected = Boolean(activeAddress);
  const isWrongNetwork =
    !isAltanaActive && isWagmiConnected && chainId !== CELO_MAINNET_CHAIN_ID;

  const {
    data: usdtRawBalance,
    isLoading: isLoadingBalance,
    refetch: refetchUsdt,
  } = useReadContract({
    address: CELO_USDT_ADDRESS,
    abi: ERC20_BALANCE_ABI,
    functionName: "balanceOf",
    args: activeAddress ? [activeAddress] : undefined,
    chainId: CELO_MAINNET_CHAIN_ID,
    query: {
      enabled: Boolean(activeAddress),
    },
  });

  const {
    data: celoRawBalance,
    isLoading: isLoadingCelo,
    refetch: refetchCelo,
  } = useBalance({
    address: activeAddress ?? undefined,
    chainId: CELO_MAINNET_CHAIN_ID,
    query: {
      enabled: Boolean(activeAddress),
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refetchUsdt(), refetchCelo()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const formattedUsdt =
    usdtRawBalance !== undefined
      ? Number(formatUnits(usdtRawBalance, 6)).toFixed(2)
      : null;

  const formattedCelo =
    celoRawBalance !== undefined
      ? Number(formatUnits(celoRawBalance.value, celoRawBalance.decimals)).toFixed(4)
      : null;

  const handleAltanaConnect = async (existing: boolean) => {
    setAltanaBusy(true);
    setAltanaError(null);
    try {
      await connectAltanaPasskey(existing);
      if (isWagmiConnected) disconnect();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Passkey sign-in was cancelled or failed.";
      if (msg.includes("no keys registered in KeyStore yet")) {
        setAltanaError(
          "This passkey wallet hasn't been activated on-chain yet. A newly created passkey wallet must be funded with USD₮ and authorize a session key once before it can be recovered. Click 'Create Passkey Wallet' to start fresh, or re-open your existing wallet on this device."
        );
      } else {
        setAltanaError(msg);
      }
    } finally {
      setAltanaBusy(false);
    }
  };

  const handleDisconnect = () => {
    if (isAltanaActive) disconnectAltana();
    if (isWagmiConnected) disconnect();
    onClose();
  };

  const handleCopyAddress = async () => {
    if (!activeAddress) return;
    try {
      await navigator.clipboard.writeText(activeAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isAnyConnected ? "Account & Wallet" : "Sign In / Connect Wallet"}
      description={
        isAnyConnected
          ? "Manage your active Celo Mainnet wallet."
          : "Choose how you want to sign in and pay for verifications on Celo Mainnet."
      }
    >
      {!isAnyConnected ? (
        <div className="space-y-4">
          {/* Option 1: Altana Smart Wallet (Passkey) */}
          <div className="rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" />
                Altana Smart Wallet (Passkey)
              </span>
              <Badge variant="agreed">Auto-Pay Ready</Badge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Sign in with FaceID, Fingerprint, or device Passkey. Supports
              spend-capped session keys for popup-free x402 payments and pays
              gas in USD₮.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={altanaBusy}
                onClick={() => handleAltanaConnect(false)}
              >
                {altanaBusy ? "Waiting for Passkey..." : "Create Passkey Wallet"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={altanaBusy}
                onClick={() => handleAltanaConnect(true)}
              >
                Use Existing Passkey
              </Button>
            </div>
            {altanaError && (
              <p className="text-xs text-[var(--status-contradicted-text)]">
                {altanaError}
              </p>
            )}
          </div>

          <div className="relative flex items-center justify-center">
            <span className="h-px w-full bg-[var(--border-default)]" />
            <span className="bg-[var(--bg-surface)] px-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              or
            </span>
            <span className="h-px w-full bg-[var(--border-default)]" />
          </div>

          {/* Option 2: External Browser Wallet */}
          <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-main)] p-4 space-y-3">
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Wallet className="h-4 w-4 text-[var(--text-secondary)]" />
                External Wallet (MetaMask / Rabby)
              </span>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Connect your browser wallet and sign each x402 payment manually.
              </p>
            </div>
            <div className="space-y-2">
              {connectors.map((connector) => (
                <button
                  key={connector.uid}
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    connect(
                      { connector, chainId: CELO_MAINNET_CHAIN_ID },
                      {
                        onSuccess: () => {
                          if (isAltanaActive) disconnectAltana();
                          onClose();
                        },
                      }
                    )
                  }
                  className="flex w-full items-center justify-between rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-left text-xs font-medium hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span>{connector.name}</span>
                  <span className="text-[var(--text-secondary)]">
                    {isPending ? "Connecting..." : "Connect"}
                  </span>
                </button>
              ))}
            </div>
            {connectError && (
              <p className="text-xs text-[var(--status-contradicted-text)]">
                Connection failed: {connectError.message}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Sign-In Method
              </span>
              <Badge variant={isAltanaActive ? "accent" : "neutral"}>
                {isAltanaActive ? "Altana Passkey Wallet" : "External Wallet"}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Address
              </span>
              <button
                type="button"
                onClick={handleCopyAddress}
                className="inline-flex items-center gap-1.5 font-mono text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
              >
                {truncateAddress(activeAddress || "", 6)}
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Network
              </span>
              {isWrongNetwork ? (
                <Badge variant="contradicted">
                  <AlertTriangle className="h-3 w-3" />
                  Wrong Network (Chain {chainId})
                </Badge>
              ) : (
                <Badge variant="agreed">
                  <CheckCircle2 className="h-3 w-3" />
                  Celo Mainnet (42220)
                </Badge>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                USD₮ Balance
              </span>
              <div className="inline-flex items-center gap-1.5">
                <span className="font-mono text-sm font-medium">
                  {isLoadingBalance
                    ? "Loading..."
                    : formattedUsdt !== null
                    ? `${formattedUsdt} USD₮`
                    : "Unavailable"}
                </span>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  title="Refresh balances"
                  aria-label="Refresh balances"
                  className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                CELO Balance
              </span>
              <span className="font-mono text-sm font-medium">
                {isLoadingCelo
                  ? "Loading..."
                  : formattedCelo !== null
                  ? `${formattedCelo} CELO`
                  : "Unavailable"}
              </span>
            </div>
          </div>

          {isAltanaActive && formattedUsdt === "0.00" && (
            <div className="rounded-md border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-3 text-xs text-[var(--status-missing-text)]">
              Your Altana address currently holds 0.00 USD₮. Send a small amount
              of USD₮ on Celo Mainnet to{" "}
              <span className="font-mono font-semibold">
                {truncateAddress(activeAddress || "", 6)}
              </span>{" "}
              to use paid presets or authorize session keys (Free Test works at
              $0.00).
            </div>
          )}

          {isWrongNetwork && (
            <div className="rounded-md border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-3 space-y-2">
              <p className="text-xs text-[var(--status-contradicted-text)]">
                Your external wallet is on chain {chainId}. Switch to Celo
                Mainnet (42220) to continue.
              </p>
              <Button
                size="sm"
                onClick={() => switchChain({ chainId: CELO_MAINNET_CHAIN_ID })}
                disabled={isSwitching}
              >
                {isSwitching ? "Switching..." : "Switch to Celo Mainnet"}
              </Button>
              {switchError && (
                <p className="text-xs text-[var(--status-contradicted-text)]">
                  {switchError.message}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
            <Button variant="outline" size="sm" onClick={handleDisconnect}>
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
            <Button size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
