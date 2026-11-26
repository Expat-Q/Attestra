import type { CitationAuditItem } from "@/lib/contracts/api";
import { callOpenRouter, extractJsonObject } from "@/lib/ai/models";
import { z } from "zod";

export interface ExternalSnippet {
  provider: "Tavily Search" | "arXiv" | "Celo Buy";
  title: string;
  url: string;
  domain: string;
  publishedDate?: string;
  content: string;
}

export async function searchArxiv(query: string): Promise<ExternalSnippet[]> {
  const cleanQuery = query.replace(/[^\w\s-]/g, " ").trim().slice(0, 140);
  if (!cleanQuery) return [];

  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
    cleanQuery
  )}&start=0&max_results=3`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const xml = await res.text();

    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    return entries.slice(0, 3).map((match) => {
      const block = match[1];
      const title =
        block
          .match(/<title>([\s\S]*?)<\/title>/)?.[1]
          ?.replace(/\s+/g, " ")
          .trim() || "arXiv Preprint";
      const link =
        block.match(/<id>([\s\S]*?)<\/id>/)?.[1]?.trim() ||
        "https://arxiv.org";
      const published = block
        .match(/<published>([\s\S]*?)<\/published>/)?.[1]
        ?.slice(0, 10);
      const summary =
        block
          .match(/<summary>([\s\S]*?)<\/summary>/)?.[1]
          ?.replace(/\s+/g, " ")
          .trim()
          .slice(0, 400) || "";

      return {
        provider: "arXiv" as const,
        title,
        url: link,
        domain: "arxiv.org",
        publishedDate: published,
        content: summary,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function searchTavily(query: string): Promise<{
  available: boolean;
  snippets: ExternalSnippet[];
  error?: string;
}> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return {
      available: false,
      snippets: [],
      error: "TAVILY_API_KEY not configured",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        api_key: apiKey,
        query: query.slice(0, 300),
        search_depth: "basic",
        max_results: 3,
      }),
    });

    if (!res.ok) {
      return {
        available: true,
        snippets: [],
        error: `Tavily HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    const snippets: ExternalSnippet[] = results.map(
      (r: {
        title?: string;
        url?: string;
        content?: string;
        published_date?: string;
      }) => {
        let domain = "web";
        try {
          if (r.url) domain = new URL(r.url).hostname.replace(/^www\./, "");
        } catch {
          // ignore invalid URL
        }
        return {
          provider: "Tavily Search" as const,
          title: r.title || "Web Source",
          url: r.url || "",
          domain,
          publishedDate: r.published_date,
          content: (r.content || "").slice(0, 400),
        };
      }
    );

    return { available: true, snippets };
  } catch (err) {
    return {
      available: true,
      snippets: [],
      error: err instanceof Error ? err.message : "Tavily request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

const GroundingEvaluationSchema = z.object({
  audits: z.array(
    z.object({
      claim: z.string(),
      status: z.enum(["verified", "unsupported", "outdated", "inconclusive"]),
      sourceIndex: z.number().int().nullable().optional(),
      explanation: z.string(),
    })
  ),
});

export async function verifyClaimsWithSources(
  claims: string[],
  snippets: ExternalSnippet[],
  arbiterModelId = "google/gemini-2.5-flash"
): Promise<CitationAuditItem[]> {
  if (claims.length === 0) return [];

  if (snippets.length === 0) {
    return claims.slice(0, 4).map((claim, idx) => ({
      id: `claim-${idx + 1}`,
      claim,
      status: "inconclusive",
      provider: "arXiv",
      explanation:
        "No matching external sources were returned for this claim.",
    }));
  }

  const systemPrompt = `You are an academic fact-checking auditor.
Given a list of claims and numbered external search snippets, evaluate whether each claim is "verified", "unsupported", "outdated", or "inconclusive" based strictly on the provided snippets.
Return ONLY valid JSON:
{
  "audits": [
    {
      "claim": "exact claim text",
      "status": "verified" | "unsupported" | "outdated" | "inconclusive",
      "sourceIndex": 0,
      "explanation": "1-2 sentence evidence-based explanation"
    }
  ]
}`;

  const userPrompt = `CLAIMS:\n${claims
    .slice(0, 5)
    .map((c, i) => `${i + 1}. ${c}`)
    .join("\n")}\n\nEXTERNAL SNIPPETS:\n${snippets
    .map(
      (s, i) =>
        `[${i}] (${s.provider}) ${s.title} | ${s.domain} | ${
          s.publishedDate || "n/a"
        }\n${s.content}`
    )
    .join("\n\n")}`;

  try {
    const raw = await callOpenRouter(
      arbiterModelId,
      systemPrompt,
      userPrompt,
      arbiterModelId.endsWith(":free") ? 60_000 : 25_000
    );
    const parsed = GroundingEvaluationSchema.parse(extractJsonObject(raw));
    return parsed.audits.map((a, idx) => {
      const src =
        typeof a.sourceIndex === "number" && snippets[a.sourceIndex]
          ? snippets[a.sourceIndex]
          : undefined;
      return {
        id: `claim-${idx + 1}`,
        claim: a.claim,
        status: a.status,
        sourceTitle: src?.title,
        sourceDomain: src?.domain,
        publishedDate: src?.publishedDate,
        sourceUrl: src?.url,
        provider: src?.provider || "arXiv",
        explanation: a.explanation,
      };
    });
  } catch {
    return claims.slice(0, 4).map((claim, idx) => ({
      id: `claim-${idx + 1}`,
      claim,
      status: "inconclusive",
      provider: snippets[0]?.provider || "arXiv",
      sourceTitle: snippets[0]?.title,
      sourceDomain: snippets[0]?.domain,
      sourceUrl: snippets[0]?.url,
      explanation:
        "External sources were retrieved, but automated claim-matching could not complete.",
    }));
  }
}
