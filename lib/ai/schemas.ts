import { z } from "zod";

export const ModelStepSchema = z.object({
  stepNumber: z.number().int().min(1),
  claim: z.string().min(1),
  reasoning: z.string().min(1),
});

export const ModelSolutionSchema = z.object({
  steps: z.array(ModelStepSchema).min(1),
  finalAnswer: z.string().min(1),
  citations: z.array(z.string()).default([]),
});

export type ModelSolution = z.infer<typeof ModelSolutionSchema>;

export const StepAlignmentItemSchema = z.object({
  stepNumber: z.number().int().min(1),
  claim: z.string().min(1),
  outcome: z.enum(["agreed", "missing_in_some", "contradictory"]),
  notes: z.string().optional(),
  models: z.record(
    z.string(),
    z.object({
      present: z.boolean(),
      summary: z.string(),
      sourceStepNumber: z.number().int().nullable().optional(),
    })
  ),
});

export const StepAlignmentResponseSchema = z.object({
  steps: z.array(StepAlignmentItemSchema).min(1),
  claimsToVerify: z.array(z.string()).default([]),
});

export type StepAlignmentResponse = z.infer<typeof StepAlignmentResponseSchema>;

export const SynthesisResponseSchema = z.object({
  title: z.string().min(1),
  finalAnswer: z.string().min(1),
  keyCorrections: z.array(z.string()).default([]),
  missingReasoning: z.array(z.string()).default([]),
  contradictionsIdentified: z.array(z.string()).default([]),
  limitations: z.array(z.string()).default([]),
  confidenceSummary: z.string().min(1),
});

export type SynthesisResponse = z.infer<typeof SynthesisResponseSchema>;
