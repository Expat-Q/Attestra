import type {
  ModelOption,
  ModelPresetId,
  ModelPresetInfo,
} from "@/lib/contracts/api";

export const CURATED_MODELS: ModelOption[] = [
  {
    id: "groq/openai/gpt-oss-120b",
    label: "GPT-OSS 120B (Groq)",
    provider: "Groq",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "groq/qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B (Groq)",
    provider: "Groq",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "groq/openai/gpt-oss-20b",
    label: "GPT-OSS 20B (Groq)",
    provider: "Groq",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "google/gemma-4-31b-it:free",
    label: "Gemma 4 31B (Free)",
    provider: "Google",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "baidu/ernie-5.5-flash-preview:free",
    label: "ERNIE 5.5 Flash (Free)",
    provider: "Baidu",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "nvidia/nemotron-3.5-lightning:free",
    label: "Nemotron 3.5 Lightning (Free)",
    provider: "NVIDIA",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "openrouter/free",
    label: "OpenRouter Auto (Free)",
    provider: "OpenRouter",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    label: "Nemotron 3 Nano Reasoning (Free)",
    provider: "NVIDIA",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "google/gemma-4-26b-a4b-it:free",
    label: "Gemma 4 26B (Free)",
    provider: "Google",
    tier: "free",
    promptPer1m: 0,
    completionPer1m: 0,
  },
  {
    id: "openai/gpt-4o-mini",
    label: "GPT-4o Mini",
    provider: "OpenAI",
    tier: "fast",
    promptPer1m: 0.15,
    completionPer1m: 0.6,
  },
  {
    id: "google/gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    provider: "Google",
    tier: "fast",
    promptPer1m: 0.3,
    completionPer1m: 2.5,
  },
  {
    id: "deepseek/deepseek-chat",
    label: "DeepSeek Chat",
    provider: "DeepSeek",
    tier: "fast",
    promptPer1m: 0.2574,
    completionPer1m: 1.0287,
  },
  {
    id: "anthropic/claude-sonnet-4.5",
    label: "Claude Sonnet 4.5",
    provider: "Anthropic",
    tier: "frontier",
    promptPer1m: 3.0,
    completionPer1m: 15.0,
  },
];

export const MODEL_PRESETS: ModelPresetInfo[] = [
  {
    id: "free",
    name: "Free Test Ensemble",
    description:
      "Three ultra-fast Groq free-tier models for sub-10s end-to-end verification testing.",
    models: [
      "groq/openai/gpt-oss-120b",
      "groq/qwen/qwen3.8-27b",
      "groq/openai/gpt-oss-20b",
    ],
    baseVerifiedUsdt: 0,
    baseUnverifiedUsdt: 0,
  },
  {
    id: "fast",
    name: "Balanced Fast Ensemble",
    description:
      "GPT-4o Mini, Gemini 2.5 Flash, and DeepSeek Chat for sub-cent API cost.",
    models: [
      "openai/gpt-4o-mini",
      "google/gemini-2.5-flash",
      "deepseek/deepseek-chat",
    ],
    baseVerifiedUsdt: 0.02,
    baseUnverifiedUsdt: 0.1,
  },
  {
    id: "frontier",
    name: "Frontier Deep Audit",
    description:
      "Includes Claude Sonnet 4.5 alongside Gemini 2.5 Flash and DeepSeek.",
    models: [
      "anthropic/claude-sonnet-4.5",
      "google/gemini-2.5-flash",
      "deepseek/deepseek-chat",
    ],
    baseVerifiedUsdt: 0.08,
    baseUnverifiedUsdt: 0.15,
  },
];

export function getModelLabel(modelId: string): string {
  const found = CURATED_MODELS.find((m) => m.id === modelId);
  if (found) return found.label;
  const short = modelId.split("/").pop() || modelId;
  return short.replace(/:free$/, " (Free)");
}

export function getDailyLimits() {
  return {
    subsidizedDailyLimit: Math.max(
      1,
      Number(process.env.SUBSIDIZED_DAILY_LIMIT || 3)
    ),
    verifiedDailyLimit: Math.max(
      1,
      Number(process.env.VERIFIED_DAILY_LIMIT || 10)
    ),
    unverifiedDailyLimit: Math.max(
      1,
      Number(process.env.UNVERIFIED_DAILY_LIMIT || 2)
    ),
  };
}

export function estimateModelsApiCostUsdt(models: string[]): number {
  let total = 0;
  for (const m of models) {
    const known = CURATED_MODELS.find((c) => c.id === m);
    if (!known) {
      // Conservative fallback for unknown OpenRouter custom model IDs
      total += 0.015;
      continue;
    }
    if (known.tier === "free") continue;
    // ~1,500 input + ~1,200 output tokens per Stage 1 model
    total +=
      (known.promptPer1m * 1500 + known.completionPer1m * 1200) / 1_000_000;
  }
  const allFree =
    models.length > 0 &&
    models.every((m) => m.endsWith(":free") || m.startsWith("groq/"));
  if (!allFree) {
    // Stage 2 + 3 + 4 arbiter (gemini-2.5-flash ~5k in / 1.5k out)
    total += (0.3 * 5000 + 2.5 * 1500) / 1_000_000;
  }
  return total;
}

export function computeVerificationPrice(params: {
  presetId?: ModelPresetId;
  models: string[];
  selfVerified: boolean;
  subsidizedRemaining: number;
}): { priceUsdt: number; isAllFree: boolean } {
  const { models, selfVerified, subsidizedRemaining } = params;
  const isAllFree =
    models.length > 0 &&
    models.every((m) => m.endsWith(":free") || m.startsWith("groq/"));

  if (isAllFree) {
    const testPrice = Number(process.env.FREE_PRESET_TEST_PRICE_USDT || 0);
    const priceUsdt =
      Number.isFinite(testPrice) && testPrice > 0
        ? Math.round(testPrice * 100) / 100
        : 0;
    return { priceUsdt, isAllFree: priceUsdt === 0 };
  }

  const estimatedCost = estimateModelsApiCostUsdt(models);
  // Guarantee at least 2x cost coverage (rounded up to nearest $0.01)
  const profitFloor = Math.ceil(estimatedCost * 2 * 100) / 100;

  const hasFrontier = models.some((m) => {
    const known = CURATED_MODELS.find((c) => c.id === m);
    return (
      known?.tier === "frontier" ||
      m.includes("sonnet") ||
      m.includes("opus") ||
      m.includes("gpt-5") ||
      m.includes("o3")
    );
  });

  if (hasFrontier) {
    const baseVerified = subsidizedRemaining > 0 ? 0.06 : 0.08;
    const baseUnverified = 0.15;
    return {
      priceUsdt: selfVerified
        ? Math.max(baseVerified, profitFloor)
        : Math.max(baseUnverified, Math.ceil(profitFloor * 1.5 * 100) / 100),
      isAllFree: false,
    };
  }

  const baseVerified = subsidizedRemaining > 0 ? 0.02 : 0.05;
  const baseUnverified = 0.1;
  return {
    priceUsdt: selfVerified
      ? Math.max(baseVerified, profitFloor)
      : Math.max(baseUnverified, profitFloor),
    isAllFree: false,
  };
}
