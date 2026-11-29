import { Db, MongoClient } from "mongodb";
import type { VerificationReport } from "@/lib/contracts/api";

export interface DailyQuotaDoc {
  _id?: string;
  key: string; // `${identityKey}:${YYYY-MM-DD}`
  identityKey: string;
  usageDate: string;
  subsidizedCount: number;
  totalCount: number;
  updatedAt: string;
}

export interface SelfSessionDoc {
  _id?: string;
  sessionId: string;
  walletAddress: string;
  status: "pending" | "verified" | "expired" | "error";
  nullifierHash?: string;
  qrUrl?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentCreditDoc {
  _id?: string;
  walletAddress: string;
  txHash: string;
  amountUsdt: number;
  status: "available" | "in_use" | "redeemed";
  createdAt: string;
  updatedAt: string;
  redeemedAt?: string;
  reportId?: string;
}

export interface VerificationCheckpointDoc {
  _id?: string;
  key: string; // `${walletAddress}:${queryHash}`
  walletAddress: string;
  stage: 1 | 2 | 3;
  modelResults?: Record<string, unknown>;
  hydratedSteps?: unknown[];
  claimsToVerify?: string[];
  citationAudits?: unknown[];
  sourcesChecked?: string[];
  groundingCounts?: { tavily: number; arxiv: number; celoBuy: number };
  expiresAt: string;
  updatedAt: string;
}

export interface AltanaWalletDoc {
  _id?: string;
  walletAddress: string;
  credential: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri, {
      family: 4,
      serverSelectionTimeoutMS: 10_000,
      connectTimeoutMS: 10_000,
    });
    global._mongoClientPromise = client.connect().catch((err) => {
      global._mongoClientPromise = undefined;
      throw err;
    });
  }

  try {
    const client = await global._mongoClientPromise;
    return client.db(process.env.MONGODB_DB_NAME || "verischolar");
  } catch (err) {
    global._mongoClientPromise = undefined;
    throw err;
  }
}

export async function getCollections() {
  const db = await getMongoDb();
  if (!db) return null;
  return {
    reports: db.collection<VerificationReport>("verification_reports"),
    quotas: db.collection<DailyQuotaDoc>("daily_quota_usage"),
    selfSessions: db.collection<SelfSessionDoc>("self_sessions"),
    paymentCredits: db.collection<PaymentCreditDoc>("payment_credits"),
    checkpoints: db.collection<VerificationCheckpointDoc>(
      "verification_checkpoints"
    ),
    altanaWallets: db.collection<AltanaWalletDoc>("altana_wallets"),
  };
}
