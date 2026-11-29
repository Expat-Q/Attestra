export type VerificationMode = "ask" | "audit";

export type ModelPresetId = "free" | "fast" | "frontier" | "custom";

export interface ModelOption {
  id: string;
  label: string;
  provider: string;
  tier: "free" | "fast" | "frontier";
  promptPer1m: number;
  completionPer1m: number;
}

export interface ModelPresetInfo {
  id: ModelPresetId;
  name: string;
  description: string;
  models: [string, string, string];
  baseVerifiedUsdt: number;
  baseUnverifiedUsdt: number;
}

export type SelfVerificationStatus =
  | "unverified"
  | "pending"
  | "verified"
  | "expired"
  | "error";

export interface SelfIdentityState {
  status: SelfVerificationStatus;
  nullifierHash?: string;
  verifiedAt?: string;
  expiresAt?: string;
  qrUrl?: string;
  sessionId?: string;
  errorMessage?: string;
}

export type SessionKeyStatus =
  | "unauthorized"
  | "authorizing"
  | "active"
  | "expired"
  | "revoked"
  | "error";

export interface AltanaSessionKeyState {
  status: SessionKeyStatus;
  sessionPublicKey?: string;
  spendLimitUsdt: number;
  spentUsdt?: number;
  authorizedContracts: string[];
  expiresAt?: string;
  txHash?: string;
  errorMessage?: string;
}

export interface PricingTierInfo {
  tier: "free_test" | "verified_subsidized" | "verified_standard" | "unverified";
  priceUsdt: number;
  availableCreditUsdt?: number;
  remainingDailyQuota: number;
  maxDailyQuota: number;
  subsidizedRemaining: number;
  eligibilityReason: string;
}

export type ExecutionStatus = "pending" | "running" | "completed" | "failed";

export type StepAlignmentOutcome =
  | "agreed"
  | "missing_in_some"
  | "contradictory";

export interface ModelStepView {
  present: boolean;
  summary: string;
  fullReasoning: string;
}

export interface AlignedStep {
  stepNumber: number;
  claim: string;
  outcome: StepAlignmentOutcome;
  models: Record<string, ModelStepView>;
  notes?: string;
}

export type CitationStatus =
  | "verified"
  | "unsupported"
  | "outdated"
  | "inconclusive";

export interface CitationAuditItem {
  id: string;
  claim: string;
  status: CitationStatus;
  sourceTitle?: string;
  sourceDomain?: string;
  publishedDate?: string;
  sourceUrl?: string;
  provider: "Tavily Search" | "arXiv" | "Celo Buy";
  explanation: string;
}

export interface CalibratedSynthesis {
  finalAnswer: string;
  keyCorrections: string[];
  missingReasoning: string[];
  contradictionsIdentified: string[];
  limitations: string[];
  confidenceSummary: string;
}

export interface OnChainProof {
  network: "Celo Mainnet";
  chainId: 42220;
  x402TxHash?: string;
  celoBuyTxHash?: string;
  paymentAmountUsdt: number;
  attributionTag?: string;
  payToAddress?: string;
}

export interface VerificationMetrics {
  modelAgreementPercent: number;
  sourcesGrounded: number;
  sourcesChecked: number;
  contradictionsFlagged: number;
}

export interface VerificationReport {
  id: string;
  title: string;
  mode: VerificationMode;
  presetId?: ModelPresetId;
  selectedModels: string[];
  queryText: string;
  createdAt: string;
  walletAddress: string;
  selfVerified: boolean;
  metrics: VerificationMetrics;
  steps: AlignedStep[];
  citations: CitationAuditItem[];
  synthesis: CalibratedSynthesis;
  onchainProof: OnChainProof;
}

export type PipelineStageKey =
  | "stage_1_models"
  | "stage_2_alignment"
  | "stage_3_grounding"
  | "stage_4_synthesis";

export type ExternalSourceName = "Tavily Search" | "arXiv" | "Celo Buy";

export interface VerificationProgressState {
  stage: PipelineStageKey;
  selectedModels: string[];
  models: Record<
    string,
    { status: ExecutionStatus; latencyMs?: number; error?: string }
  >;
  alignment: {
    status: ExecutionStatus;
    agreedCount?: number;
    missingCount?: number;
    contradictoryCount?: number;
    error?: string;
  };
  grounding: Record<
    ExternalSourceName,
    {
      status: ExecutionStatus;
      /** Number of results this source actually returned. */
      resultsFound?: number;
      /** Short honest detail, e.g. "paid $0.005" or "restored from previous run". */
      detail?: string;
      error?: string;
    }
  >;
  synthesis: {
    status: ExecutionStatus;
    error?: string;
  };
}

export type VerificationSSEEvent =
  | { type: "stage_update"; payload: Partial<VerificationProgressState> }
  | {
      type: "payment_settled";
      payload: { x402TxHash: string; amountUsdt: number };
    }
  | { type: "complete"; payload: { reportId: string } }
  | {
      type: "error";
      payload: {
        code:
          | "INTEGRATION_NOT_CONFIGURED"
          | "PAYMENT_REQUIRED"
          | "PAYMENT_FAILED"
          | "QUOTA_EXHAUSTED"
          | "INSUFFICIENT_BALANCE"
          | "INVALID_INPUT"
          | "PIPELINE_TIMEOUT"
          | "MODEL_UNAVAILABLE"
          | "INTERNAL_ERROR";
        message: string;
        recoverable: boolean;
        missingEnv?: string[];
      };
    };

export interface ApiErrorResponse {
  code: string;
  message: string;
  missingEnv?: string[];
  requiredAmountUsdt?: number;
  payToAddress?: string;
}
