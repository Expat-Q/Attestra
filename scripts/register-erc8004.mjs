/**
 * Register VeriScholar's Celo Mainnet PayTo wallet on ERC-8004 (8004scan.io).
 *
 * Usage:
 *   set AGENT_WALLET_PRIVATE_KEY=0x...
 *   node scripts/register-erc8004.mjs
 */
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import {
  encodeErc8004AgentUri,
  erc8004Registry,
} from "@altananetwork/sdk";

const pk = process.env.AGENT_WALLET_PRIVATE_KEY;
if (!pk || !pk.startsWith("0x")) {
  console.error("Set AGENT_WALLET_PRIVATE_KEY=0x... before running.");
  process.exit(1);
}

const account = privateKeyToAccount(pk);
const registry = erc8004Registry(celo.id);

const abi = parseAbi([
  "function register(string agentURI) external returns (uint256 agentId)",
]);

const publicClient = createPublicClient({
  chain: celo,
  transport: http("https://forno.celo.org"),
});

const walletClient = createWalletClient({
  account,
  chain: celo,
  transport: http("https://forno.celo.org"),
});

const agentUri = encodeErc8004AgentUri({
  type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  name: "Attestra",
  description:
    "Multi-AI academic research and assignment verification agent on Celo Mainnet.",
  services: [
    {
      name: "x402-verify",
      endpoint: process.env.PUBLIC_APP_URL
        ? `${process.env.PUBLIC_APP_URL}/api/verify`
        : "https://attestra.celo.app/api/verify",
    },
  ],
  registrations: [],
  supportedTrust: ["reputation"],
});

console.log("Registering", account.address, "on ERC-8004:", registry);
const hash = await walletClient.writeContract({
  address: registry,
  abi,
  functionName: "register",
  args: [agentUri],
});

console.log("Submitted tx:", `https://celoscan.io/tx/${hash}`);
const receipt = await publicClient.waitForTransactionReceipt({ hash });
console.log("Confirmed in block:", receipt.blockNumber.toString());
console.log("View on 8004scan: https://8004scan.io");
