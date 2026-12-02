import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import type { PublicClient } from "viem";
import { GET as getAgentCard } from "@/app/agent-card.json/route";
import {
  MODEL_PRESETS,
  computeVerificationPrice,
  getDailyLimits,
} from "@/lib/ai/catalog";
import { extractJsonObject } from "@/lib/ai/models";
import { buildX402PaymentHeader } from "@/lib/celo/x402Client";

const CELO_USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const TEST_WALLET = "0x1111111111111111111111111111111111111111" as const;
const PAY_TO = "0x3C80818c4ebA036D54775Bd0D8994d3dfc0b7A25" as const;

const mockCollections = {
  selfSessions: {
    findOne: vi.fn(),
  },
  quotas: {
    findOne: vi.fn(),
    updateOne: vi.fn().mockResolvedValue({ acknowledged: true }),
  },
  paymentCredits: {
    findOneAndUpdate: vi.fn().mockResolvedValue(null),
    updateOne: vi.fn().mockResolvedValue({ acknowledged: true }),
  },
  reports: {
    insertOne: vi.fn().mockResolvedValue({ acknowledged: true }),
  },
  checkpoints: {
    findOne: vi.fn().mockResolvedValue(null),
    updateOne: vi.fn().mockResolvedValue({ acknowledged: true }),
    deleteOne: vi.fn().mockResolvedValue({ acknowledged: true }),
  },
};

vi.mock("@/lib/db/mongodb", () => ({
  getCollections: vi.fn(async () => mockCollections),
}));

vi.mock("@/lib/ai/pipeline", () => ({
  runVerificationPipeline: vi.fn(async (input, emit) => {
    emit({
      type: "stage_update",
      payload: { stage: "stage_1_models", models: {} },
    });
    return {
      id: "test-report-id",
      title: "Test Verification Report",
      mode: input.mode,
      presetId: input.presetId,
      selectedModels: input.selectedModels,
      queryText: input.queryText,
      createdAt: "2026-12-02T00:00:00.000Z",
      walletAddress: input.walletAddress,
      selfVerified: input.selfVerified,
      metrics: {
        modelAgreementPercent: 100,
        sourcesGrounded: 2,
        sourcesChecked: 2,
        contradictionsFlagged: 0,
      },
      steps: [],
      citations: [],
      synthesis: {
        finalAnswer: "Verified test output.",
        keyCorrections: [],
        missingReasoning: [],
        contradictionsIdentified: [],
        limitations: [],
        confidenceSummary: "100% Model Agreement",
      },
      onchainProof: {
        network: "Celo Mainnet",
        chainId: 42220,
        x402TxHash: input.x402TxHash,
        paymentAmountUsdt: input.paymentAmountUsdt,
      },
    };
  }),
}));

describe("ERC-8004 Agent Card", () => {
  it("exposes valid Celo Mainnet ERC-8004 registration metadata with x402 support", async () => {
    const res = await getAgentCard();
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.type).toBe(
      "https://eips.ethereum.org/EIPS/eip-8004#registration-v1"
    );
    expect(body.name).toBe("Attestra");
    expect(body.active).toBe(true);
    expect(body.x402Support).toBe(true);
    expect(body.chainId).toBe(42220);
    expect(Array.isArray(body.services)).toBe(true);
    expect(body.services[0]).toMatchObject({
      name: "x402-verify",
      endpoint: "/api/verify",
      pricing: {
        asset: "USD₮",
        tokenAddress: CELO_USDT,
      },
    });
  });
});

