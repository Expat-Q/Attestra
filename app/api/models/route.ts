import { NextResponse } from "next/server";
import { CURATED_MODELS, MODEL_PRESETS } from "@/lib/ai/catalog";
import type { ModelOption } from "@/lib/contracts/api";

export async function GET() {
  let liveFreeModels: ModelOption[] = [];

  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const data = await res.json();
      const rawModels = Array.isArray(data?.data) ? data.data : [];
      liveFreeModels = rawModels
        .filter(
          (m: { id?: string }) =>
            typeof m?.id === "string" && m.id.endsWith(":free")
        )
        .slice(0, 12)
        .map((m: { id: string; name?: string }) => ({
          id: m.id,
          label: m.name ? `${m.name} (Free)` : m.id,
          provider: m.id.split("/")[0] || "OpenRouter",
          tier: "free" as const,
          promptPer1m: 0,
          completionPer1m: 0,
        }));
    }
  } catch {
    // Fall back cleanly to curated list
  }

  const seen = new Set(CURATED_MODELS.map((m) => m.id));
  const mergedModels = [
    ...CURATED_MODELS,
    ...liveFreeModels.filter((m) => !seen.has(m.id)),
  ];

  return NextResponse.json({
    presets: MODEL_PRESETS,
    models: mergedModels,
  });
}
