import { NextRequest, NextResponse } from "next/server";
import { getCollections } from "@/lib/db/mongodb";

export async function GET(req: NextRequest) {
  const walletAddress = req.nextUrl.searchParams.get("walletAddress");
  if (!walletAddress || !walletAddress.startsWith("0x")) {
    return NextResponse.json(
      { code: "INVALID_INPUT", message: "Valid walletAddress is required." },
      { status: 400 }
    );
  }

  const collections = await getCollections().catch(() => null);
  if (!collections) {
    return NextResponse.json({ found: false });
  }

  const doc = await collections.altanaWallets.findOne({
    walletAddress: walletAddress.toLowerCase(),
  });

  if (!doc) {
    return NextResponse.json({ found: false });
  }

  return NextResponse.json({
    found: true,
    walletAddress: doc.walletAddress,
    credential: doc.credential,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const walletAddress =
    typeof body?.walletAddress === "string" ? body.walletAddress : "";
  const action = body?.action;

  if (!walletAddress || !action) {
    return NextResponse.json(
      {
        code: "INVALID_INPUT",
        message: "walletAddress and action ('save_wallet' | 'authorize' | 'revoke') are required.",
      },
      { status: 400 }
    );
  }

  const collections = await getCollections().catch(() => null);
  if (collections && action === "save_wallet" && body?.credential) {
    const now = new Date().toISOString();
    await collections.altanaWallets.updateOne(
      { walletAddress: walletAddress.toLowerCase() },
      {
        $set: {
          walletAddress: walletAddress.toLowerCase(),
          credential: body.credential,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );
  }

  // Session key creation and 1-tx revocation are executed directly onchain
  // from the user's non-custodial Altana passkey wallet via @altananetwork/sdk.
  return NextResponse.json({
    ok: true,
    action,
    walletAddress,
    txHash: body?.txHash || null,
    sessionPublicKey: body?.sessionPublicKey || null,
    recordedAt: new Date().toISOString(),
  });
}
