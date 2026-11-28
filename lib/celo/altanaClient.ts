import {
  CELO,
  createClient,
  deserializeSession,
  serializeSession,
  signerFromPasskey,
  signerFromPrivateKey,
  signX402Payment,
  type PasskeyCredential,
  type PasskeySigner,
  type SerializedSession,
  type Session,
  type Wallet,
  type X402Requirement,
} from "@altananetwork/sdk";
import { encodeFunctionData, parseEther } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { CELO_USDT_ADDRESS, ERC20_BALANCE_ABI } from "@/lib/celo/wagmi";

const STORAGE_KEY_WALLET = "verischolar-altana-wallet";
const STORAGE_KEY_CREDENTIAL = "verischolar-altana-credential";
const STORAGE_KEY_VAULT = "verischolar-altana-vault";
const STORAGE_KEY_SESSION = "verischolar-altana-session";
const STORAGE_KEY_SESSION_PK = "verischolar-altana-session-pk";
const STORAGE_KEY_SESSION_CAP = "verischolar-altana-session-cap";

export function getAltanaClient() {
  return createClient({
    chains: [CELO],
    agentIdentity: {
      name: "Attestra Research Agent",
      description:
        "Autonomous multi-AI verification agent paying x402 USD₮ micropayments on Celo Mainnet.",
    },
  });
}

export interface StoredAltanaState {
  walletAddress?: `0x${string}`;
  serializedSession?: SerializedSession;
  sessionPrivateKey?: `0x${string}`;
  spendLimitUsdt?: number;
}

export function loadStoredAltanaState(): StoredAltanaState {
  if (typeof window === "undefined") return {};
  try {
    const walletAddress = localStorage.getItem(STORAGE_KEY_WALLET) as
      | `0x${string}`
      | null;
    const rawSession = localStorage.getItem(STORAGE_KEY_SESSION);
    const sessionPrivateKey = localStorage.getItem(STORAGE_KEY_SESSION_PK) as
      | `0x${string}`
      | null;
    const rawCap = localStorage.getItem(STORAGE_KEY_SESSION_CAP);
    return {
      walletAddress: walletAddress || undefined,
      serializedSession: rawSession ? JSON.parse(rawSession) : undefined,
      sessionPrivateKey: sessionPrivateKey || undefined,
      spendLimitUsdt: rawCap ? Number(rawCap) : undefined,
    };
  } catch {
    return {};
  }
}

export function saveStoredAltanaWallet(
  walletAddress: `0x${string}`,
  credential?: PasskeyCredential
) {
  try {
    localStorage.setItem(STORAGE_KEY_WALLET, walletAddress);
    if (credential) {
      localStorage.setItem(STORAGE_KEY_CREDENTIAL, JSON.stringify(credential));
      // Persist in device vault (survives Sign Out so counterfactual wallets can sign back in)
      const rawVault = localStorage.getItem(STORAGE_KEY_VAULT);
      const vault = rawVault
        ? (JSON.parse(rawVault) as Record<string, PasskeyCredential>)
        : {};
      vault[walletAddress.toLowerCase()] = credential;
      localStorage.setItem(STORAGE_KEY_VAULT, JSON.stringify(vault));
      fetch("/api/auth/altana", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_wallet",
          walletAddress,
          credential,
        }),
      }).catch(() => null);
    }
  } catch {
    // ignore storage errors
  }
}

function loadCredentialFromVault(
  walletAddress: string
): PasskeyCredential | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const rawVault = localStorage.getItem(STORAGE_KEY_VAULT);
    if (!rawVault) return undefined;
    const vault = JSON.parse(rawVault) as Record<string, PasskeyCredential>;
    return vault[walletAddress.toLowerCase()];
  } catch {
    return undefined;
  }
}

export function loadStoredAltanaCredential(): PasskeyCredential | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CREDENTIAL);
    return raw ? (JSON.parse(raw) as PasskeyCredential) : undefined;
  } catch {
    return undefined;
  }
}

