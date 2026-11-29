import { createHash, randomUUID } from "node:crypto";
import type {
  AlignedStep,
  CitationAuditItem,
  ModelPresetId,
  ModelStepView,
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

function checkFinalAnswersDivergent(
  models: string[],
  modelResults: Record<string, ModelRunResult>
): { divergent: boolean; answers: Array<{ modelId: string; answer: string }> } {
  const answers: Array<{ modelId: string; answer: string }> = [];
  for (const m of models) {
    const res = modelResults[m];
    if (res?.ok && res.solution?.finalAnswer) {
      answers.push({ modelId: m, answer: res.solution.finalAnswer.trim() });
    }
  }

  if (answers.length < 2) {
    return { divergent: false, answers };
  }

  // 1. Exact identical match
  const allIdentical = answers.every((a) => a.answer === answers[0].answer);
  if (allIdentical) {
    return { divergent: false, answers };
  }

  // 2. Normalized string comparison (strip formatting, punctuation, casing)
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .replace(/[`*$#_~]/g, "")
      .replace(/\\(?:text|mathrm|mathbf)\{([^}]+)\}/g, "$1")
      .replace(/[\$(){}\[\]]/g, "")
      .replace(/\s+/g, " ")
      .replace(/^[.\s,:;]+|[.\s,:;]+$/g, "")
      .trim();

  const normalized = answers.map((a) => normalize(a.answer));
  if (normalized.every((n) => n === normalized[0])) {
    return { divergent: false, answers };
  }

  // 3. Numerical discrepancy check: extract numbers and compare
  const extractNumbers = (str: string) => {
    const matches = str.match(/-?\b\d+(?:\.\d+)?\b/g);
    return matches ? matches.join(",") : null;
  };
  const numbers = answers.map((a) => extractNumbers(a.answer));
  const nonNullNumbers = numbers.filter((n): n is string => n !== null);
  if (nonNullNumbers.length >= 2 && new Set(nonNullNumbers).size > 1) {
    return { divergent: true, answers };
  }

  // 4. Polarity / boolean discrepancy check
  const getPolarity = (str: string): "positive" | "negative" | null => {
    const lower = str.toLowerCase();
    if (
      /\b(not|no|false|incorrect|invalid|impossible|fails|diverges|unstable|cannot|contradicts|disagree)\b/.test(
        lower
      )
    ) {
      return "negative";
    }
    if (
      /\b(yes|true|correct|valid|possible|holds|converges|stable|proves|verified|agree)\b/.test(
        lower
      )
    ) {
      return "positive";
    }
    return null;
  };
  const polarities = answers
    .map((a) => getPolarity(a.answer))
    .filter((p): p is "positive" | "negative" => p !== null);
  if (polarities.length >= 2 && new Set(polarities).size > 1) {
    return { divergent: true, answers };
  }

  // 5. Token overlap / Jaccard similarity on normalized tokens
  const wordSets = normalized.map(
    (n) => new Set(n.split(/\s+/).filter((w) => w.length > 2))
  );
  for (let i = 0; i < wordSets.length; i++) {
    for (let j = i + 1; j < wordSets.length; j++) {
      const setA = wordSets[i];
      const setB = wordSets[j];
      const intersection = new Set([...setA].filter((x) => setB.has(x)));
      const union = new Set([...setA, ...setB]);
      const similarity = union.size === 0 ? 1 : intersection.size / union.size;
      if (similarity < 0.7) {
        return { divergent: true, answers };
      }
    }
  }

  return { divergent: false, answers };
}

function applyContradictionSanityCheck(
  steps: AlignedStep[],
  models: string[],
  modelResults: Record<string, ModelRunResult>
): void {
  const hasContradictory = steps.some((s) => s.outcome === "contradictory");
  if (hasContradictory) {
    return;
  }

  const { divergent, answers } = checkFinalAnswersDivergent(models, modelResults);
  if (!divergent) {
    return;
  }

  const divergenceSummary = answers
    .map((a) => `${a.modelId.split("/").pop()}: ${a.answer.slice(0, 60)}`)
    .join(" vs ");

  const lastStep = steps.length > 0 ? steps[steps.length - 1] : undefined;
  const isConclusionStep =
    lastStep &&
    /final|conclusion|answer|verdict|result|solution/i.test(lastStep.claim);

  if (isConclusionStep && lastStep) {
    lastStep.outcome = "contradictory";
    lastStep.notes = `Divergent final answers flagged: ${divergenceSummary}`;
    for (const m of models) {
      const ans = modelResults[m]?.solution?.finalAnswer;
      if (ans) {
        if (!lastStep.models[m]) {
          lastStep.models[m] = {
            present: true,
            summary: ans.length > 80 ? `${ans.slice(0, 77)}...` : ans,
            fullReasoning: ans,
          };
        } else if (
          !lastStep.models[m].fullReasoning ||
          lastStep.models[m].fullReasoning.length < 20
        ) {
          lastStep.models[m].fullReasoning = ans;
        }
      }
    }
  } else {
    const divergenceModelsMap: Record<string, ModelStepView> = {};
    for (const m of models) {
      const ans = modelResults[m]?.solution?.finalAnswer;
      divergenceModelsMap[m] = {
        present: Boolean(ans),
        summary: ans
          ? ans.length > 80
            ? `${ans.slice(0, 77)}...`
            : ans
          : "Omitted / Failed",
        fullReasoning: ans || "No final answer returned by this model.",
      };
    }

    steps.push({
      stepNumber: steps.length + 1,
      claim: "Final Conclusion & Result",
      outcome: "contradictory",
      notes: `Divergent final answers flagged: ${divergenceSummary}`,
      models: divergenceModelsMap,
    });
  }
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
Align them into sequential steps (max 10 steps) and classify each step as:
- "agreed": all available models agree on the step/claim
- "missing_in_some": one or more models omitted a key assumption, step, or edge case
- "contradictory": models directly disagree on facts, math, or logic

CRITICAL: Compare the models' final conclusions/answers. If models reach conflicting, divergent, or incompatible final conclusions, classify that concluding step as "contradictory" with an explanatory note.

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
    applyContradictionSanityCheck(alignment.steps, models, modelResults);
  } else {
    const rawAlignment = await callOpenRouter(
      arbiterModel,
      alignmentSystemPrompt,
      alignmentUserPrompt,
      allFree ? 45_000 : 30_000,
      allFree ? undefined : 2400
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

    // Sanity check: if final answers differ but zero steps are marked contradictory, flag it
    applyContradictionSanityCheck(alignment.steps, models, modelResults);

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