describe("Self Agent ID Pricing & Daily Quotas", () => {
  const originalTestPrice = process.env.FREE_PRESET_TEST_PRICE_USDT;

  afterEach(() => {
    if (originalTestPrice === undefined) {
      delete process.env.FREE_PRESET_TEST_PRICE_USDT;
    } else {
      process.env.FREE_PRESET_TEST_PRICE_USDT = originalTestPrice;
    }
  });

  it("computes $0 for Free Test preset unless FREE_PRESET_TEST_PRICE_USDT is set", () => {
    delete process.env.FREE_PRESET_TEST_PRICE_USDT;
    const freeModels = MODEL_PRESETS[0].models;

    expect(
      computeVerificationPrice({
        presetId: "free",
        models: freeModels,
        selfVerified: false,
        subsidizedRemaining: 0,
      })
    ).toEqual({ priceUsdt: 0, isAllFree: true });

    process.env.FREE_PRESET_TEST_PRICE_USDT = "0.01";
    expect(
      computeVerificationPrice({
        presetId: "free",
        models: freeModels,
        selfVerified: false,
        subsidizedRemaining: 0,
      })
    ).toEqual({ priceUsdt: 0.01, isAllFree: false });
  });

  it("applies Self-verified subsidized vs standard vs unverified pricing tiers", () => {
    const fastModels = MODEL_PRESETS[1].models;
    const frontierModels = MODEL_PRESETS[2].models;

    expect(
      computeVerificationPrice({
        presetId: "fast",
        models: fastModels,
        selfVerified: true,
        subsidizedRemaining: 2,
      }).priceUsdt
    ).toBe(0.02);

    expect(
      computeVerificationPrice({
        presetId: "fast",
        models: fastModels,
        selfVerified: true,
        subsidizedRemaining: 0,
      }).priceUsdt
    ).toBe(0.05);

    expect(
      computeVerificationPrice({
        presetId: "fast",
        models: fastModels,
        selfVerified: false,
        subsidizedRemaining: 0,
      }).priceUsdt
    ).toBe(0.1);

    // Frontier subsidized base is $0.06, raised to $0.07 by the 2x API cost profit floor
    expect(
      computeVerificationPrice({
        presetId: "frontier",
        models: frontierModels,
        selfVerified: true,
        subsidizedRemaining: 1,
      }).priceUsdt
    ).toBe(0.07);

    expect(
      computeVerificationPrice({
        presetId: "frontier",
        models: frontierModels,
        selfVerified: false,
        subsidizedRemaining: 0,
      }).priceUsdt
    ).toBe(0.15);
  });

  it("returns expected default daily quota limits", () => {
    const limits = getDailyLimits();
    expect(limits.verifiedDailyLimit).toBeGreaterThanOrEqual(
      limits.unverifiedDailyLimit
    );
    expect(limits.subsidizedDailyLimit).toBeGreaterThanOrEqual(1);
  });
});

