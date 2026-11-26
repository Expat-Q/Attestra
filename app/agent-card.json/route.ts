import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: "Attestra",
    description:
      "Multi-AI academic research and assignment verification agent on Celo Mainnet. Independently runs Claude, Gemini, and DeepSeek, aligns reasoning steps, checks citations via Tavily/arXiv/Celo Buy, and gates subsidized pricing via Self Agent ID and x402.",
    active: true,
    x402Support: true,
    chainId: 42220,
    attributionTag: process.env.CELO_ATTRIBUTION_TAG || null,
    payToAddress: process.env.X402_PAY_TO_ADDRESS || null,
    services: [
      {
        name: "x402-verify",
        endpoint: "/api/verify",
        pricing: {
          asset: "USD₮",
          tokenAddress: "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e",
          verifiedHumanSubsidized: "0.02",
          verifiedHumanStandard: "0.05",
          unverified: "0.10",
        },
      },
    ],
  });
}
