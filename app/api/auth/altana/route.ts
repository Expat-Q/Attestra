import { NextRequest, NextResponse } from "next/server";
import { getCollections } from "@/lib/db/mongodb";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const walletAddress =
    typeof body?.walletAddress === "string" ? body.walletAddress : "";
  const action = body?.action;

  if (!walletAddress || !action) {
    return NextResponse.json(
      {
        code: "INVALID_INPUT",
        message: "walletAddress and action ('authorize' | 'revoke') are required.",
      },
      { status: 400 }
    );
  }

  const collections = await getCollections();
  if (collections) {
    const db = collections.reports.dbName;
    void db;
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
