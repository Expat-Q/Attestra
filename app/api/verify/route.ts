import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 180;
export const dynamic = "force-dynamic";
import { getCollections } from "@/lib/db/mongodb";
import { runVerificationPipeline } from "@/lib/ai/pipeline";
import {
  computeVerificationPrice,
  getDailyLimits,
  MODEL_PRESETS,
} from "@/lib/ai/catalog";
import type {
  ModelPresetId,
  VerificationMode,
  VerificationSSEEvent,
} from "@/lib/contracts/api";

const CELO_USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";

function encodeSSE(event: VerificationSSEEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

function buildCeloUsdtPaymentRequirements(
  requiredAmountUsdt: number,
  payTo: string
) {
  const atomicUnits = String(Math.round(requiredAmountUsdt * 1_000_000));
  return {
    scheme: "exact",
    network: "eip155:42220",
    amount: atomicUnits,
    payTo,
    maxTimeoutSeconds: 300,
    asset: CELO_USDT,
    extra: {
      name: "Tether USD",
      version: "1",
      assetTransferMethod: "eip3009",
    },
  };
}

async function settleX402Payment(
  paymentHeader: string,
  requiredAmountUsdt: number,
  payTo: string
): Promise<{ ok: boolean; txHash?: string; error?: string }> {
  const apiKey = process.env.X402_FACILITATOR_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "X402_FACILITATOR_API_KEY is not configured." };
  }

  const paymentRequirements = buildCeloUsdtPaymentRequirements(
    requiredAmountUsdt,
    payTo
  );

  try {
    const decodedPayload = JSON.parse(
      Buffer.from(paymentHeader, "base64").toString("utf8")
    );
    const effectiveRequirements = paymentRequirements;

    const verifyRes = await fetch("https://api.x402.celo.org/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        x402Version: decodedPayload?.x402Version ?? 2,
        paymentPayload: decodedPayload,
        paymentRequirements: effectiveRequirements,
      }),
    });

    if (!verifyRes.ok) {
      const errBody = await verifyRes.text().catch(() => "");
      return {
        ok: false,
        error: `x402 verification failed (HTTP ${verifyRes.status})${
          errBody ? `: ${errBody.slice(0, 220)}` : "."
        }`,
      };
    }

    const settleRes = await fetch("https://api.x402.celo.org/settle", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        x402Version: decodedPayload?.x402Version ?? 2,
        paymentPayload: decodedPayload,
        paymentRequirements: effectiveRequirements,
      }),
    });

    if (!settleRes.ok) {
      const errBody = await settleRes.text().catch(() => "");
      return {
        ok: false,
        error: `x402 settlement failed (HTTP ${settleRes.status})${
          errBody ? `: ${errBody.slice(0, 220)}` : "."
        }`,
      };
    }

    const settleData = await settleRes.json();
    return {
      ok: true,
      txHash: settleData?.transaction || settleData?.txHash,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "x402 facilitator request failed.",
    };
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const queryText =
    typeof body?.queryText === "string" ? body.queryText.trim() : "";
  const mode: VerificationMode = body?.mode === "audit" ? "audit" : "ask";
  const presetId: ModelPresetId = body?.presetId || "fast";
  const walletAddress =
    typeof body?.walletAddress === "string" ? body.walletAddress : "";

  const rawModels = Array.isArray(body?.selectedModels)
    ? body.selectedModels.filter((m: unknown) => typeof m === "string")
    : [];
  const selectedModels: string[] =
    rawModels.length === 3
      ? rawModels
      : MODEL_PRESETS.find((p) => p.id === presetId)?.models ||
        MODEL_PRESETS[1].models;

  if (queryText.length < 20 || !walletAddress.startsWith("0x")) {
    return NextResponse.json(
      {
        code: "INVALID_INPUT",
        message:
          "Valid walletAddress and queryText (at least 20 characters) are required.",
      },
      { status: 400 }
    );
  }

  const missingEnv = ["OPENROUTER_API_KEY", "MONGODB_URI"].filter(
    (key) => !process.env[key]
  );

  if (missingEnv.length > 0) {
    return NextResponse.json(
      {
        code: "INTEGRATION_NOT_CONFIGURED",
        message: `Missing required environment variable(s): ${missingEnv.join(
          ", "
        )}.`,
        missingEnv,
      },
      { status: 501 }
    );
  }

  const collections = await getCollections();
  if (!collections) {
    return NextResponse.json(
      {
        code: "INTEGRATION_NOT_CONFIGURED",
        message: "MongoDB connection is not configured.",
        missingEnv: ["MONGODB_URI"],
      },
      { status: 501 }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const verifiedSession = await collections.selfSessions.findOne({
    walletAddress: walletAddress.toLowerCase(),
    status: "verified",
  });

  const selfVerified = Boolean(verifiedSession);
  const identityKey =
    verifiedSession?.nullifierHash || walletAddress.toLowerCase();
  const quotaKey = `${identityKey}:${today}`;
  const quotaDoc = await collections.quotas.findOne({ key: quotaKey });

  const totalUsedToday = quotaDoc?.totalCount ?? 0;
  const subsidizedUsedToday = quotaDoc?.subsidizedCount ?? 0;
  const limits = getDailyLimits();

  const maxDailyQuota = selfVerified
    ? limits.verifiedDailyLimit
    : limits.unverifiedDailyLimit;

  if (totalUsedToday >= maxDailyQuota) {
    return NextResponse.json(
      {
        code: "QUOTA_EXHAUSTED",
        message: `Daily limit of ${maxDailyQuota} requests reached. ${
          selfVerified
            ? "Try again tomorrow."
            : "Verify with Self Agent ID for higher daily limits."
        }`,
      },
      { status: 429 }
    );
  }

  const subsidizedRemaining = selfVerified
    ? Math.max(0, limits.subsidizedDailyLimit - subsidizedUsedToday)
    : 0;

  const { priceUsdt } = computeVerificationPrice({
    presetId,
    models: selectedModels,
    selfVerified,
    subsidizedRemaining,
  });

  let x402TxHash: string | undefined;
  let claimedCreditTxHash: string | undefined;

  if (priceUsdt > 0) {
    const staleInUseCutoff = new Date(Date.now() - 3 * 60 * 1000).toISOString();
    const claimedCredit = await collections.paymentCredits.findOneAndUpdate(
      {
        walletAddress: walletAddress.toLowerCase(),
        amountUsdt: { $gte: priceUsdt },
        $or: [
          { status: "available" },
          { status: "in_use", updatedAt: { $lt: staleInUseCutoff } },
        ],
      },
      {
        $set: {
          status: "in_use",
          updatedAt: new Date().toISOString(),
        },
      },
      { returnDocument: "after" }
    );

    if (claimedCredit) {
      claimedCreditTxHash = claimedCredit.txHash;
      x402TxHash = claimedCredit.txHash;
    } else {
      const payTo = process.env.X402_PAY_TO_ADDRESS;
      if (!payTo || !process.env.X402_FACILITATOR_API_KEY) {
        return NextResponse.json(
          {
            code: "INTEGRATION_NOT_CONFIGURED",
            message:
              "Paid verification requires X402_PAY_TO_ADDRESS and X402_FACILITATOR_API_KEY.",
            missingEnv: ["X402_PAY_TO_ADDRESS", "X402_FACILITATOR_API_KEY"],
          },
          { status: 501 }
        );
      }

      const xPaymentHeader = req.headers.get("x-payment");
      if (!xPaymentHeader) {
        return NextResponse.json(
          {
            code: "PAYMENT_REQUIRED",
            message: `Payment of $${priceUsdt.toFixed(
              2
            )} USD₮ on Celo Mainnet is required via x402.`,
            requiredAmountUsdt: priceUsdt,
            payToAddress: payTo,
            paymentRequirements: buildCeloUsdtPaymentRequirements(
              priceUsdt,
              payTo
            ),
          },
          { status: 402 }
        );
      }

      const settlement = await settleX402Payment(xPaymentHeader, priceUsdt, payTo);
      if (!settlement.ok) {
        return NextResponse.json(
          {
            code: "PAYMENT_FAILED",
            message: settlement.error || "x402 payment could not be settled.",
          },
          { status: 402 }
        );
      }
      x402TxHash = settlement.txHash;
      // Record credit upfront as "in_use" so even a hard serverless timeout preserves it
      if (x402TxHash) {
        const nowIso = new Date().toISOString();
        await collections.paymentCredits
          .updateOne(
            { txHash: x402TxHash },
            {
              $setOnInsert: {
                walletAddress: walletAddress.toLowerCase(),
                txHash: x402TxHash,
                amountUsdt: priceUsdt,
                status: "in_use",
                createdAt: nowIso,
                updatedAt: nowIso,
              },
            },
            { upsert: true }
          )
          .catch(() => null);
        claimedCreditTxHash = x402TxHash;
      }
    }
  }

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: VerificationSSEEvent) => {
        controller.enqueue(encodeSSE(event));
      };

      try {
        if (x402TxHash) {
          emit({
            type: "payment_settled",
            payload: {
              x402TxHash,
              amountUsdt: priceUsdt,
            },
          });
        }

        const report = await runVerificationPipeline(
          {
            mode,
            presetId,
            selectedModels,
            queryText,
            walletAddress,
            selfVerified,
            paymentAmountUsdt: priceUsdt,
            x402TxHash,
          },
          emit
        );

        await collections.reports.insertOne(report);

        if (claimedCreditTxHash) {
          await collections.paymentCredits
            .updateOne(
              {
                walletAddress: walletAddress.toLowerCase(),
                txHash: claimedCreditTxHash,
                status: "in_use",
              },
              {
                $set: {
                  status: "redeemed",
                  redeemedAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                  reportId: report.id,
                },
              }
            )
            .catch(() => null);
        }

        await collections.quotas.updateOne(
          { key: quotaKey },
          {
            $set: {
              key: quotaKey,
              identityKey,
              usageDate: today,
              updatedAt: new Date().toISOString(),
            },
            $inc: {
              totalCount: 1,
              subsidizedCount:
                priceUsdt > 0 && selfVerified && subsidizedRemaining > 0 ? 1 : 0,
            },
          },
          { upsert: true }
        );

        emit({ type: "complete", payload: { reportId: report.id } });
      } catch (err) {
        let creditNote = "";
        if (claimedCreditTxHash) {
          await collections.paymentCredits
            .updateOne(
              {
                walletAddress: walletAddress.toLowerCase(),
                txHash: claimedCreditTxHash,
                status: "in_use",
              },
              {
                $set: {
                  status: "available",
                  updatedAt: new Date().toISOString(),
                },
              }
            )
            .catch(() => null);
          creditNote =
            " Your retry credit remains active—click Retry Verification to resume from the last completed stage without paying again.";
        } else if (x402TxHash && priceUsdt > 0) {
          const nowIso = new Date().toISOString();
          await collections.paymentCredits
            .updateOne(
              { txHash: x402TxHash },
              {
                $setOnInsert: {
                  walletAddress: walletAddress.toLowerCase(),
                  txHash: x402TxHash,
                  amountUsdt: priceUsdt,
                  status: "available",
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
              },
              { upsert: true }
            )
            .catch(() => null);
          creditNote = ` Your $${priceUsdt.toFixed(
            2
          )} USD₮ payment was saved as a retry credit—click Retry Verification to resume from the last completed stage without paying again.`;
        }

        const baseMsg =
          err instanceof Error
            ? err.message
            : "Verification pipeline failed.";

        emit({
          type: "error",
          payload: {
            code: "INTERNAL_ERROR",
            message: `${baseMsg}${creditNote}`,
            recoverable: true,
          },
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
