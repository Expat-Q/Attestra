import { toHex, type Address, type PublicClient } from "viem";
import { CELO_MAINNET_CHAIN_ID, CELO_USDT_ADDRESS } from "@/lib/celo/wagmi";

const EIP712_DOMAIN_ABI = [
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "version",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;

export interface X402PaymentRequirements {
  scheme: string;
  network: string;
  amount?: string;
  maxAmountRequired?: string;
  payTo: Address;
  asset: Address;
  maxTimeoutSeconds?: number;
  extra?: {
    name?: string;
    version?: string;
    assetTransferMethod?: string;
  };
  resource?: string;
}

export async function buildX402PaymentHeader(params: {
  publicClient: PublicClient;
  signerAddress: Address;
  requirements: X402PaymentRequirements;
  signTypedDataAsync: (args: {
    domain: {
      name: string;
      version: string;
      chainId: number;
      verifyingContract: Address;
    };
    types: {
      TransferWithAuthorization: readonly [
        { name: "from"; type: "address" },
        { name: "to"; type: "address" },
        { name: "value"; type: "uint256" },
        { name: "validAfter"; type: "uint256" },
        { name: "validBefore"; type: "uint256" },
        { name: "nonce"; type: "bytes32" }
      ];
    };
    primaryType: "TransferWithAuthorization";
    message: {
      from: Address;
      to: Address;
      value: bigint;
      validAfter: bigint;
      validBefore: bigint;
      nonce: `0x${string}`;
    };
  }) => Promise<`0x${string}`>;
}): Promise<string> {
  const { publicClient, signerAddress, requirements, signTypedDataAsync } =
    params;

  const tokenAddress = requirements.asset || CELO_USDT_ADDRESS;

  let tokenName = "Tether USD";
  let tokenVersion = "1";

  try {
    tokenName = await publicClient.readContract({
      address: tokenAddress,
      abi: EIP712_DOMAIN_ABI,
      functionName: "name",
    });
  } catch {
    // fallback to standard name
  }

  try {
    tokenVersion = await publicClient.readContract({
      address: tokenAddress,
      abi: EIP712_DOMAIN_ABI,
      functionName: "version",
    });
  } catch {
    // many ERC20Permit/EIP3009 tokens default version to "1"
  }

  const now = Math.floor(Date.now() / 1000);
  const validAfter = BigInt(now - 60);
  const validBefore = BigInt(now + 600);
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const nonce = toHex(randomBytes);
  const amountRaw = requirements.amount ?? requirements.maxAmountRequired;
  if (!amountRaw) {
    throw new Error("x402 payment requirement is missing amount.");
  }
  const value = BigInt(amountRaw);

  const signature = await signTypedDataAsync({
    domain: {
      name: tokenName,
      version: tokenVersion,
      chainId: CELO_MAINNET_CHAIN_ID,
      verifyingContract: tokenAddress,
    },
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization",
    message: {
      from: signerAddress,
      to: requirements.payTo,
      value,
      validAfter,
      validBefore,
      nonce,
    },
  });

  const accepted = {
    scheme: requirements.scheme || "exact",
    network: requirements.network || "eip155:42220",
    amount: value.toString(),
    payTo: requirements.payTo,
    maxTimeoutSeconds: 300,
    asset: tokenAddress,
    extra: {
      name: tokenName,
      version: tokenVersion,
      assetTransferMethod: "eip3009",
    },
  };

  const payload = {
    x402Version: 2,
    accepted,
    payload: {
      signature,
      authorization: {
        from: signerAddress,
        to: requirements.payTo,
        value: value.toString(),
        validAfter: validAfter.toString(),
        validBefore: validBefore.toString(),
        nonce,
      },
    },
  };

  return btoa(JSON.stringify(payload));
}
