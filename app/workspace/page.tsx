"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useAccount,
  useChainId,
  usePublicClient,
  useReadContract,
  useSignTypedData,
  useSwitchChain,
} from "wagmi";
import { formatUnits } from "viem";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { VerificationProgress } from "@/components/workspace/VerificationProgress";
import { WalletModal } from "@/components/wallet/WalletModal";
import { SelfVerifyModal } from "@/components/wallet/SelfVerifyModal";
import { AltanaSessionModal } from "@/components/wallet/AltanaSessionModal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  CELO_MAINNET_CHAIN_ID,
  CELO_USDT_ADDRESS,
  ERC20_BALANCE_ABI,
} from "@/lib/celo/wagmi";
import { buildX402PaymentHeader } from "@/lib/celo/x402Client";
import { signX402WithActiveAltanaSession } from "@/lib/celo/altanaClient";
import { useAltana } from "@/components/providers/AltanaProvider";
import {
  CURATED_MODELS,
  getModelLabel,
  MODEL_PRESETS,
} from "@/lib/ai/catalog";
import type {
  ModelOption,
  ModelPresetId,
  ModelPresetInfo,
  PricingTierInfo,
  SelfIdentityState,
  VerificationMode,
  VerificationProgressState,
  VerificationSSEEvent,
} from "@/lib/contracts/api";
import { formatUsdt } from "@/lib/utils";

const MIN_CHARS = 20;
const MAX_CHARS = 8000;

const SAMPLE_INPUTS: Array<{
  label: string;
  mode: VerificationMode;
  text: string;
}> = [
  {
    label: "STEM Proof",
    mode: "ask",
    text: "Prove why the sum of the first n odd positive integers equals n^2, and check if the base case n = 0 holds.",
  },
  {
    label: "Citation Audit",
    mode: "audit",
    text: "According to the 2025 Multi-Agent Verification paper (arXiv:2502.20379), scaling the number of Aspect Verifiers with BoN-MAV outperforms standard self-consistency and shows weak-to-strong generalization.",
  },
  {
    label: "Code Logic",
    mode: "audit",
    text: "In JavaScript, using Array.prototype.sort() without a comparator sorts numbers ascending because JS converts numbers automatically before comparing.",
  },
];

function makeInitialProgress(models: string[]): VerificationProgressState {
  const modelMap: VerificationProgressState["models"] = {};
  for (const m of models) {
    modelMap[m] = { status: "pending" };
  }
  return {
    stage: "stage_1_models",
    selectedModels: models,
    models: modelMap,
    alignment: { status: "pending" },
    grounding: {
      "Tavily Search": { status: "pending" },
      arXiv: { status: "pending" },
      "Celo Buy": { status: "pending" },
    },
    synthesis: { status: "pending" },
  };
}

