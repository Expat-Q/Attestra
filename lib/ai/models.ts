import type { VerificationMode } from "@/lib/contracts/api";
import { ModelSolutionSchema, type ModelSolution } from "@/lib/ai/schemas";

export interface ModelRunResult {
  modelId: string;
  ok: boolean;
  latencyMs: number;
  solution?: ModelSolution;
  error?: string;
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error("Model did not return a JSON object.");
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

const FREE_FALLBACK_MODELS = [
  "openrouter/free",
  "nvidia/nemotron-3.5-lightning:free",
  "liquid/lfm-3-1.7b:free",
];

export async function callOpenRouter(
  modelId: string,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs?: number,
  maxTokens?: number
): Promise<string> {
  const isGroq = modelId.startsWith("groq/");
  const apiKey = isGroq
    ? process.env.GROQ_API_KEY
    : process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      isGroq
        ? "GROQ_API_KEY is not configured."
        : "OPENROUTER_API_KEY is not configured."
    );
  }

  const endpoint = isGroq
    ? "https://api.groq.com/openai/v1/chat/completions"
    : "https://openrouter.ai/api/v1/chat/completions";
  const resolvedModel = isGroq ? modelId.slice("groq/".length) : modelId;

  const isFree =
    isGroq || modelId.endsWith(":free") || modelId === "openrouter/free";
  const effectiveTimeout = timeoutMs ?? (isGroq ? 25_000 : isFree ? 35_000 : 25_000);

  const isGroqQwen = resolvedModel === "qwen/qwen3.8-27b";
  const effectiveMaxTokens = isGroqQwen
    ? Math.min(maxTokens ?? 800, 800)
    : maxTokens;

  const sendRequest = async (targetModel: string, useJsonMode: boolean) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), effectiveTimeout);
    try {
      const payload: Record<string, unknown> = {
        model: targetModel,
        temperature: 0.2,
        ...(effectiveMaxTokens ? { max_tokens: effectiveMaxTokens } : {}),
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      };
      if (useJsonMode) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...(!isGroq
            ? {
                "HTTP-Referer": "https://attestra.celo.app",
                "X-Title": "Attestra",
              }
            : {}),
        },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          ok: false as const,
          status: res.status,
          errText: errText.slice(0, 200),
        };
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        return {
          ok: false as const,
          status: 502,
          errText: "Empty completion returned from OpenRouter.",
        };
      }
      return { ok: true as const, content };
    } finally {
      clearTimeout(timer);
    }
  };

  // Many :free providers reject response_format: json_object; skip it for :free
  const initialUseJson = isGroq || !isFree;
  let attempt = await sendRequest(resolvedModel, initialUseJson);

  if (!attempt.ok && initialUseJson && attempt.status === 400) {
    attempt = await sendRequest(resolvedModel, false);
  }

  if (!attempt.ok && isGroq && attempt.status === 429 && resolvedModel !== "openai/gpt-oss-120b") {
    const retry = await sendRequest("openai/gpt-oss-120b", false);
    if (retry.ok) return retry.content;
  }

  // Automatic fallback for upstream 429/502/503 on :free models
  if (
    !attempt.ok &&
    !isGroq &&
    isFree &&
    (attempt.status === 429 || attempt.status === 502 || attempt.status === 503)
  ) {
    for (const fallback of FREE_FALLBACK_MODELS) {
      if (fallback === modelId) continue;
      const retry = await sendRequest(fallback, false);
      if (retry.ok) return retry.content;
    }
  }

  if (!attempt.ok) {
    throw new Error(`OpenRouter HTTP ${attempt.status}: ${attempt.errText}`);
  }

  return attempt.content;
}

export async function runSingleModel(
  modelId: string,
  mode: VerificationMode,
  queryText: string
): Promise<ModelRunResult> {
  const started = Date.now();
  const taskInstruction =
    mode === "ask"
      ? "Solve the user's academic, STEM, or research query step by step."
      : "Audit the user's submitted draft or AI-generated answer step by step. Identify every claim, assumption, missing step, and any factual or logical errors.";

  const systemPrompt = `You are an independent academic verifier (${modelId}). ${taskInstruction}
Return ONLY valid JSON (no markdown outside JSON) matching this exact shape:
{
  "steps": [{ "stepNumber": 1, "claim": "short claim", "reasoning": "detailed reasoning" }],
  "finalAnswer": "concise final conclusion",
  "citations": ["any specific papers, theorems, or empirical facts referenced"]
}`;

  try {
    const raw = await callOpenRouter(modelId, systemPrompt, queryText);
    const parsed = ModelSolutionSchema.parse(extractJsonObject(raw));
    return {
      modelId,
      ok: true,
      latencyMs: Date.now() - started,
      solution: parsed,
    };
  } catch (err) {
    return {
      modelId,
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Model execution failed",
    };
  }
}
