# Attestra

> **Multi-AI verification agent on Celo Mainnet.**
> Three independent AI models answer your question or audit your draft, every claim is cross-checked and fact-checked against live sources, and you get a calibrated report with on-chain proof. Paid per check in USD₮ over x402. No subscriptions.
> *"Don't just trust an answer. Verify how it was reached."*

[![Celo](https://img.shields.io/badge/Celo-Mainnet%2042220-FCFF52?logo=celo&logoColor=black)](https://celoscan.io)
[![x402](https://img.shields.io/badge/Payments-x402%20v2%20%C2%B7%20USD%E2%82%AE-10B981)](https://x402.org)
[![ERC-8004](https://img.shields.io/badge/Identity-ERC--8004%20Agent%20%2310139-blue)](https://8004scan.io/agents/celo/10139)
[![Self](https://img.shields.io/badge/Humans-Self%20Agent%20ID-black)](https://self.xyz)
[![Altana](https://img.shields.io/badge/Wallet-Altana%20Passkey%20Session%20Keys-purple)](https://altana.network)
[![Next.js](https://img.shields.io/badge/Framework-Next.js%2015%20(App%20Router)-black?logo=next.js)](https://nextjs.org)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel%20Fluid%20Compute-black?logo=vercel)](https://attestra-pi.vercel.app)

---

### 🔗 Official Links & Resources

* **Live Web App**: [https://attestra-pi.vercel.app](https://attestra-pi.vercel.app)
* **Demo Video**: [Watch on YouTube](https://youtu.be/N6bWD_L9SAc)
* **𝕏 Launch Thread**: [x.com/attestra_](https://x.com/attestra_/status/2126877160677810490)
* **ERC-8004 Agent #10139**: [8004scan.io/agents/celo/10139](https://8004scan.io/agents/celo/10139)
* **Agent Card**: [attestra-pi.vercel.app/agent-card.json](https://attestra-pi.vercel.app/agent-card.json)

Built for the **Celo "Agents Open for Business"** hackathon, targeting:
* **Track 3: Self Agent ID (Verified Agent Payments)**
* **Track 4: Altana Agent Wallets**

---

## 📖 Table of Contents

- [What Attestra Does & The Problem It Solves](#-what-attestra-does--the-problem-it-solves)
- [On-Chain Proof (Celo Mainnet)](#-on-chain-proof-celo-mainnet)
- [Architecture: The 4-Stage Verification Pipeline](#-architecture-the-4-stage-verification-pipeline)
- [Payments: x402 v2 on Celo](#-payments-x402-v2-on-celo)
- [Public Endpoints & Agent Access](#-public-endpoints--agent-access)
- [Self Agent ID: Pricing Tiers per Human](#-self-agent-id-pricing-tiers-per-human)
- [Altana Agent Wallets: Spend-Capped Session Keys](#-altana-agent-wallets-spend-capped-session-keys)
- [Trust Model: Who Holds What](#-trust-model-who-holds-what)
- [Reliability: No Double Charges](#-reliability-no-double-charges)
- [User Guide](#-user-guide)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Local Setup](#-local-setup)
- [Deployment on Vercel](#-deployment-on-vercel)

---

## 💡 What Attestra Does & The Problem It Solves

### The Problem

1. **AI is confidently wrong.**
   Single models invent citations, skip steps in math proofs, and miss bugs in code, all in the same calm, authoritative tone. Students, researchers and developers can't tell a correct answer from a fluent hallucination.

2. **Checking means paying for everything.**
   Cross-checking manually means juggling several \$20/month AI subscriptions, copying the same prompt between tabs, and comparing the answers by eye. It doesn't scale and it leaves no audit trail.

3. **Agents can't pay safely.**
   An AI agent that pays for its own services usually needs a hot wallet key, which can sign anything. Users have no spend limit and no easy way to cut the agent off.

### The Attestra Solution

**Attestra** sends your question or draft to **three independent models in parallel**, breaks every answer into atomic claims, and aligns them. Claims the models agree on stay. Claims they disagree on are **fact-checked against live sources** (Tavily web search, arXiv papers, and Celo Buy) before the final report is written.

Every run is **paid per check in USD₮ over x402 on Celo Mainnet**. There are two ways to pay:
* **External wallet** (MetaMask and others): sign one EIP-3009 authorization per run.
* **Altana passkey smart wallet**: grant a spend-capped session key once, and the agent pays every run itself with no wallet popups.

**Self Agent ID** ties usage to a real human, not a wallet, which unlocks subsidized pricing and a higher daily quota.

Two modes:
* **Ask & Verify**: ask an academic, STEM or research question and get a verified answer.
* **Audit a Draft**: paste an existing AI answer, student draft or code explanation and get a claim-by-claim audit.

---

## ⛓️ On-Chain Proof (Celo Mainnet)

| What | Value |
|---|---|
| **ERC-8004 Agent** | [`#10139`](https://8004scan.io/agents/celo/10139) on registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` |
| **Agent registration tx** | [`0x725d4ce6…5d09532`](https://celoscan.io/tx/0x725d4ce6069edcefc606543c31eb3de6ed0ea521bb01e716fb4b8812b5d09532) (block `83786466`) |
| **Agent / PayTo wallet** | [`0x3C80818c4ebA036D54775Bd0D8994d3dfc0b7A25`](https://celoscan.io/address/0x3C80818c4ebA036D54775Bd0D8994d3dfc0b7A25) |
| **x402 USD₮ settlement (example)** | [`0xb106793d…10b7ecaa`](https://celoscan.io/tx/0xb106793dcb1ddb4628f127b944111c5bfa7dc93a8c843576fcde5e6110b7ecaa) (\$0.01 via the Celo x402 facilitator) |
| **Altana wallet** | [`0x519ca5ddf827e07fcef1e4b715b187c6b0889505`](https://celoscan.io/address/0x519ca5ddf827e07fcef1e4b715b187c6b0889505) |
| **Altana session grant tx** | [`0xdd1af19d…44accf1`](https://celoscan.io/tx/0xdd1af19d7f50db30b3c76617ca2dbbe2dc1ed444b9a3e2959802d330c44accf1) |
| **Altana session revoke tx** | [`0x83c57dbe…e773010`](https://celoscan.io/tx/0x83c57dbec031485188e18d43da3fc30bb7214af0ca9ff262554911840e773010) |
| **ERC-8021 attribution tag** | `celo_d9812c917aae` |

Every report page (`/report/[id]`) links to its own settlement transaction on Celoscan.

---

## 🏛️ Architecture: The 4-Stage Verification Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 User
    participant App as 🌐 Attestra (Vercel)
    participant Fac as 💳 Celo x402 Facilitator
    participant LLM as 🤖 3 Independent Models
    participant Src as 🔎 Tavily · arXiv · Celo Buy
    participant DB as 🗄️ MongoDB

    User->>App: Submit question or draft
    App-->>User: 402 Payment Required (USD₮, EIP-3009)
    User->>App: Retry with X-PAYMENT (wallet or Altana session key)
    App->>Fac: /verify + /settle
    Fac-->>App: Settlement tx hash (Celo Mainnet)
    App->>DB: Save retry credit (in_use)

    Note over App,LLM: Stage 1: Independent analysis
    App->>LLM: Same prompt to 3 models in parallel
    LLM-->>App: 3 independent answers

    Note over App: Stage 2: Claim extraction & alignment
    App->>App: Agreed / Missing in Some / Contradictory

    Note over App,Src: Stage 3: External grounding
    App->>Src: Fact-check disputed claims & citations
    Src-->>App: Evidence (Celo Buy paid by the agent via x402)

    Note over App: Stage 4: Calibrated synthesis
    App->>DB: Save report, mark credit redeemed
    App-->>User: Live SSE progress → /report/[id] with on-chain proof
```

| Stage | What happens | Output |
|---|---|---|
| **1. Independent Analysis** | The same prompt goes to three models in parallel. None of them sees the others' answers. | 3 independent responses |
| **2. Step Extraction & Alignment** | An arbiter model splits each answer into atomic claims and aligns them across models. Runs in parallel with Stage 3 pre-fetching. | `Agreed`, `Missing in Some`, `Contradictory` |
| **3. External Research** | Disputed claims and citations are checked against **Tavily** web search, **arXiv**, and **Celo Buy** (`usebuy.ai`, paid by the agent wallet over x402 at \$0.005/query). | Grounded evidence per claim |
| **4. Calibrated Synthesis** | The final verified answer, comparison matrix, audit notes and citation checks, with calibrated confidence. | Shareable report with on-chain proof |

Progress streams to the browser over **Server-Sent Events**, so users watch each stage complete live.

### Model Presets

| Preset | Models | Self-verified | Unverified |
|---|---|---|---|
| **Free Test** | Nemotron 3 Nano Reasoning, Nemotron 3.5 Lightning, ERNIE 5.5 Flash (OpenRouter `:free`) | \$0.01 | \$0.01 |
| **Balanced Fast** | GPT-OSS 120B, Qwen 3.8 27B, GPT-OSS 20B (Groq) | From \$0.02 (subsidized) | \$0.10 |
| **Frontier Deep Audit** | Claude Sonnet 4.5, Gemini 2.5 Flash, DeepSeek Chat | From \$0.06 (subsidized) | \$0.15 |
| **Custom** | Any 3 OpenRouter models | Dynamically priced | Dynamically priced |

Pricing is computed server-side in [`lib/ai/catalog.ts`](lib/ai/catalog.ts). Self-verified humans get a limited number of subsidized runs per day, after which the standard verified rate applies. All prices guarantee at least 2× API cost coverage.

---

## 💳 Payments: x402 v2 on Celo

Attestra uses the **x402 v2** HTTP payment flow with the official Celo facilitator (`api.x402.celo.org`):

1. `POST /api/verify` without payment returns **`402 Payment Required`** with the exact requirement:
   ```json
   {
     "scheme": "exact",
     "network": "eip155:42220",
     "amount": "10000",
     "payTo": "0x3C80818c4ebA036D54775Bd0D8994d3dfc0b7A25",
     "maxTimeoutSeconds": 300,
     "asset": "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e",
     "extra": { "name": "Tether USD", "version": "1", "assetTransferMethod": "eip3009" }
   }
   ```
2. The client signs an **EIP-3009 `TransferWithAuthorization`** for USD₮, either with an external wallet or autonomously with the Altana session key (ERC-1271).
3. The client retries with the `X-PAYMENT` header. The server calls the facilitator's `/verify` and `/settle` and gets the settlement tx hash.
4. The pipeline runs and the tx hash is attached to the report.

The same requirement object is used for the 402 challenge and for settlement, so the signed `accepted` payload always matches what the facilitator checks.

Attestra is also an **x402 buyer**: in Stage 3 the agent wallet pays **Celo Buy** (`gateway.usebuy.ai`) per query for extra grounding data.

---

## 🤖 Public Endpoints & Agent Access

All public discovery, pricing, and verification endpoints on `https://attestra-pi.vercel.app` are unauthenticated HTTP/JSON endpoints open to external agents (no cookies, browser session, or API key required from the caller):

| Endpoint | Method | Purpose | Auth / Payment |
|---|---|---|---|
| `/agent-card.json` | `GET` | ERC-8004 agent registration metadata & pricing | Public (`200 OK`) |
| `/api/models` | `GET` | Available model presets and per-model pricing | Public (`200 OK`) |
| `/api/quota?address=0x...` | `GET` | Check Self verification status & daily quota | Public (`200 OK`) |
| `/api/verify` | `POST` | Run 4-stage multi-AI verification (SSE stream) | x402 v2 (`402` -> `X-PAYMENT`) |

### Quick Agent Probe

```bash
# 1. Discover ERC-8004 agent card & supported x402 service
curl -s https://attestra-pi.vercel.app/agent-card.json

# 2. Request a verification without payment to receive the x402 v2 challenge (HTTP 402)
curl -i -X POST https://attestra-pi.vercel.app/api/verify \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "ask",
    "presetId": "fast",
    "walletAddress": "0x3C80818c4ebA036D54775Bd0D8994d3dfc0b7A25",
    "queryText": "Derive the characteristic impedance of a lossless transmission line."
  }'

# 3. Sign the returned EIP-3009 paymentRequirements and retry with X-PAYMENT (base64 JSON)
curl -N -X POST https://attestra-pi.vercel.app/api/verify \
  -H "Content-Type: application/json" \
  -H "X-PAYMENT: <base64-x402-v2-payload>" \
  -d '{ ... }'
```

> [!NOTE]
> If an automated cloud runner encounters an `HTTP 403` from Vercel's edge firewall, ensure **Vercel Attack Challenge Mode / Bot Protection** is disabled or bypassed for `/agent-card.json` and `/api/*`. Standard HTTP clients (`curl`, `python-requests`, `fetch`) receive `200 OK` / `402 Payment Required` directly.

---

## 🪪 Self Agent ID: Pricing Tiers per Human

Self Agent ID changes how the product behaves, not just how it looks:

* **Registration**: users scan a QR code in the Self app (`requestRegistration`). Attestra polls mainnet status with `getAgentsForHuman(address, { network: "mainnet" })`.
* **Per-human quota**: daily usage is keyed by the Self **nullifier hash**, not the wallet address. Creating more wallets doesn't give a verified human more cheap runs.
* **Tiered pricing**: verified humans get subsidized rates and **10 verifications/day**. Unverified wallets pay the standard rate and get **5/day**.
* **Server-side enforcement**: `/api/verify` checks the Self session and quota and computes the price *before* issuing the x402 challenge, so the client can't pick its own tier.

Relevant code: [`app/api/auth/self/route.ts`](app/api/auth/self/route.ts), [`app/api/quota/route.ts`](app/api/quota/route.ts), [`app/api/verify/route.ts`](app/api/verify/route.ts), [`lib/ai/catalog.ts`](lib/ai/catalog.ts).

---

## 🔐 Altana Agent Wallets: Spend-Capped Session Keys

Users can sign in with a **non-custodial Altana passkey smart wallet** (Face ID, Touch ID or device PIN, no seed phrase) and give Attestra a limited session key:

| Limit | Value |
|---|---|
| **Spend cap** | \$2.00 USD₮ per week by default (adjustable \$0.50–\$50), enforced on-chain |
| **Contract allowlist** | Celo USD₮ token contract only (`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`), approved for x402 EIP-3009 payments |
| **Expiry** | 7 days after grant |
| **Revocation** | 1 on-chain transaction signed by the wallet's passkey |

Once granted, every paid verification is signed by the session key (`signX402Payment`), so runs happen **with no wallet popups**. From the same modal, users can **deposit**, **withdraw** CELO or USD₮ to any address, **refresh balances**, and **revoke** the key.

The passkey credential is saved in the browser and in MongoDB, so a counterfactual wallet can sign back in after signing out, even before it's activated on-chain.

Relevant code: [`lib/celo/altanaClient.ts`](lib/celo/altanaClient.ts), [`components/wallet/AltanaSessionModal.tsx`](components/wallet/AltanaSessionModal.tsx), [`app/api/auth/altana/route.ts`](app/api/auth/altana/route.ts).

> [!NOTE]
> The first `grantSession` on Celo Mainnet registers the wallet's KeyStore and needs about **20.2 CELO** in native CELO. Later grants don't.

---

## 🛡️ Trust Model: Who Holds What

| Party | Holds | Can | Cannot |
|---|---|---|---|
| **User (passkey)** | Altana admin passkey | Grant, revoke, deposit, withdraw | n/a |
| **Session key (browser)** | Scoped signing key | Sign USD₮ x402 payments up to the weekly cap, before expiry | Call other contracts, exceed the cap, outlive revocation |
| **Attestra server** | x402 facilitator API key, agent wallet (Celo Buy only) | Settle payments the user signed, buy grounding data | Move user funds or sign for the user |
| **Celo x402 facilitator** | Signed authorization | Submit the exact amount to the exact `payTo` | Change the amount or recipient |
| **Self** | ZK passport proof | Attest that one human controls the wallet | Reveal the user's identity to Attestra |

---

## 🔁 Reliability: No Double Charges

Long AI runs on serverless platforms can time out. Attestra makes sure users never pay twice for one verification:

* **Retry credits**: the settlement is saved in MongoDB as a credit (`in_use`) *before* the pipeline starts. If the run fails or the connection drops, the next retry reuses the credit instead of charging again. Stale `in_use` credits unlock after 3 minutes, and the credit is marked `redeemed` only when the report is saved.
* **Stage checkpoints**: completed stages are saved, so a retry resumes from the last finished stage.
* **Fluid Compute**: `/api/verify` runs with `maxDuration = 180`.
* **Model fallbacks**: free models fall back on `429`/`502` errors, and Stage 4 retries with a fallback arbiter if a model returns malformed JSON.

---

## ⚡ User Guide

1. Open [attestra-pi.vercel.app](https://attestra-pi.vercel.app) and click **Launch Workspace**.
2. **Connect a wallet**: an external wallet (MetaMask, WalletConnect) or **Create / Sign in with Altana Passkey**.
3. *(Optional)* **Verify with Self**: click **Self ID** and scan the QR code with the Self app for subsidized pricing and 10 runs/day.
4. *(Altana only)* **Authorize a session key**: open **Session Key**, pick a weekly cap, and confirm with your passkey. Top up USD₮ in the **Deposit** tab if needed.
5. **Pick a preset** (Free Test, Balanced Fast, Frontier, or Custom 3).
6. Choose **Ask & Verify** or **Audit a Draft**, type or paste your text (or click a sample: *STEM Proof*, *Citation Audit*, *Code Logic*), and click **Submit for Verification**.
7. Approve the x402 payment (external wallet) or let the session key pay automatically (Altana).
8. Watch the four stages run live, then read the report: verified answer, comparison matrix, audit notes, citation checks, and on-chain proof. Use **Copy Link** or **Share** to send it to someone.

---

## 🧰 Tech Stack

* **Framework**: Next.js 15 (App Router), React, TypeScript, Tailwind CSS
* **Chain**: Celo Mainnet (`42220`), wagmi + viem
* **Payments**: x402 v2 via `api.x402.celo.org`, EIP-3009 USD₮
* **Identity**: ERC-8004 agent registry, `@selfxyz/agent-sdk`
* **Wallets**: `@altananetwork/sdk` passkey smart wallets and session keys
* **AI**: OpenRouter and Groq (3-model ensembles), Tavily, arXiv, Celo Buy (`usebuy.ai`)
* **Storage**: MongoDB Atlas (reports, quotas, Self sessions, payment credits, checkpoints, Altana credentials)
* **Rendering**: `react-markdown` + KaTeX for math in reports
* **Hosting**: Vercel (Fluid Compute)

---

## 🛠️ Local Setup

```bash
git clone https://github.com/Expat-Q/Attestra.git
cd Attestra
npm install
cp .env.example .env.local   # fill in your credentials (see .env.example for all required keys)
npm run dev                  # http://localhost:3000
```

All required environment variables are listed in [`.env.example`](.env.example). No real credentials are stored in the repo.

```bash
npm test                     # run automated payment & agent flow tests (no secrets needed)
npm run typecheck
npm run build
```

---

## 🚀 Deployment on Vercel

1. Import the repo into Vercel (framework preset: Next.js).
2. Add the environment variables from `.env.example` in **Project → Settings → Environment Variables**.
3. Enable **Fluid Compute** so `/api/verify` can run up to 180 seconds.
4. Deploy. Every push to `main` redeploys automatically.

---

Built for the **Celo "Agents Open for Business"** hackathon.
