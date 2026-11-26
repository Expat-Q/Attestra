# Attestra — Celo "Agents Open for Business" Submission Details

## Live Deployment & On-Chain Identity
- **Live App:** https://attestra-pi.vercel.app/
- **GitHub Repository:** https://github.com/Expat-Q/Attestra
- **Agent Card (ERC-8004):** https://attestra-pi.vercel.app/agent-card.json
- **ERC-8004 Registry (Celo Mainnet):** `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`
- **Registered Agent / PayTo Wallet:** `0x3C80818c4ebA036D54775Bd0D8994d3dfc0b7A25`
- **Registration Tx:** https://celoscan.io/tx/0x725d4ce6069edcefc606543c31eb3de6ed0ea521bb01e716fb4b8812b5d09532
- **Confirmed Block:** `83786466`
- **8004scan Agent Page:** https://8004scan.io/agents/celo/10139

---

## Track 3: Self Agent ID — Verified Agent Payments
- **How identity changes product behavior:**
  - `app/api/quota/route.ts` (lines 48–107): Queries `@selfxyz/agent-sdk` `getAgentsForHuman(address, { network: "mainnet" })` and `selfSessions`, unlocking subsidized pricing (`$0.02` vs `$0.10` on Fast; `$0.06` vs `$0.15` on Frontier) and 5× daily quota (`10/day` vs `2/day`, shared per human `nullifierHash`).
  - `app/api/verify/route.ts`: Enforces per-human daily quota by `nullifierHash` and gates x402 pricing tiers before executing the pipeline.
  - `app/api/auth/self/route.ts`: Live Self Agent ID QR registration (`requestRegistration`) and mainnet status polling (`getAgentsForHuman`).
- **Remaining before submission:**
  - [ ] Register & confirm at least one Self Agent ID on Celo Mainnet (get `agentId` and verify `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>`).
  - [ ] Record at least one live x402 `USD₮` payment hash on Celo Mainnet.
  - [ ] Record demo video showing verified vs. unverified rejection/tiering + post on X tagging `@selfxyz` and `@Celo`.

---

## Track 4: Altana Agent Wallets
- **Implemented:**
  - `lib/celo/altanaClient.ts`: Non-custodial Altana passkey wallet creation/recovery (`createPasskeyWallet`, `recoverFromPasskey`, `signerFromPasskey`), spend-capped weekly `grantSession`, 1-tx `revokeSession`, and autonomous `signX402Payment`.
  - `components/wallet/AltanaSessionModal.tsx`: Spend-cap controls, deposit UI, and 1-tx revocation UI.
- **Remaining before submission:**
  - [ ] Fund an Altana passkey wallet (`~20.2 CELO` + `USD₮`), authorize a session key on-chain, and record the **grant tx hash** and **revoke tx hash** in the demo.
  - [ ] Include the Altana KeyStore wallet address in the submission (for Altana XP) and optionally post a reproducible SDK review in Altana's Telegram **SDK - Bug Report** channel (`5,000 XP` — note: the `~20.2 CELO` KeyStore registration UX on Celo Mainnet is a great concrete finding!).
