# Attestra — Multi-AI Academic & Research Verification on Celo

**Don't just trust an answer. Verify how it was reached.**

Attestra is a multi-AI research and assignment verification platform built for the **Celo "Agents Open for Business"** hackathon (Celo Mainnet, Chain ID `42220`).

## Tracks Targeted
- **Primary:** Track 3 — *Self Agent ID: Verified Agent Payments*
- **Secondary:** Track 4 — *Altana Agent Wallets*

## Core Capabilities
- **Dual Verification Modes:** *Ask & Verify* (academic/STEM/research questions) and *Audit a Draft* (existing AI answers or student drafts).
- **4-Stage Deterministic Pipeline (SSE):**
  1. Independent parallel generation across Claude, Gemini, and DeepSeek.
  2. Atomic step extraction and cross-model alignment (`Agreed`, `Missing in Some`, `Contradictory`).
  3. External fact and citation verification via Tavily Search, arXiv, and `@celo/buy`.
  4. Calibrated synthesis with decomposed agreement and grounding metrics.
- **Self Agent ID Tiered Access:** Subsidized `$0.02 USD₮` rate (first 3 daily audits) and `$0.05 USD₮` standard human rate for verified humans; `$0.10 USD₮` (max 2/day) for unverified wallets.
- **Altana Session Keys:** Non-custodial, spend-capped (`$2.00 USD₮`), contract-allowlisted, 7-day keys with 1-transaction onchain revocation.
- **Shareable Reports (`/report/[id]`):** Publicly accessible verification reports with full step matrices, citation audits, and Celo Mainnet transaction proofs.

## Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

See `API_CONTRACTS.md` for backend integration contracts and `MVP_BLUEPRINT.md` for the full hackathon architecture.
