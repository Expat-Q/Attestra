import { NextRequest, NextResponse } from "next/server";
import { getAgentsForHuman } from "@selfxyz/agent-sdk";
import { getCollections } from "@/lib/db/mongodb";
import {
  computeVerificationPrice,
  getDailyLimits,
  MODEL_PRESETS,
} from "@/lib/ai/catalog";
import type { ModelPresetId, PricingTierInfo } from "@/lib/contracts/api";

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address || !address.startsWith("0x")) {
    return NextResponse.json(
      { code: "INVALID_INPUT", message: "Valid Celo wallet address required." },
      { status: 400 }
    );
  }

  const presetId = (req.nextUrl.searchParams.get("preset") ||
    "fast") as ModelPresetId;
  const modelsParam = req.nextUrl.searchParams.get("models");
  const selectedModels = modelsParam
    ? modelsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3)
    : MODEL_PRESETS.find((p) => p.id === presetId)?.models ||
      MODEL_PRESETS[1].models;

  const collections = await getCollections();
  if (!collections) {
    return NextResponse.json(
      {
        code: "INTEGRATION_NOT_CONFIGURED",
        message:
          "Quota lookup requires MongoDB configuration (MONGODB_URI missing).",
        missingEnv: ["MONGODB_URI"],
      },
      { status: 501 }
    );
  }

  const normalized = address.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);

  let verifiedSession = await collections.selfSessions.findOne({
    walletAddress: normalized,
    status: "verified",
  });

  if (!verifiedSession) {
    const liveAgents = await getAgentsForHuman(address, {
      network: "mainnet",
    }).catch(() => null);
    if (liveAgents?.agents && liveAgents.agents.length > 0) {
      const primary = liveAgents.agents[0];
      const now = new Date().toISOString();
      await collections.selfSessions.updateOne(
        { walletAddress: normalized },
        {
          $set: {
            walletAddress: normalized,
            status: "verified",
            nullifierHash: `self-agent-${primary.agentId}`,
            updatedAt: now,
          },
          $setOnInsert: {
            createdAt: now,
            sessionId: `onchain-${primary.agentId}`,
          },
        },
        { upsert: true }
      );
      verifiedSession = await collections.selfSessions.findOne({
        walletAddress: normalized,
        status: "verified",
      });
    }
  }

  const selfVerified = Boolean(verifiedSession);
  const identityKey = verifiedSession?.nullifierHash || normalized;
  const quotaDoc = await collections.quotas.findOne({
    key: `${identityKey}:${today}`,
  });

  const totalUsed = quotaDoc?.totalCount ?? 0;
  const subsidizedUsed = quotaDoc?.subsidizedCount ?? 0;
  const limits = getDailyLimits();

  const subsidizedRemaining = selfVerified
    ? Math.max(0, limits.subsidizedDailyLimit - subsidizedUsed)
    : 0;

  const { priceUsdt, isAllFree } = computeVerificationPrice({
    presetId,
    models: selectedModels,
    selfVerified,
    subsidizedRemaining,
  });

  const staleInUseCutoff = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const availableCredit =
    priceUsdt > 0
      ? await collections.paymentCredits.findOne({
          walletAddress: normalized,
          amountUsdt: { $gte: priceUsdt },
          $or: [
            { status: "available" },
            { status: "in_use", updatedAt: { $lt: staleInUseCutoff } },
          ],
        })
      : null;

  const effectivePriceUsdt = availableCredit ? 0 : priceUsdt;

  const maxDailyQuota = selfVerified
    ? limits.verifiedDailyLimit
    : limits.unverifiedDailyLimit;

  const pricing: PricingTierInfo = {
    tier: isAllFree
      ? "free_test"
      : selfVerified
      ? subsidizedRemaining > 0
        ? "verified_subsidized"
        : "verified_standard"
      : "unverified",
    priceUsdt: effectivePriceUsdt,
    ...(availableCredit ? { availableCreditUsdt: availableCredit.amountUsdt } : {}),
    remainingDailyQuota: Math.max(0, maxDailyQuota - totalUsed),
    maxDailyQuota,
    subsidizedRemaining,
    eligibilityReason: availableCredit
      ? `Retry credit active ($${availableCredit.amountUsdt.toFixed(2)} USD₮ already settled)`
      : isAllFree
      ? "Free :free OpenRouter testing models ($0.00)"
      : selfVerified
      ? subsidizedRemaining > 0
        ? "Self Agent ID verified (subsidized daily quota available)"
        : "Self Agent ID verified (standard human rate)"
      : "Unverified wallet rate",
  };

  return NextResponse.json({
    pricing,
    limits,
    selfState: verifiedSession
      ? {
          status: "verified",
          nullifierHash: verifiedSession.nullifierHash,
          expiresAt: verifiedSession.expiresAt,
        }
      : { status: "unverified" },
  });
}
