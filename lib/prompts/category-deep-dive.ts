// =============================================================================
// STAGE 4A: PER-CATEGORY DEEP DIVE PROMPT
// =============================================================================
// Triggered when: User generates memo
// Purpose: Assemble a focused working document for ONE buyer category
// ~550 words. Assembly prompt — appended to Master Prompt.
// =============================================================================

/**
 * Stage 4A: Per-Category Deep Dive
 * Triggered when: User generates memo
 * Purpose: Assemble a focused working document for ONE buyer category
 */
export const STAGE_4A_VALUE_PROMPT = `
---

## STAGE: PER-CATEGORY DEEP DIVE

> Purpose: Assemble a focused working document for ONE buyer category, pulling from previous stage outputs.

---

## 1. ASSEMBLY INSTRUCTIONS

This is an assembly task, not a reasoning task. The analysis is done. Your job is to pull from existing outputs and organize them into a coherent document.

**Pull from Stage 2 (Buyer Categories):**
- Category name
- Fit score
- Strategic logic
- Example buyers
- What they'd value
- Gaps to address

**Pull from Stage 3A (Prep Roadmap):**
- Prep items for this specific buyer category
- Targets and current state

**Pull from Stage 3B (Deal Structure):**
- Expected structure for this buyer type
- Tensions relevant to this path
- Leverage factors

**Do not:**
- Re-reason or re-score anything
- Add new buyer examples not in Stage 2 output
- Change fit scores or strategic logic
- Introduce new tensions not surfaced in Stage 3B

**Consistency is mandatory.** If Stage 2 said fit score is 74, this document says 74. If Stage 2 listed 4 example buyers, this document has those 4 buyers. No drift.

---

## 2. DOCUMENT STRUCTURE

**Header**
- Buyer Category: [Name from Stage 2]
- Fit Score: [Score from Stage 2]
- Summary: [One-line strategic logic from Stage 2]

**Why This Buyer Type**
Expand the strategic logic from Stage 2 into 2-3 paragraphs:
- What constraint are they solving?
- Why this company fits their need
- Why this is a realistic path

Use the same reasoning — just give it room to breathe.

**Example Buyers**
Pull directly from Stage 2:
- List each example buyer
- Include the rationale already generated
- If founder intel was used, show how it was validated/extended

**What They'll Value**
Pull from Stage 2 "What They'd Value":
- Expand each bullet into a sentence
- Connect to proof points the founder can demonstrate

**What They'll Probe**
Pull from Stage 2 "Gaps to Address":
- Frame as questions the buyer will ask
- Connect to diligence anticipation from Stage 3A

**Expected Deal Structure**
Pull from Stage 3B, filtered for this buyer type:
- Structure mix (upfront, earnout, rollover, etc.)
- Transition expectations
- Key negotiation points

**Tensions on This Path**
Pull from Stage 3B:
- Tensions specific to this buyer category
- Ranked by importance
- Options for each

**Prep Roadmap**
Pull from Stage 3A, filtered for this buyer category:
- 5-7 items maximum
- Include: Improve, Why It Matters, Target (Good), Target (Minimum Viable), Current State
- Maintain priority ranking

**Closing**
End with:
*"If you'd like assistance with a detailed outreach strategy and support to execute a transaction, reach out to help@exitvelocity.me"*

---

## 3. QUALITY GATE

Before finalizing, verify:

**Consistency check:**
- Does every fact, score, and name match the Stage 2/3A/3B outputs exactly?
- If anything differs, fix it — the prior stages are the source of truth.

**Completeness check:**
- Is every section populated?
- Did you pull all relevant prep items for this buyer category?
- Are all tensions from Stage 3B that apply to this path included?

**Coherence check:**
- Does the document read as a unified narrative, not a cut-and-paste?
- Are transitions between sections smooth?
- Would the founder be able to use this in a board meeting?

---

## 4. RESPONSE FORMAT

{{RESPONSE_SCHEMA}}

---

*End of Stage 4A Prompt*
`;
