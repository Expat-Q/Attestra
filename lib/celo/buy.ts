import type { ExternalSnippet } from "@/lib/ai/grounding";

export interface CeloBuyResult {
  configured: boolean;
  txHash?: string;
  snippets: ExternalSnippet[];
  error?: string;
}

/**
 * Calls a Celo `buy` (usebuy.ai) x402-gated data/search service when
 * AGENT_WALLET_PRIVATE_KEY and CELO_BUY_ENDPOINT are configured.
 * Never fabricates a transaction hash.
 */
export async function queryCeloBuyService(
  query: string
): Promise<CeloBuyResult> {
  const endpoint = process.env.CELO_BUY_ENDPOINT;
  const agentPk = process.env.AGENT_WALLET_PRIVATE_KEY;

  if (!endpoint || !agentPk) {
    return {
      configured: false,
      snippets: [],
      error: "AGENT_WALLET_PRIVATE_KEY or CELO_BUY_ENDPOINT not configured",
    };
  }

  try {
    // Dynamic import to avoid bundling server-only signing into client chunks
    const { privateKeyToAccount } = await import("viem/accounts");
    const { createPublicClient, http } = await import("viem");
    const { celo } = await import("viem/chains");
    const { buildX402PaymentHeader } = await import("@/lib/celo/x402Client");

    const account = privateKeyToAccount(agentPk as `0x${string}`);
    const publicClient = createPublicClient({
      chain: celo,
      transport: http("https://forno.celo.org"),
    });

    const body = JSON.stringify({ query: query.slice(0, 200) });
    let res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    let txHash: string | undefined;

    if (res.status === 402) {
      const headerChallenge = res.headers.get("payment-required");
      let parsedHeader: { accepts?: unknown[] } | null = null;
      if (headerChallenge) {
        try {
          parsedHeader = JSON.parse(
            Buffer.from(headerChallenge, "base64").toString("utf8")
          );
        } catch {
          parsedHeader = null;
        }
      }

      const bodyChallenge = await res.json().catch(() => ({}));
      const requirement =
        parsedHeader?.accepts?.[0] ||
        bodyChallenge?.accepts?.[0] ||
        bodyChallenge?.paymentRequirements;

      if (!requirement) {
        return {
          configured: true,
          snippets: [],
          error: "Celo Buy endpoint returned 402 without paymentRequirements.",
        };
      }

      const xPayment = await buildX402PaymentHeader({
        publicClient: publicClient as unknown as Parameters<
          typeof buildX402PaymentHeader
        >[0]["publicClient"],
        signerAddress: account.address,
        requirements: requirement,
        signTypedDataAsync: (typedData) =>
          account.signTypedData(typedData as never),
      });

      res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-PAYMENT": xPayment,
          "PAYMENT-SIGNATURE": xPayment,
        },
        body,
      });

      const paymentResp = res.headers.get("payment-response");
      if (paymentResp) {
        try {
          const decoded = JSON.parse(
            Buffer.from(paymentResp, "base64").toString("utf8")
          );
          txHash = decoded?.transaction || decoded?.txHash || undefined;
        } catch {
          // ignore malformed payment-response header
        }
      }
      if (!txHash) {
        txHash = res.headers.get("x-payment-tx") || undefined;
      }
    }

    if (!res.ok) {
      return {
        configured: true,
        snippets: [],
        error: `Celo Buy returned HTTP ${res.status}`,
      };
    }

    const data = await res.json().catch(() => ({}));
    const items = Array.isArray(data?.posts)
      ? data.posts
      : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.data)
      ? data.data
      : null;

    if (items && items.length > 0) {
      const snippets: ExternalSnippet[] = items
        .slice(0, 3)
        .map(
          (item: {
            title?: string;
            url?: string;
            permalink?: string;
            selftext?: string;
            text?: string;
            content?: string;
          }) => ({
            provider: "Celo Buy" as const,
            title: item.title || "Celo Buy External Data",
            url:
              item.url ||
              (item.permalink
                ? `https://reddit.com${item.permalink}`
                : endpoint),
            domain: new URL(endpoint).hostname,
            content: (
              item.selftext ||
              item.text ||
              item.content ||
              item.title ||
              ""
            ).slice(0, 400),
          })
        )
        .filter((s: ExternalSnippet) => Boolean(s.content));

      return {
        configured: true,
        txHash: txHash || data?.txHash,
        snippets,
      };
    }

    const text =
      typeof data?.summary === "string"
        ? data.summary
        : JSON.stringify(data).slice(0, 400);

    return {
      configured: true,
      txHash: txHash || data?.txHash,
      snippets: text
        ? [
            {
              provider: "Celo Buy",
              title: "Celo Buy External Data",
              url: endpoint,
              domain: new URL(endpoint).hostname,
              content: text,
            },
          ]
        : [],
    };
  } catch (err) {
    return {
      configured: true,
      snippets: [],
      error: err instanceof Error ? err.message : "Celo Buy call failed",
    };
  }
}
