"use client";

import React, { useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { wagmiConfig } from "@/lib/celo/wagmi";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { AltanaProvider } from "@/components/providers/AltanaProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <AltanaProvider>{children}</AltanaProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </ThemeProvider>
  );
}