export default function WorkspacePage() {
  const router = useRouter();
  const { address: wagmiAddress, isConnected: isWagmiConnected } = useAccount();
  const { altanaAddress, sessionState, setSessionState } = useAltana();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: CELO_MAINNET_CHAIN_ID });
  const { signTypedDataAsync } = useSignTypedData();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const address = altanaAddress || wagmiAddress;
  const isConnected = Boolean(address);
  const isAltana = Boolean(altanaAddress);

  const [mode, setMode] = useState<VerificationMode>("ask");
  const [inputText, setInputText] = useState("");
  const [presetId, setPresetId] = useState<ModelPresetId>("free");
  const [availableModels, setAvailableModels] =
    useState<ModelOption[]>(CURATED_MODELS);
  const [presets, setPresets] = useState<ModelPresetInfo[]>(MODEL_PRESETS);
  const [customModels, setCustomModels] = useState<[string, string, string]>(
    MODEL_PRESETS[0].models
  );

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [selfModalOpen, setSelfModalOpen] = useState(false);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);

  const [selfState, setSelfState] = useState<SelfIdentityState>({
    status: "unverified",
  });
  const [pricing, setPricing] = useState<PricingTierInfo | null>(null);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [progress, setProgress] = useState<VerificationProgressState>(() =>
    makeInitialProgress(MODEL_PRESETS[0].models)
  );
  const [streamError, setStreamError] = useState<string | null>(null);
  const [x402StatusMessage, setX402StatusMessage] = useState<string | null>(
    null
  );
  const abortRef = useRef<AbortController | null>(null);

  const isWrongNetwork =
    !isAltana && isWagmiConnected && chainId !== CELO_MAINNET_CHAIN_ID;

  const selectedModels: [string, string, string] = useMemo(() => {
    if (presetId === "custom") return customModels;
    const found = presets.find((p) => p.id === presetId);
    return found ? found.models : MODEL_PRESETS[0].models;
  }, [presetId, presets, customModels]);

  // Fetch model catalog once
  useEffect(() => {
    let cancelled = false;
    fetch("/api/models")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (Array.isArray(data.models) && data.models.length >= 3) {
          setAvailableModels(data.models);
        }
        if (Array.isArray(data.presets) && data.presets.length > 0) {
          setPresets(data.presets);
        }
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  const { data: usdtRawBalance } = useReadContract({
    address: CELO_USDT_ADDRESS,
    abi: ERC20_BALANCE_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: CELO_MAINNET_CHAIN_ID,
    query: { enabled: Boolean(address && isConnected) },
  });

  const usdtBalance = useMemo(() => {
    if (usdtRawBalance === undefined) return null;
    return Number(formatUnits(usdtRawBalance, 6));
  }, [usdtRawBalance]);

  const selectedModelsKey = selectedModels.join(",");

  useEffect(() => {
    if (!address || !isConnected) {
      setPricing(null);
      setQuotaError(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/quota?address=${encodeURIComponent(
            address
          )}&preset=${encodeURIComponent(presetId)}&models=${encodeURIComponent(
            selectedModelsKey
          )}`
        );
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setQuotaError(
            data.message || "Quota & pricing service is not configured yet."
          );
          setPricing(null);
          return;
        }
        setQuotaError(null);
        setPricing(data.pricing);
        if (data.selfState) {
          setSelfState((prev) =>
            prev.status === "pending" && data.selfState.status !== "verified"
              ? prev
              : data.selfState
          );
        }
      } catch {
        if (!cancelled) {
          setQuotaError("Unable to fetch live quota from backend.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [address, isConnected, selfState.status, presetId, selectedModelsKey]);

  const trimmedLength = inputText.trim().length;
  const isInputValid =
    trimmedLength >= MIN_CHARS && trimmedLength <= MAX_CHARS;
  const isQuotaExhausted = pricing ? pricing.remainingDailyQuota <= 0 : false;
  const isInsufficientBalance =
    usdtBalance !== null && pricing && pricing.priceUsdt > 0
      ? usdtBalance < pricing.priceUsdt
      : false;

  const canSubmit =
    isConnected &&
    !isWrongNetwork &&
    isInputValid &&
    !isVerifying &&
    !isQuotaExhausted &&
    !isInsufficientBalance;

  const runVerification = async () => {
    if (!canSubmit || !address) return;
    setIsVerifying(true);
    setStreamError(null);
    setX402StatusMessage(
      pricing?.priceUsdt === 0
        ? "Running Free Test Ensemble ($0.00)..."
        : "Checking x402 payment authorization..."
    );
    setProgress(makeInitialProgress(selectedModels));

    const controller = new AbortController();
    abortRef.current = controller;
    let completedRedirect = false;

    try {
      const payloadBody = JSON.stringify({
        mode,
        presetId,
        selectedModels,
        queryText: inputText.trim(),
        walletAddress: address,
        sessionPublicKey: sessionState.sessionPublicKey,
      });

      let res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: payloadBody,
      });

      if (res.status === 402) {
        const challenge = await res.json().catch(() => ({}));
        if (!challenge?.paymentRequirements || (!isAltana && !publicClient)) {
          setX402StatusMessage(null);
          setStreamError(
            challenge?.message ||
              "Payment required, but x402 payment requirements were incomplete."
          );
          return;
        }

        let xPaymentHeader: string;
        if (isAltana) {
          if (sessionState.status !== "active") {
            setSessionModalOpen(true);
            throw new Error(
              "Authorize your Altana Session Key to sign x402 USD₮ payments, or sign in with an External Wallet."
            );
          }
          setX402StatusMessage(
            `Signing autonomously via Altana Session Key (${formatUsdt(
              challenge.requiredAmountUsdt ?? pricing?.priceUsdt ?? 0.1
            )})...`
          );
          xPaymentHeader = await signX402WithActiveAltanaSession(
            challenge.paymentRequirements
          );
        } else {
          if (!publicClient) {
            throw new Error("Celo RPC client is not ready yet.");
          }
          setX402StatusMessage(
            `Sign x402 authorization (${formatUsdt(
              challenge.requiredAmountUsdt ?? pricing?.priceUsdt ?? 0.1
            )})...`
          );
          xPaymentHeader = await buildX402PaymentHeader({
            publicClient,
            signerAddress: address,
            requirements: challenge.paymentRequirements,
            signTypedDataAsync,
          });
        }

        setX402StatusMessage("Settling x402 payment on Celo Mainnet...");
        res = await fetch("/api/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-PAYMENT": xPaymentHeader,
          },
          signal: controller.signal,
          body: payloadBody,
        });
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setX402StatusMessage(null);
        setStreamError(
          errData.message ||
            `Verification request returned HTTP ${res.status}.`
        );
        return;
      }

      if (!res.body) {
        setStreamError("Verification stream returned an empty response.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      let sawTerminalEvent = false;

      const processChunk = (chunk: string) => {
        const line = chunk.split("\n").find((l) => l.startsWith("data:"));
        if (!line) return;
        const jsonStr = line.replace(/^data:\s*/, "").trim();
        if (!jsonStr) return;

        const event = JSON.parse(jsonStr) as VerificationSSEEvent;
        if (event.type === "payment_settled") {
          setX402StatusMessage(
            `x402 payment settled (${formatUsdt(event.payload.amountUsdt)})`
          );
        } else if (event.type === "stage_update") {
          setProgress((prev) => ({
            ...prev,
            ...event.payload,
            models: { ...prev.models, ...(event.payload.models || {}) },
            grounding: {
              ...prev.grounding,
              ...(event.payload.grounding || {}),
            },
            alignment: {
              ...prev.alignment,
              ...(event.payload.alignment || {}),
            },
            synthesis: {
              ...prev.synthesis,
              ...(event.payload.synthesis || {}),
            },
          }));
        } else if (event.type === "error") {
          sawTerminalEvent = true;
          setStreamError(event.payload.message);
        } else if (event.type === "complete") {
          sawTerminalEvent = true;
          completedRedirect = true;
          router.push(`/report/${event.payload.reportId}`);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          if (buffer.trim()) processChunk(buffer);
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";

        for (const chunk of chunks) {
          processChunk(chunk);
        }
      }
      if (completedRedirect) return;
      if (!sawTerminalEvent) {
        setStreamError(
          "Verification stream timed out before Stage 4 finished. Completed stages were saved and any settled payment is preserved as a retry credit—click Retry Verification to resume."
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setStreamError(
          err instanceof Error
            ? err.message
            : "Network interruption during verification stream."
        );
      }
    } finally {
      if (!completedRedirect) {
        setIsVerifying(false);
      }
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)]">
      <WorkspaceHeader
        selfState={selfState}
        onOpenWallet={() => setWalletModalOpen(true)}
        onOpenSelf={() => setSelfModalOpen(true)}
        onOpenSession={() => setSessionModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Verification Workspace
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Submit a question or audit an existing answer across three
              independent models.
            </p>
          </div>
          {x402StatusMessage && (
            <Badge variant="accent">{x402StatusMessage}</Badge>
          )}
        </div>

        {/* Single Wallet / Network Guard Banner */}
        {!isConnected && (
          <div className="mb-6 flex flex-col gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Wallet className="h-5 w-5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Connect your wallet to start verifying
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Required to check daily quota, Self Agent ID status, and run
                  x402 settlements on Celo Mainnet.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              className="shrink-0"
              onClick={() => setWalletModalOpen(true)}
            >
              Connect Wallet
            </Button>
          </div>
        )}

        {isWrongNetwork && (
          <div className="mb-6 flex flex-col gap-3 rounded-lg border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 text-[var(--status-contradicted-text)]">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Wrong Network Detected</p>
                <p className="text-xs">
                  Attestra operates exclusively on Celo Mainnet (Chain ID
                  42220). Switch networks to continue.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: CELO_MAINNET_CHAIN_ID })}
            >
              {isSwitching ? "Switching..." : "Switch to Celo Mainnet"}
            </Button>
          </div>
        )}

        {isVerifying || streamError ? (
          <VerificationProgress
            progress={progress}
            errorMessage={streamError}
            onRetry={runVerification}
            onCancel={() => {
              abortRef.current?.abort();
              setIsVerifying(false);
              setStreamError(null);
              setX402StatusMessage(null);
            }}
          />
        ) : (
          <div className="animate-fade-up grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Mode, Model Ensemble, Samples & Editor */}
            <div className="lg:col-span-8 space-y-4">
              {/* Model Ensemble Selector */}
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Model Ensemble (3 Independent Models)
                  </span>
                  <span className="font-mono text-[11px] sm:text-xs text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                    {presetId === "free" ? "$0.00 Test Mode" : "x402 Metered"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ...presets.map((p) => ({
                      id: p.id,
                      label:
                        p.id === "free"
                          ? "Free Test ($0)"
                          : p.id === "fast"
                          ? "Fast ($0.02)"
                          : "Frontier ($0.08)",
                    })),
                    { id: "custom" as ModelPresetId, label: "Custom 3 Models" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPresetId(item.id)}
                      className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer text-center ${
                        presetId === item.id
                          ? "border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
                          : "border-[var(--border-default)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {presetId === "custom" ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="space-y-1">
                        <label
                          htmlFor={`custom-model-${idx}`}
                          className="block text-[11px] font-medium text-[var(--text-secondary)]"
                        >
                          Model {idx + 1}
                        </label>
                        <select
                          id={`custom-model-${idx}`}
                          value={customModels[idx]}
                          onChange={(e) => {
                            const next = [...customModels] as [
                              string,
                              string,
                              string
                            ];
                            next[idx] = e.target.value;
                            setCustomModels(next);
                          }}
                          className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                        >
                          {availableModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Active:{" "}
                    <span className="font-mono text-[var(--text-primary)]">
                      {selectedModels.map(getModelLabel).join(" · ")}
                    </span>
                  </p>
                )}
              </div>

              {/* Input Card */}
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
                <div
                  role="tablist"
                  aria-label="Verification input mode"
                  className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "ask"}
                    onClick={() => setMode("ask")}
                    className={`rounded-sm px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      mode === "ask"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Ask &amp; Verify
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "audit"}
                    onClick={() => setMode("audit")}
                    className={`rounded-sm px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      mode === "audit"
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Audit a Draft
                  </button>
                </div>

                {/* One-click sample prompts */}
                <div className="space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
                  <span className="block sm:inline text-[11px] font-medium text-[var(--text-secondary)] sm:mr-1">
                    Try sample:
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
                    {SAMPLE_INPUTS.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setMode(sample.mode);
                          setInputText(sample.text);
                        }}
                        className="truncate rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] px-2 py-1 text-center text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="verification-input"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-2"
                  >
                    {mode === "ask"
                      ? "Submit an academic question, STEM problem, or research query"
                      : "Paste an AI-generated answer, student draft, or research explanation"}
                  </label>
                  <textarea
                    id="verification-input"
                    rows={9}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    maxLength={MAX_CHARS}
                    placeholder={
                      mode === "ask"
                        ? "Enter your question or problem here..."
                        : "Paste the answer or draft you want Attestra to audit..."
                    }
                    className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-main)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
                  <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                    <span className="font-mono">
                      {trimmedLength} / {MAX_CHARS} chars
                    </span>
                    {trimmedLength > 0 && trimmedLength < MIN_CHARS && (
                      <span className="text-[var(--status-missing-text)]">
                        Min {MIN_CHARS} chars
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="md"
                      disabled={!inputText}
                      onClick={() => setInputText("")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Clear
                    </Button>
                    <Button
                      size="md"
                      disabled={!canSubmit}
                      onClick={runVerification}
                      className="whitespace-nowrap"
                    >
                      <span className="sm:hidden">Verify</span>
                      <span className="hidden sm:inline">
                        Submit for Verification
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Payment Transparency & Identity */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Payment &amp; Eligibility Transparency
                </h2>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      Self Agent ID
                    </span>
                    {selfState.status === "verified" ? (
                      <Badge variant="agreed">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified Human
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelfModalOpen(true)}
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verify for Discount (10/day)
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      Pricing Tier
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {pricing
                        ? pricing.tier === "free_test"
                          ? "Free Test (:free)"
                          : pricing.tier === "verified_subsidized"
                          ? "Verified Subsidized"
                          : pricing.tier === "verified_standard"
                          ? "Verified Standard"
                          : "Unverified Wallet"
                        : isConnected
                        ? "Checking..."
                        : "Wallet Required"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      Charge for This Run
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {pricing
                        ? pricing.availableCreditUsdt
                          ? `${formatUsdt(pricing.priceUsdt)} (Retry Credit)`
                          : formatUsdt(pricing.priceUsdt)
                        : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      Remaining Daily Quota
                    </span>
                    <span className="font-mono text-[var(--text-primary)]">
                      {pricing
                        ? `${pricing.remainingDailyQuota} / ${pricing.maxDailyQuota}`
                        : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">
                      Wallet USD₮ Balance
                    </span>
                    <span className="font-mono text-[var(--text-primary)]">
                      {usdtBalance !== null
                        ? `${usdtBalance.toFixed(2)} USD₮`
                        : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-default)]">
                    <span className="text-[var(--text-secondary)]">
                      Payment Rail
                    </span>
                    {isAltana ? (
                      <button
                        type="button"
                        onClick={() => setSessionModalOpen(true)}
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        <KeyRound className="h-3 w-3" />
                        {sessionState.status === "active"
                          ? `Altana Auto ($${sessionState.spendLimitUsdt.toFixed(
                              2
                            )} cap)`
                          : "Authorize Session Key"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setWalletModalOpen(true)}
                        className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        <Wallet className="h-3 w-3" />
                        {isConnected ? "External (Manual Sign)" : "Choose Sign-In"}
                      </button>
                    )}
                  </div>
                </div>

                {quotaError && (
                  <div className="rounded-md border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-3 text-xs text-[var(--status-missing-text)]">
                    {quotaError}
                  </div>
                )}

                {isQuotaExhausted && (
                  <div className="rounded-md border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-3 text-xs text-[var(--status-contradicted-text)]">
                    Daily quota exhausted for this wallet. Verify with Self
                    Agent ID for higher daily limits or try again tomorrow.
                  </div>
                )}

                {isInsufficientBalance && (
                  <div className="rounded-md border border-[var(--status-contradicted-border)] bg-[var(--status-contradicted-bg)] p-3 text-xs text-[var(--status-contradicted-text)]">
                    Insufficient USD₮ balance on Celo Mainnet for this
                    verification. Switch to the Free Test preset or top up USD₮.
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      <WalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
      />
      <SelfVerifyModal
        open={selfModalOpen}
        onClose={() => setSelfModalOpen(false)}
        walletAddress={address}
        selfState={selfState}
        onStateChange={setSelfState}
      />
      <AltanaSessionModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        walletAddress={address}
        isWrongNetwork={isWrongNetwork}
        sessionState={sessionState}
        onStateChange={setSessionState}
      />
    </div>
  );
}
