import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getAgentsForHuman,
  requestRegistration,
} from "@selfxyz/agent-sdk";
import { getCollections } from "@/lib/db/mongodb";

export async function GET(req: NextRequest) {
  const walletAddress = req.nextUrl.searchParams.get("walletAddress");
  if (!walletAddress || !walletAddress.startsWith("0x")) {
    return NextResponse.json(
      { code: "INVALID_INPUT", message: "Valid walletAddress is required." },
      { status: 400 }
    );
  }

  const normalized = walletAddress.toLowerCase();
  const collections = await getCollections().catch(() => null);

  try {
    const result = await getAgentsForHuman(walletAddress, {
      network: "mainnet",
    });

    if (result?.agents && result.agents.length > 0) {
      const primary = result.agents[0];
      if (collections) {
        await collections.selfSessions.updateOne(
          { walletAddress: normalized },
          {
            $set: {
              walletAddress: normalized,
              status: "verified",
              nullifierHash: `self-agent-${primary.agentId}`,
              updatedAt: new Date().toISOString(),
            },
          },
          { upsert: true }
        );
      }
      return NextResponse.json({
        status: "verified",
        agentId: primary.agentId,
        nullifierHash: `self-agent-${primary.agentId}`,
      });
    }

    if (collections) {
      const existing = await collections.selfSessions.findOne({
        walletAddress: normalized,
      });
      if (existing?.expiresAt && new Date(existing.expiresAt) < new Date()) {
        return NextResponse.json({ status: "expired" });
      }
      if (existing) {
        return NextResponse.json({
          status: existing.status,
          sessionId: existing.sessionId,
          qrUrl: existing.qrUrl,
          expiresAt: existing.expiresAt,
        });
      }
    }

    return NextResponse.json({ status: "unverified" });
  } catch (err) {
    return NextResponse.json(
      {
        code: "SELF_API_ERROR",
        message:
          err instanceof Error
            ? err.message
            : "Unable to query Self Agent ID registry.",
      },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const walletAddress =
    typeof body?.walletAddress === "string" ? body.walletAddress : "";

  if (!walletAddress || !walletAddress.startsWith("0x")) {
    return NextResponse.json(
      { code: "INVALID_INPUT", message: "Valid walletAddress is required." },
      { status: 400 }
    );
  }

  const normalized = walletAddress.toLowerCase();
  const collections = await getCollections().catch(() => null);

  try {
    // 1. Check if this human already has a registered Self Agent ID on Celo Mainnet
    const existingAgents = await getAgentsForHuman(walletAddress, {
      network: "mainnet",
    }).catch(() => null);

    if (existingAgents?.agents && existingAgents.agents.length > 0) {
      const primary = existingAgents.agents[0];
      if (collections) {
        await collections.selfSessions.updateOne(
          { walletAddress: normalized },
          {
            $set: {
              walletAddress: normalized,
              status: "verified",
              nullifierHash: `self-agent-${primary.agentId}`,
              updatedAt: new Date().toISOString(),
            },
          },
          { upsert: true }
        );
      }
      return NextResponse.json({
        status: "verified",
        agentId: primary.agentId,
        nullifierHash: `self-agent-${primary.agentId}`,
      });
    }

    // 2. Initiate live Self Agent ID registration session
    const session = await requestRegistration({
      mode: "linked",
      network: "mainnet",
      humanAddress: walletAddress,
      disclosures: {
        minimumAge: 18,
        ofac: true,
      },
    });

    const sessionId = randomUUID();
    const now = new Date().toISOString();

    if (collections) {
      await collections.selfSessions.updateOne(
        { walletAddress: normalized },
        {
          $set: {
            sessionId,
            walletAddress: normalized,
            status: "pending",
            qrUrl: session.deepLink || session.scanUrl,
            expiresAt: session.expiresAt,
            updatedAt: now,
          },
          $setOnInsert: {
            createdAt: now,
          },
        },
        { upsert: true }
      );
    }

    return NextResponse.json({
      status: "pending",
      sessionId,
      qrUrl: session.deepLink || session.scanUrl,
      scanUrl: session.scanUrl,
      expiresAt: session.expiresAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        code: "SELF_REGISTRATION_ERROR",
        message:
          err instanceof Error
            ? err.message
            : "Failed to start Self Agent ID registration.",
      },
      { status: 502 }
    );
  }
}
