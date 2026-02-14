// =============================================================================
// AI RESPONSE SCHEMAS — Central Registry
// =============================================================================
//
// These are plain JSON example objects that define the expected shape of each
// stage's AI response. They serve two purposes:
//
//   1. Prompt injection  — toPromptInstruction(schema) wraps the JSON example
//      in instructions telling the AI to respond in that exact shape.
//   2. Single source of truth — one file per stage, not duplicated in prompts.
//
// Naming convention:
//   Schema files are named after business concepts, not stage numbers.
//   Stage mapping is maintained in STAGE_SCHEMA_MAP below.
// =============================================================================

// Re-export all schemas
export { BuyerUniverseResponseSchema } from "./buyer-universe";
export { PrepRoadmapResponseSchema } from "./prep-roadmap";
export { DealStructureCoachingResponseSchema } from "./deal-structure-coaching";
export { CategoryDeepDiveResponseSchema } from "./category-deep-dive";
export { ExitDecisionMemoResponseSchema } from "./exit-decision-memo";

// Re-import for the map
import { BuyerUniverseResponseSchema } from "./buyer-universe";
import { PrepRoadmapResponseSchema } from "./prep-roadmap";
import { DealStructureCoachingResponseSchema } from "./deal-structure-coaching";
import { CategoryDeepDiveResponseSchema } from "./category-deep-dive";
import { ExitDecisionMemoResponseSchema } from "./exit-decision-memo";

// =============================================================================
// STAGE → SCHEMA MAP
// =============================================================================

export const STAGE_SCHEMA_MAP = {
  "stage-2": {
    label: "Buyer Universe",
    schema: BuyerUniverseResponseSchema,
  },
  "stage-3a": {
    label: "Prep Roadmap",
    schema: PrepRoadmapResponseSchema,
  },
  "stage-3b": {
    label: "Deal Structure Coaching",
    schema: DealStructureCoachingResponseSchema,
  },
  "stage-4a": {
    label: "Category Deep Dive",
    schema: CategoryDeepDiveResponseSchema,
  },
  "stage-4b": {
    label: "Exit Decision Memo",
    schema: ExitDecisionMemoResponseSchema,
  },
} as const;

export type StageId = keyof typeof STAGE_SCHEMA_MAP;

// =============================================================================
// PROMPT INSTRUCTION GENERATOR
// =============================================================================

/**
 * Converts a plain JSON example object into a prompt-ready instruction block.
 *
 * Usage in buildSystemPrompt():
 *   buildSystemPrompt(STAGE_2_PROMPT, BuyerUniverseResponseSchema)
 *
 * This replaces the hand-written JSON examples that were previously
 * copy-pasted into each stage prompt.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toPromptInstruction(schema: Record<string, any>): string {
  return [
    "You MUST respond with ONLY a valid JSON object matching this schema. No markdown, no prose, no explanation outside the JSON.",
    "",
    "```json",
    JSON.stringify(schema, null, 2),
    "```",
    "",
    "Respond with ONLY the JSON. No markdown fences, no prose before or after.",
  ].join("\n");
}