describe("x402 v2 EIP-3009 Payment Header & /api/verify Flow", () => {
  const originalEnv = {
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    MONGODB_URI: process.env.MONGODB_URI,
    X402_PAY_TO_ADDRESS: process.env.X402_PAY_TO_ADDRESS,
    X402_FACILITATOR_API_KEY: process.env.X402_FACILITATOR_API_KEY,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENROUTER_API_KEY = "test-openrouter-key";
    process.env.MONGODB_URI = "mongodb://localhost:27017/attestra-test";
    process.env.X402_PAY_TO_ADDRESS = PAY_TO;
    process.env.X402_FACILITATOR_API_KEY = "test-facilitator-key";
    mockCollections.selfSessions.findOne.mockResolvedValue(null);
    mockCollections.quotas.findOne.mockResolvedValue(null);
    mockCollections.paymentCredits.findOneAndUpdate.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.entries(originalEnv).forEach(([k, v]) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    });
  });

  it("builds a valid base64 x402 v2 EIP-3009 payment header", async () => {
    const mockPublicClient = {
      readContract: vi
        .fn()
        .mockResolvedValueOnce("Tether USD")
        .mockResolvedValueOnce("1"),
    } as unknown as PublicClient;

    const signTypedDataAsync = vi.fn(
      async () => ("0x" + "ab".repeat(65)) as `0x${string}`
    );

    const header = await buildX402PaymentHeader({
      publicClient: mockPublicClient,
      signerAddress: TEST_WALLET,
      requirements: {
        scheme: "exact",
        network: "eip155:42220",
        amount: "20000",
        payTo: PAY_TO,
        asset: CELO_USDT,
      },
      signTypedDataAsync,
    });

    const decoded = JSON.parse(Buffer.from(header, "base64").toString("utf8"));
    expect(decoded.x402Version).toBe(2);
    expect(decoded.accepted).toMatchObject({
      scheme: "exact",
      network: "eip155:42220",
      amount: "20000",
      payTo: PAY_TO,
      asset: CELO_USDT,
      extra: {
        name: "Tether USD",
        version: "1",
        assetTransferMethod: "eip3009",
      },
    });
    expect(decoded.payload.authorization).toMatchObject({
      from: TEST_WALLET,
      to: PAY_TO,
      value: "20000",
    });
    expect(signTypedDataAsync).toHaveBeenCalledTimes(1);
  });

  it("returns 400 INVALID_INPUT when walletAddress or queryText is missing", async () => {
    const { POST } = await import("@/app/api/verify/route");
    const req = new NextRequest("http://localhost:3000/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queryText: "too short" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("INVALID_INPUT");
  });

  it("returns 402 PAYMENT_REQUIRED with x402 v2 requirements and respects Self Agent ID discount", async () => {
    const { POST } = await import("@/app/api/verify/route");

    // 1. Unverified wallet -> $0.10 (100000 atomic USD₮)
    const unverifiedReq = new NextRequest("http://localhost:3000/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "ask",
        presetId: "fast",
        walletAddress: TEST_WALLET,
        queryText: "Derive the characteristic impedance of a lossless transmission line.",
      }),
    });

    const res1 = await POST(unverifiedReq);
    expect(res1.status).toBe(402);
    const challenge1 = await res1.json();
    expect(challenge1.code).toBe("PAYMENT_REQUIRED");
    expect(challenge1.requiredAmountUsdt).toBe(0.1);
    expect(challenge1.paymentRequirements).toMatchObject({
      scheme: "exact",
      network: "eip155:42220",
      amount: "100000",
      payTo: PAY_TO,
      asset: CELO_USDT,
      extra: {
        name: "Tether USD",
        version: "1",
        assetTransferMethod: "eip3009",
      },
    });

    // 2. Self-verified human -> $0.02 subsidized (20000 atomic USD₮)
    mockCollections.selfSessions.findOne.mockResolvedValueOnce({
      walletAddress: TEST_WALLET.toLowerCase(),
      status: "verified",
      nullifierHash: "0xself-nullifier-123",
    });

    const verifiedReq = new NextRequest("http://localhost:3000/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "ask",
        presetId: "fast",
        walletAddress: TEST_WALLET,
        queryText: "Derive the characteristic impedance of a lossless transmission line.",
      }),
    });

    const res2 = await POST(verifiedReq);
    expect(res2.status).toBe(402);
    const challenge2 = await res2.json();
    expect(challenge2.requiredAmountUsdt).toBe(0.02);
    expect(challenge2.paymentRequirements.amount).toBe("20000");
  });

  it("verifies and settles X-PAYMENT via facilitator and streams SSE verification completion", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/verify")) {
        return new Response(JSON.stringify({ isValid: true }), { status: 200 });
      }
      if (url.endsWith("/settle")) {
        return new Response(
          JSON.stringify({ transaction: "0xsettledtxhash123" }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const paymentHeader = Buffer.from(
      JSON.stringify({
        x402Version: 2,
        payload: { signature: "0xmock", authorization: {} },
      })
    ).toString("base64");

    const { POST } = await import("@/app/api/verify/route");
    const req = new NextRequest("http://localhost:3000/api/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-PAYMENT": paymentHeader,
      },
      body: JSON.stringify({
        mode: "ask",
        presetId: "fast",
        walletAddress: TEST_WALLET,
        queryText: "Derive the characteristic impedance of a lossless transmission line.",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/event-stream");

    const sseText = await res.text();
    expect(sseText).toContain('"type":"payment_settled"');
    expect(sseText).toContain("0xsettledtxhash123");
    expect(sseText).toContain('"type":"complete"');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mockCollections.paymentCredits.updateOne).toHaveBeenCalledTimes(2);
  });
});

describe("Agent Output JSON Repair", () => {
  it("repairs unescaped LaTeX backslashes and trailing commas in LLM JSON", () => {
    const raw = `\`\`\`json
{
  "steps": [
    { "stepNumber": 1, "claim": "Use Z_0 = \\sqrt{L/C} and \\alpha \\approx 0", "reasoning": "Standard lossless form" },
  ],
  "finalAnswer": "Z_0 = \\sqrt{L/C} \\Omega",
  "citations": []
}
\`\`\``;

    const parsed = extractJsonObject(raw) as {
      steps: Array<{ claim: string }>;
      finalAnswer: string;
    };
    expect(parsed.steps).toHaveLength(1);
    expect(parsed.steps[0].claim).toContain("\\sqrt{L/C}");
    expect(parsed.finalAnswer).toContain("\\Omega");
  });
});