export function saveStoredAltanaSession(
  session: Session,
  sessionPrivateKey: `0x${string}`,
  spendLimitUsdt: number
) {
  try {
    const serialized = serializeSession(session);
    localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(serialized));
    localStorage.setItem(STORAGE_KEY_SESSION_PK, sessionPrivateKey);
    localStorage.setItem(STORAGE_KEY_SESSION_CAP, String(spendLimitUsdt));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredAltanaSession() {
  try {
    localStorage.removeItem(STORAGE_KEY_SESSION);
    localStorage.removeItem(STORAGE_KEY_SESSION_PK);
    localStorage.removeItem(STORAGE_KEY_SESSION_CAP);
  } catch {
    // ignore storage errors
  }
}

export async function createOrRecoverPasskeyWallet(): Promise<{
  wallet: Wallet;
  signer: PasskeySigner;
}> {
  const client = getAltanaClient();
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const wallet = await client.createPasskeyWallet({
    name: `Attestra (${stamp})`,
  });
  saveStoredAltanaWallet(wallet.address, wallet.signer.credential);
  return { wallet, signer: wallet.signer };
}

export async function recoverExistingPasskeyWallet(): Promise<{
  wallet: Wallet;
  signer: PasskeySigner;
}> {
  const client = getAltanaClient();
  try {
    const wallet = await client.recoverFromPasskey({});
    saveStoredAltanaWallet(wallet.address, wallet.signer.credential);
    return { wallet, signer: wallet.signer };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    // If passkey resolved to an unactivated counterfactual address, restore its saved credential
    const match = msg.match(/0x[a-fA-F0-9]{40}/);
    if (msg.includes("no keys registered in KeyStore yet") && match) {
      const resolvedAddress = match[0] as `0x${string}`;
      let credential = loadCredentialFromVault(resolvedAddress);
      if (!credential) {
        const res = await fetch(
          `/api/auth/altana?walletAddress=${encodeURIComponent(resolvedAddress)}`
        ).catch(() => null);
        const data = res && res.ok ? await res.json().catch(() => null) : null;
        if (data?.found && data?.credential) {
          credential = data.credential as PasskeyCredential;
        }
      }
      if (credential) {
        const signer = signerFromPasskey(credential);
        saveStoredAltanaWallet(resolvedAddress, credential);
        return {
          wallet: { address: resolvedAddress, signer } as Wallet,
          signer,
        };
      }
    }
    throw err;
  }
}

export async function getStoredOrCreatePasskeyWallet(): Promise<{
  wallet: Wallet;
  signer: PasskeySigner;
}> {
  const stored = loadStoredAltanaState();
  const credential = loadStoredAltanaCredential();
  if (stored.walletAddress && credential) {
    const signer = signerFromPasskey(credential);
    return {
      wallet: { address: stored.walletAddress, signer } as Wallet,
      signer,
    };
  }
  return createOrRecoverPasskeyWallet();
}

export async function grantVeriScholarSessionKey(params: {
  wallet: Wallet;
  adminSigner: PasskeySigner;
  spendLimitUsdt: number;
  payToAddress?: `0x${string}`;
}): Promise<{
  session: Session;
  txHash?: string;
  expiresAtIso: string;
  spendLimitUsdt: number;
}> {
  const client = getAltanaClient();
  const privateKey = generatePrivateKey();
  const sessionSigner = signerFromPrivateKey(privateKey);

  const clampedCap = Math.min(50, Math.max(0.5, params.spendLimitUsdt || 2));
  const limitAtomic = BigInt(Math.round(clampedCap * 1_000_000));

  const expiryUnix = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
  const allowedTargets: Array<{ to: `0x${string}` }> = [
    { to: CELO_USDT_ADDRESS },
  ];
  if (params.payToAddress) {
    allowedTargets.push({ to: params.payToAddress });
  }

  const granted = await client.grantSession({
    wallet: params.wallet,
    signer: params.adminSigner,
    sessionSigner,
    x402Tokens: [CELO_USDT_ADDRESS],
    permissions: {
      calls: allowedTargets,
      spend: [
        {
          limit: limitAtomic,
          period: "week",
          token: CELO_USDT_ADDRESS,
        },
      ],
    },
    expiry: expiryUnix,
  });

  saveStoredAltanaSession(granted, privateKey, clampedCap);

  return {
    session: granted,
    txHash: granted.transactionHash,
    expiresAtIso: new Date(expiryUnix * 1000).toISOString(),
    spendLimitUsdt: clampedCap,
  };
}

export async function revokeVeriScholarSessionKey(params: {
  wallet: Wallet;
  adminSigner: PasskeySigner;
}): Promise<{ txHash?: string }> {
  const stored = loadStoredAltanaState();
  if (!stored.serializedSession || !stored.sessionPrivateKey) {
    throw new Error("No stored Altana session found to revoke.");
  }

  const client = getAltanaClient();
  const sessionSigner = signerFromPrivateKey(stored.sessionPrivateKey);
  const session = deserializeSession(stored.serializedSession, sessionSigner);

  const result = await client.revokeSession({
    wallet: params.wallet,
    signer: params.adminSigner,
    session,
  });

  clearStoredAltanaSession();
  return { txHash: result.transactionHash };
}

export async function withdrawFromAltanaWallet(params: {
  wallet: Wallet;
  adminSigner: PasskeySigner;
  to: `0x${string}`;
  asset: "USDT" | "CELO";
  amount: number;
}): Promise<{ txHash?: string }> {
  const client = getAltanaClient();
  const calls =
    params.asset === "USDT"
      ? [
          {
            to: CELO_USDT_ADDRESS,
            data: encodeFunctionData({
              abi: ERC20_BALANCE_ABI,
              functionName: "transfer",
              args: [params.to, BigInt(Math.round(params.amount * 1_000_000))],
            }),
          },
        ]
      : [
          {
            to: params.to,
            value: parseEther(String(params.amount)),
          },
        ];

  const result = await client.execute({
    wallet: params.wallet,
    signer: params.adminSigner,
    calls,
  });
  return { txHash: result.transactionHash };
}

export async function signX402WithActiveAltanaSession(
  requirement: X402Requirement
): Promise<string> {
  const stored = loadStoredAltanaState();
  if (!stored.serializedSession || !stored.sessionPrivateKey) {
    throw new Error("No active Altana session key found in browser storage.");
  }

  const sessionSigner = signerFromPrivateKey(stored.sessionPrivateKey);
  const session = deserializeSession(stored.serializedSession, sessionSigner);

  const signed = await signX402Payment(session, requirement);
  return signed.header;
}
