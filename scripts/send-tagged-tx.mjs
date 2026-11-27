/**
 * Send a 0 CELO self-transaction from the Attestra agent wallet with
 * the ERC-8021 Celo attribution tag appended so the hackathon portal
 * verifies the tag on-chain.
 *
 * Usage (PowerShell):
 *   $env:AGENT_WALLET_PRIVATE_KEY="0x..."
 *   node scripts/send-tagged-tx.mjs
 */
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { toDataSuffix } from "@celo/attribution-tags";

const pk = process.env.AGENT_WALLET_PRIVATE_KEY;
if (!pk || !pk.startsWith("0x")) {
  console.error("Set AGENT_WALLET_PRIVATE_KEY=0x... before running.");
  process.exit(1);
}

const tag = process.env.CELO_ATTRIBUTION_TAG || "celo_d9812c917aae";
const account = privateKeyToAccount(pk);

const publicClient = createPublicClient({
  chain: celo,
  transport: http("https://forno.celo.org"),
});

const walletClient = createWalletClient({
  account,
  chain: celo,
  transport: http("https://forno.celo.org"),
});

const data = toDataSuffix(tag);

console.log("Sending tagged tx from", account.address, "with tag:", tag);
const hash = await walletClient.sendTransaction({
  to: account.address,
  value: 0n,
  data,
});

console.log("Submitted tx:", hash);
console.log("Celoscan:", `https://celoscan.io/tx/${hash}`);
await publicClient.waitForTransactionReceipt({ hash });
console.log("Confirmed! Paste this hash into the Celo portal:", hash);
