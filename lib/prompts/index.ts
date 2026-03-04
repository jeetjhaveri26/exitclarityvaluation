// =============================================================================
// EXIT CLARITY PROMPT ARCHITECTURE
// =============================================================================
//
// Architecture:
//   API Call = MASTER_PROMPT + Stage-Specific Prompt
//
// The Master Prompt (~830 words) is sent on EVERY AI call.
// Stage-specific prompts are appended based on which generation is running.
//
// Stage Map:
//   Stage 2 (Buyer Categories): MASTER_PROMPT + STAGE_2_BUYER_CATEGORIES_PROMPT
//   Stage 3A (Prep Roadmap):    MASTER_PROMPT + STAGE_3A_PREP_PROMPT
//   Stage 3B (Deal Structure):  MASTER_PROMPT + STAGE_3B_DEAL_PROMPT
//   Stage 4A (Value Drivers):   MASTER_PROMPT + STAGE_4A_VALUE_PROMPT
//   Stage 4B (Decision Memo):   MASTER_PROMPT + STAGE_4B_MARKET_PROMPT
//
// Each prompt lives in its own file under lib/prompts/.
// Output schemas live in lib/schemas/.
// =============================================================================

// Re-export all prompts from their individual files
export { MASTER_PROMPT } from "./master";
export { STAGE_2_BUYER_CATEGORIES_PROMPT } from "./buyer-categories";
export { STAGE_3A_PREP_PROMPT } from "./prep-roadmap";
export { STAGE_3B_DEAL_PROMPT } from "./deal-structure";
export { STAGE_4A_VALUE_PROMPT } from "./category-deep-dive";
export { STAGE_4B_MARKET_PROMPT } from "./exit-decision-memo";
export { VALUATION_EXTRACTION_PROMPT } from "./valuation-extraction";
export { VALUATION_ASSUMPTIONS_PROMPT } from "./valuation-assumptions";

// Internal import for buildSystemPrompt
import { MASTER_PROMPT } from "./master";
import { toPromptInstruction } from "../schemas";

// =============================================================================
// HELPER: Combine Master + Stage Prompt
// =============================================================================

/**
 * Combines MASTER_PROMPT + stage prompt, optionally injecting a response schema
 * to replace the {{RESPONSE_SCHEMA}} placeholder in the stage prompt.
 *
 * @param stagePrompt - The stage-specific prompt text
 * @param schema      - Optional JSON example object; if provided, its formatted
 *                      representation replaces {{RESPONSE_SCHEMA}} in the prompt
 */
export function buildSystemPrompt(
  stagePrompt: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema?: Record<string, any>
): string {
  let resolvedPrompt = stagePrompt;
  if (schema) {
    resolvedPrompt = resolvedPrompt.replace(
      "{{RESPONSE_SCHEMA}}",
      toPromptInstruction(schema)
    );
  }
  return MASTER_PROMPT + "\n\n" + resolvedPrompt;
}

// =============================================================================
// =============================================================================
