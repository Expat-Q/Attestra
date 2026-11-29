import { createHash, randomUUID } from "node:crypto";
import type {
  AlignedStep,
  CitationAuditItem,
  ModelPresetId,
  VerificationMode,
  VerificationReport,
  VerificationSSEEvent,
} from "@/lib/contracts/api";
import { getCollections } from "@/lib/db/mongodb";
import {
  callOpenRouter,
  extractJsonObject,
  runSingleModel,
  type ModelRunResult,
} from "@/lib/ai/models";
import {
  StepAlignmentResponseSchema,
  SynthesisResponseSchema,
} from "@/lib/ai/schemas";
import {
  searchArxiv,
  searchTavily,
  verifyClaimsWithSources,
} from "@/lib/ai/grounding";
import { queryCeloBuyService } from "@/lib/celo/buy";

export interface PipelineInput {
  mode: VerificationMode;
  presetId?: ModelPresetId;
  selectedModels: string[];
  queryText: string;
  walletAddress: string;
  selfVerified: boolean;
  paymentAmountUsdt: number;
  x402TxHash?: string;
}

export async function runVerificationPipeline(
  input: PipelineInput,
  emit: (event: VerificationSSEEvent) => void
): Promise<VerificationReport> {
  const models = input.selectedModels.slice(0, 3);
  const allFree = models.every((m) => m.endsWith(":free"));
  const arbiterModel = allFree
    ? "baidu/ernie-5.5-flash-preview:free"
    : process.env.GROQ_API_KEY
    ? "groq/openai/gpt-oss-120b"
    : "google/gemini-2.5-flash";

  const collections = await getCollections().catch(() => null);
  const queryHash = createHash("sha256")
    .update(`${input.mode}|${models.join(",")}|${input.queryText.trim()}`)
    .digest("hex")
    .slice(0, 24);
  const checkpointKey = `${input.walletAddress.toLowerCase()}:${queryHash}`;
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const checkpoint = collections
    ? await collections.checkpoints
        .findOne({ key: checkpointKey, expiresAt: { $gt: nowIso } })
        .catch(() => null)
    : null;

  // Stage 1: Independent Parallel Analysis (or restore from checkpoint)
  const initialModelsState: Record<string, { status: "running" }> = {};
  for (const m of models) {
    initialModelsState[m] = { status: "running" };
  }

  emit({
    type: "stage_update",
    payload: {
      stage: "stage_1_models",
      selectedModels: models,
      models: initialModelsState,
    },
  });

  let modelResults: Record<string, ModelRunResult> = {};

  if (checkpoint && checkpoint.stage >= 1 && checkpoint.modelResults) {
    modelResults = checkpoint.modelResults as Record<string, ModelRunResult>;
    const restoredUpdates: Record<
      string,
      { status: "completed" | "failed"; latencyMs?: number; error?: string }
    > = {};
    for (const m of models) {
      const r = modelResults[m];
      restoredUpdates[m] = {
        status: r?.ok ? "completed" : "failed",
        latencyMs: r?.latencyMs,
        error: r?.error,
      };
    }
    emit({
      type: "stage_update",
      payload: { models: restoredUpdates },
    });
  } else {
    await Promise.all(
      models.map(async (modelId) => {
        const result = await runSingleModel(modelId, input.mode, input.queryText);
        modelResults[modelId] = result;
        emit({
          type: "stage_update",
          payload: {
            models: {
              [modelId]: {
                status: result.ok ? "completed" : "failed",
                latencyMs: result.latencyMs,
                error: result.error,
              },
            },
          },
        });
      })
    );

    const successfulModels = models.filter((m) => modelResults[m]?.ok);
    if (successfulModels.length < 2) {
      throw new Error(
        "Fewer than 2 AI models returned valid structured outputs. Please retry or choose a different model combination."
      );
    }

    if (collections) {
      await collections.checkpoints
        .updateOne(
          { key: checkpointKey },
          {
            $set: {
              key: checkpointKey,
              walletAddress: input.walletAddress.toLowerCase(),
              stage: 1,
              modelResults,
              expiresAt: expiresIso,
              updatedAt: new Date().toISOString(),
            },
          },
          { upsert: true }
        )
        .catch(() => null);
    }
  }

  // Stage 2: Step Extraction & Alignment
  emit({
    type: "stage_update",
    payload: {
      stage: "stage_2_alignment",
      alignment: { status: "running" },
    },
  });

  const modelKeysList = models.map((m) => `"${m}"`).join(", ");
  const alignmentSystemPrompt = `You are a concise academic step-alignment engine.
Compare the step claims from these models: ${modelKeysList}.
Align them into sequential steps (max 6 steps) and classify each step as:
- "agreed": all available models agree on the step/claim
- "missing_in_some": one or more models omitted a key assumption, step, or edge case
- "contradictory": models directly disagree on facts, math, or logic

Also output "claimsToVerify": up to 3 short empirical facts, theorems, or citations to fact-check.

Return ONLY compact valid JSON (no markdown outside JSON) where "models" uses exact model IDs (${modelKeysList}):
{
  "steps": [
    {
      "stepNumber": 1,
      "claim": "concise step description",
      "outcome": "agreed" | "missing_in_some" | "contradictory",
      "notes": "optional 1-sentence discrepancy note",
      "models": {
        "${models[0]}": { "present": true, "summary": "max 12-word summary", "sourceStepNumber": 1 }
      }
    }
  ],
  "claimsToVerify": ["claim 1"]
}`;

  const alignmentUserPrompt = `USER INPUT (${input.mode.toUpperCase()}):\n${
    input.queryText
  }\n\n${models
    .map((m) => {
      const r = modelResults[m];
      if (!r.ok || !r.solution) return `=== ${m} ===\nFAILED: ${r.error}`;
      const compactSteps = r.solution.steps
        .map((s) => `${s.stepNumber}. ${s.claim}`)
        .join("\n");
      return `=== ${m} ===\nSteps:\n${compactSteps}\nFinal: ${r.solution.finalAnswer}`;
    })
    .join("\n\n")}`;

  const topicQuery = input.queryText.replace(/\s+/g, " ").trim().slice(0, 140);
  const needStage3 = !(checkpoint && checkpoint.stage >= 3 && checkpoint.citationAudits);
  // Pre-fetch external grounding in parallel with Stage 2 alignment when Stage 3 is still needed
  const groundingPrefetch = needStage3
    ? Promise.all([
        searchArxiv(topicQuery),
        searchTavily(topicQuery),
        queryCeloBuyService(topicQuery),
      ])
    : null;

  let alignment: { steps: AlignedStep[]; claimsToVerify: string[] };

  if (checkpoint && checkpoint.stage >= 2 && checkpoint.hydratedSteps) {
    alignment = {
      steps: checkpoint.hydratedSteps as AlignedStep[],
      claimsToVerify: checkpoint.claimsToVerify || [],
    };
  } else {
    const rawAlignment = await callOpenRouter(
      arbiterModel,
      alignmentSystemPrompt,
      alignmentUserPrompt,
      allFree ? 45_000 : 25_000,
      allFree ? undefined : 1400
    );
    const alignmentRaw = StepAlignmentResponseSchema.parse(
      extractJsonObject(rawAlignment)
    );

    // Hydrate verbatim fullReasoning directly from Stage 1 model outputs
    const hydratedSteps = alignmentRaw.steps.map((step) => {
      const modelsMap: Record<
        string,
        { present: boolean; summary: string; fullReasoning: string }
      > = {};
      for (const m of models) {
        const entry = step.models[m];
        const stage1Steps = modelResults[m]?.solution?.steps || [];
        const matched =
          entry?.sourceStepNumber != null
            ? stage1Steps.find((s) => s.stepNumber === entry.sourceStepNumber)
            : undefined;
        modelsMap[m] = {
          present: entry?.present ?? false,
          summary: entry?.summary || (entry?.present ? "Included" : "Omitted"),
          fullReasoning:
            matched?.reasoning ||
            entry?.summary ||
            (entry?.present ? "" : "Step omitted by this model."),
        };
      }
      return {
        stepNumber: step.stepNumber,
        claim: step.claim,
        outcome: step.outcome,
        notes: step.notes,
        models: modelsMap,
      };
    });

    alignment = {
      steps: hydratedSteps,
      claimsToVerify: alignmentRaw.claimsToVerify,
    };

    if (collections) {
      await collections.checkpoints
        .updateOne(
          { key: checkpointKey },
          {
            $set: {
              stage: 2,
              hydratedSteps: alignment.steps,
              claimsToVerify: alignment.claimsToVerify,
              expiresAt: expiresIso,
              updatedAt: new Date().toISOString(),
            },
          }
        )
        .catch(() => null);
    }
  }

  const agreedCount = alignment.steps.filter(
    (s) => s.outcome === "agreed"
  ).length;
  const missingCount = alignment.steps.filter(
    (s) => s.outcome === "missing_in_some"
  ).length;
  const contradictoryCount = alignment.steps.filter(
    (s) => s.outcome === "contradictory"
  ).length;

  emit({
    type: "stage_update",
    payload: {
      stage: "stage_2_alignment",
      alignment: {
        status: "completed",
        agreedCount,
        missingCount,
        contradictoryCount,
      },
    },
  });

  // Stage 3: External Research & Fact Checking
  emit({
    type: "stage_update",
    payload: {
      stage: "stage_3_grounding",
      grounding: {
        "Tavily Search": { status: "running" },
        arXiv: { status: "running" },
        "Celo Buy": { status: "running" },
      },
    },
  });

  const claimsToVerify =
    alignment.claimsToVerify.length > 0
      ? alignment.claimsToVerify
      : [input.queryText.slice(0, 140)];

  let citationAudits: CitationAuditItem[];
  let celoBuyTxHash: string | undefined;

  if (checkpoint && checkpoint.stage >= 3 && checkpoint.citationAudits) {
    citationAudits = checkpoint.citationAudits as CitationAuditItem[];
    celoBuyTxHash = checkpoint.sourcesChecked?.[0];
    const counts = checkpoint.groundingCounts;
    const restored = "restored from previous run";
    emit({
      type: "stage_update",
      payload: {
        grounding: {
          arXiv: {
            status: "completed",
            resultsFound: counts?.arxiv,
            detail: restored,
          },
          "Tavily Search": {
            status: "completed",
            resultsFound: counts?.tavily,
            detail: restored,
          },
          "Celo Buy": {
            status: celoBuyTxHash || (counts?.celoBuy ?? 0) > 0 ? "completed" : "failed",
            resultsFound: counts?.celoBuy,
            detail: restored,
            ...(celoBuyTxHash || counts ? {} : { error: "Celo Buy unavailable on prior run" }),
          },
        },
      },
    });
  } else {
    const [arxivSnippets, tavilyResult, celoBuyResult] = await (groundingPrefetch ||
      Promise.all([
        searchArxiv(topicQuery),
        searchTavily(topicQuery),
        queryCeloBuyService(topicQuery),
      ]));

    celoBuyTxHash = celoBuyResult.txHash;

    const tavilyOk = tavilyResult.available && !tavilyResult.error;
    const celoBuyOk = celoBuyResult.configured && !celoBuyResult.error;

    emit({
      type: "stage_update",
      payload: {
        grounding: {
          arXiv: {
            status: "completed",
            resultsFound: arxivSnippets.length,
          },
          "Tavily Search": {
            status: tavilyOk ? "completed" : "failed",
            resultsFound: tavilyOk ? tavilyResult.snippets.length : undefined,
            error: tavilyResult.error,
          },
          "Celo Buy": {
            status: celoBuyOk ? "completed" : "failed",
            resultsFound: celoBuyOk ? celoBuyResult.snippets.length : undefined,
            detail: celoBuyOk && celoBuyResult.txHash ? "paid via x402" : undefined,
            error: celoBuyResult.error,
          },
        },
      },
    });

    const allSnippets = [
      ...tavilyResult.snippets,
      ...arxivSnippets,
      ...celoBuyResult.snippets,
    ];
    citationAudits = await verifyClaimsWithSources(
      claimsToVerify,
      allSnippets,
      arbiterModel
    );

    if (collections) {
      await collections.checkpoints
        .updateOne(
          { key: checkpointKey },
          {
            $set: {
              stage: 3,
              citationAudits,
              sourcesChecked: celoBuyTxHash ? [celoBuyTxHash] : [],
              groundingCounts: {
                tavily: tavilyResult.snippets.length,
                arxiv: arxivSnippets.length,
                celoBuy: celoBuyResult.snippets.length,
              },
              expiresAt: expiresIso,
              updatedAt: new Date().toISOString(),
            },
          }
        )
        .catch(() => null);
    }
  }

  // Stage 4: Calibrated Synthesis
  emit({
    type: "stage_update",
    payload: {
      stage: "stage_4_synthesis",
      synthesis: { status: "running" },
    },
  });

  const synthesisSystemPrompt = `You are Attestra's calibrated synthesis arbiter.
Produce a clear, publication-grade, step-by-step verified solution or audit verdict grounded in the aligned model steps and the external citation audit.

STRICT RULES FOR "finalAnswer":
1. PURE SUBJECT MATTER ONLY (NO META-TEXT): Write "finalAnswer" like a clean textbook or professor's guide. NEVER mention "models", "all three models", "the audit", "snippets", "alignment", or "this corrects..." inside "finalAnswer". Put all model-comparison commentary ONLY in "keyCorrections", "missingReasoning", "contradictionsIdentified", and "limitations".
2. SCOPE & DISAMBIGUATION: If the user's prompt is ambiguous or has another common academic meaning (e.g., transmission-line characteristic impedance Z_0 vs. general AC impedance characteristics), start with a concise "> **Scope Note:** ..." explaining which interpretation this answer covers and what alternative exists.
3. SINGLE-EQUATION LATEX: Format "finalAnswer" in clean GitHub-flavored Markdown with LaTeX using ONLY $...$ (inline, no spaces inside $) and $$...$$ (display block). NEVER use \\(...\\), \\[...\\], or backticks around LaTeX math. Write each equation ONCE in LaTeX—never repeat the same equation in plain text next to LaTeX.
4. TECHNICAL RIGOR: Explicitly state Peak vs. RMS for phasors/power formulas, preserve domain conditions (e.g., R > 0 vs. atan2(X, R)), and never conflate distinct physical/technical terms.
5. STRUCTURE: Include a brief Overview, a "Notation" Markdown table (if symbols are used), numbered "**Step 1:** ... **Step 2:** ..." derivations, a "**Final Result / Standard Form**", and concise "**Key Remarks**".

Never claim 100% certainty where models disagreed or sources were inconclusive.
Return ONLY valid JSON:
{
  "title": "concise 5-9 word title for this verification report",
  "finalAnswer": "structured Markdown + LaTeX step-by-step guide",
  "keyCorrections": ["list of concrete errors or corrections found"],
  "missingReasoning": ["list of omitted steps or unstated assumptions"],
  "contradictionsIdentified": ["list of direct contradictions between models"],
  "limitations": ["evidence-based limitations or unverified claims"],
  "confidenceSummary": "short label e.g. 'High Agreement · Partially Grounded'"
}`;

  const synthesisPromptBody = `MODE: ${input.mode}\nMODELS: ${models.join(
    ", "
  )}\nQUERY:\n${input.queryText}\n\nALIGNED STEPS:\n${JSON.stringify(
    alignment.steps.map(({ stepNumber, claim, outcome, notes }) => ({
      stepNumber,
      claim,
      outcome,
      notes,
    }))
  )}\n\nCITATION AUDIT:\n${JSON.stringify(citationAudits)}`;

  let rawSynthesis = await callOpenRouter(
    arbiterModel,
    synthesisSystemPrompt,
    synthesisPromptBody,
    allFree ? 60_000 : 35_000
  );

  let synthesis;
  try {
    synthesis = SynthesisResponseSchema.parse(extractJsonObject(rawSynthesis));
  } catch {
    const fallbackArbiter = allFree
      ? "nvidia/nemotron-3.5-lightning:free"
      : arbiterModel;
    try {
      rawSynthesis = await callOpenRouter(
        fallbackArbiter,
        synthesisSystemPrompt,
        synthesisPromptBody,
        allFree ? 45_000 : 30_000
      );
      synthesis = SynthesisResponseSchema.parse(
        extractJsonObject(rawSynthesis)
      );
    } catch {
      const cleanText = rawSynthesis.replace(/```(?:json)?/gi, "").trim();
      synthesis = {
        title: input.queryText.replace(/\s+/g, " ").trim().slice(0, 64),
        finalAnswer:
          cleanText ||
          "Synthesis completed across aligned model reasoning steps.",
        keyCorrections: [],
        missingReasoning: alignment.steps
          .filter((s) => s.outcome === "missing_in_some")
          .map((s) => s.notes || s.claim),
        contradictionsIdentified: alignment.steps
          .filter((s) => s.outcome === "contradictory")
          .map((s) => s.notes || s.claim),
        limitations: [],
        confidenceSummary: `${Math.round(
          (agreedCount / Math.max(1, alignment.steps.length)) * 100
        )}% Model Agreement`,
      };
    }
  }

  emit({
    type: "stage_update",
    payload: {
      stage: "stage_4_synthesis",
      synthesis: { status: "completed" },
    },
  });

  if (collections) {
    await collections.checkpoints
      .deleteOne({ key: checkpointKey })
      .catch(() => null);
  }

  const totalSteps = Math.max(1, alignment.steps.length);
  const modelAgreementPercent = Math.round((agreedCount / totalSteps) * 100);
  const sourcesGrounded = citationAudits.filter(
    (c) => c.status === "verified"
  ).length;

  return {
    id: randomUUID(),
    title: synthesis.title,
    mode: input.mode,
    presetId: input.presetId,
    selectedModels: models,
    queryText: input.queryText,
    createdAt: new Date().toISOString(),
    walletAddress: input.walletAddress,
    selfVerified: input.selfVerified,
    metrics: {
      modelAgreementPercent,
      sourcesGrounded,
      sourcesChecked: citationAudits.length,
      contradictionsFlagged: contradictoryCount,
    },
    steps: alignment.steps,
    citations: citationAudits,
    synthesis: {
      finalAnswer: synthesis.finalAnswer,
      keyCorrections: synthesis.keyCorrections,
      missingReasoning: synthesis.missingReasoning,
      contradictionsIdentified: synthesis.contradictionsIdentified,
      limitations: synthesis.limitations,
      confidenceSummary: synthesis.confidenceSummary,
    },
    onchainProof: {
      network: "Celo Mainnet",
      chainId: 42220,
      x402TxHash: input.x402TxHash,
      celoBuyTxHash,
      paymentAmountUsdt: input.paymentAmountUsdt,
      attributionTag: process.env.CELO_ATTRIBUTION_TAG,
      payToAddress: process.env.X402_PAY_TO_ADDRESS,
    },
  };
}
