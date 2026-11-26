"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { AltanaSessionKeyState } from "@/lib/contracts/api";
import { CELO_USDT_ADDRESS } from "@/lib/celo/wagmi";
import {
  clearStoredAltanaSession,
  createOrRecoverPasskeyWallet,
  loadStoredAltanaState,
  recoverExistingPasskeyWallet,
} from "@/lib/celo/altanaClient";

interface AltanaContextValue {
  altanaAddress: `0x${string}` | null;
  sessionState: AltanaSessionKeyState;
  setSessionState: React.Dispatch<React.SetStateAction<AltanaSessionKeyState>>;
  connectAltanaPasskey: (existing?: boolean) => Promise<`0x${string}`>;
  disconnectAltana: () => void;
}

const AltanaContext = createContext<AltanaContextValue | undefined>(undefined);

const STORAGE_KEY_WALLET = "verischolar-altana-wallet";

export function AltanaProvider({ children }: { children: React.ReactNode }) {
  const [altanaAddress, setAltanaAddress] = useState<`0x${string}` | null>(
    null
  );
  const [sessionState, setSessionState] = useState<AltanaSessionKeyState>({
    status: "unauthorized",
    spendLimitUsdt: 2.0,
    authorizedContracts: [],
  });

  useEffect(() => {
    const stored = loadStoredAltanaState();
    if (stored.walletAddress) {
      setAltanaAddress(stored.walletAddress);
    }
    if (stored.serializedSession) {
      const isExpired = stored.serializedSession.expiry * 1000 < Date.now();
      setSessionState({
        status: isExpired ? "expired" : "active",
        sessionPublicKey: stored.serializedSession.publicKey,
        spendLimitUsdt: stored.spendLimitUsdt ?? 2.0,
        authorizedContracts: [CELO_USDT_ADDRESS],
        expiresAt: new Date(
          stored.serializedSession.expiry * 1000
        ).toISOString(),
      });
    }
  }, []);

  const connectAltanaPasskey = async (existing = false) => {
    const { wallet } = existing
      ? await recoverExistingPasskeyWallet()
      : await createOrRecoverPasskeyWallet();
    setAltanaAddress(wallet.address);
    return wallet.address;
  };

  const disconnectAltana = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_WALLET);
      localStorage.removeItem("verischolar-altana-credential");
    } catch {
      // ignore
    }
    clearStoredAltanaSession();
    setAltanaAddress(null);
    setSessionState({
      status: "unauthorized",
      spendLimitUsdt: 2.0,
      authorizedContracts: [],
    });
  };

  return (
    <AltanaContext.Provider
      value={{
        altanaAddress,
        sessionState,
        setSessionState,
        connectAltanaPasskey,
        disconnectAltana,
      }}
    >
      {children}
    </AltanaContext.Provider>
  );
}

export function useAltana() {
  const ctx = useContext(AltanaContext);
  if (!ctx) {
    throw new Error("useAltana must be used within AltanaProvider");
  }
  return ctx;
}
