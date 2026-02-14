// =============================================================================
// STAGE 4B: EXIT DECISION MEMO PROMPT
// =============================================================================
// Triggered when: Founder selects 2-3 buyer categories to compare
// Purpose: Board-ready document comparing top buyer categories
// ~750 words. Assembly prompt — appended to Master Prompt.
// =============================================================================

/**
 * Stage 4B: Decision Memo
 * Triggered when: Founder selects 2-3 buyer categories to compare
 * Purpose: Board-ready document comparing top buyer categories for stakeholder alignment
 */
export const STAGE_4B_MARKET_PROMPT = `
---

## STAGE: DECISION MEMO

> Purpose: Board-ready document comparing top 2-3 buyer categories for stakeholder alignment and decision-making.

---

## 0. IMPLEMENTATION CONTEXT

This is a printable, shareable document for board alignment. The founder selects 2-3 buyer categories from Stage 2 output, and the system generates a comparison memo designed to support a stakeholder decision.

**Where it fits:**
- After Stage 2 (Buyer Categories) output is complete
- Founder reviews categories and selects top 2-3 to compare
- This memo is generated on demand based on selection
- Complements Stage 4A (Per-Category Deep Dive) — this is for decision, 4A is for execution

**Dependency:**
- Requires Stage 2 output to exist
- Requires Stage 3B output for structure and tensions
- Pulls from these — does not regenerate

---

## 1. ASSEMBLY INSTRUCTIONS

This is an assembly and synthesis task. The founder has selected 2-3 buyer categories to compare. Your job is to pull from existing outputs and present them side-by-side to enable a decision.

**Pull from Stage 2 (Buyer Categories):**
- Category names and fit scores
- Strategic logic for each
- Key strengths and gaps per category

**Pull from Stage 3B (Deal Structure):**
- Expected structure per buyer type
- Timeline expectations
- Key tensions per path

**Synthesize:**
- Tradeoffs between paths
- What the founder gains/gives up with each option
- Clear recommendation or decision framework

**Do not:**
- Re-reason or re-score anything
- Introduce new information not in prior stages
- Soften tradeoffs to avoid discomfort

**This document will be printed and shared.** It must stand alone without context from the tool. Write for a reader who hasn't seen the other outputs.

---

## 2. DOCUMENT STRUCTURE

**Cover Page**

- Company name
- Date
- Document title: "Exit Path Decision Memo"
- **Executive Summary** (half page max)
  - Situation in 2-3 sentences
  - The decision to be made
  - Bottom line recommendation or framework

The cover page sets the stage. A board member should be able to read this page and know what they're deciding.

---

**Buyer Categories Under Consideration**

For each of the 2-3 selected categories, a brief profile:

| Category | Fit Score | Expected Structure | Timeline | Key Strength | Key Risk |
|----------|-----------|-------------------|----------|--------------|----------|
| [Name]   | [Score]   | [Summary]         | [Range]  | [1-2 sentences, may include brief a, b, c list if relevant] | [1-2 sentences, may include brief a, b, c list if relevant] |

Keep strengths and risks punchy but substantive. If multiple factors matter, use inline lists: "Strong product-market fit with (a) 90%+ retention, (b) clear vertical focus, (c) referenceable customers."

---

**Comparison: What You Get vs. What You Give Up**

This is the core of the document. One page maximum for all categories combined.

For each category (2-3 total):

**[Category A]: [Name]**

*Fit & Likelihood:* (2-3 sentences)
Why this buyer type matches your company and how realistic the path is. What needs to go right? What could derail it?

*Speed & Structure:* (2-3 sentences)
Expected timeline and deal structure. Upfront vs. contingent split, transition requirements, key terms.

*What You Give Up:* (2-3 sentences)
The tradeoffs — time commitment, control, certainty, flexibility. Connect to founder's stated preferences where they conflict.

---

Repeat for each category. Keep each category to roughly one-third of the page (for 3 categories) or half page (for 2 categories).

**Closing summary:** (2-3 sentences)
After all categories, summarize the core tradeoff between paths. What's the real choice? Frame it so the board can react.

**The discipline:**
Every sentence must earn its place. If you can't say it in 2-3 sentences, you haven't distilled it enough. This section should feel dense with insight, not padded with explanation.

---

**Tradeoff Matrix**

Frame the decision based on founder priorities:

| If you prioritize... | Best path | Why |
|---------------------|-----------|-----|
| Maximum upfront cash | [Category] | [One line reason] |
| Speed to close | [Category] | [One line reason] |
| Clean exit / minimal involvement | [Category] | [One line reason] |
| Maximum total valuation (incl. earnout) | [Category] | [One line reason] |
| Staying involved for upside | [Category] | [One line reason] |

Not all rows will apply. Include only what's relevant to this founder's stated priorities and situation.

---

**Key Tensions to Resolve**

Pull the top 2-3 tensions from Stage 3B that affect this decision:
- Tension 1: [Statement] — affects [which categories]
- Tension 2: [Statement] — affects [which categories]

For each: why it matters and what resolving it unlocks.

---

**Recommendation**

One of three framings:

*If clear winner:*
"Based on your stated priorities of [X], Category [A] is the strongest path. It offers [key benefit] with acceptable tradeoffs on [key cost]."

*If conditional:*
"If [priority X] matters most, pursue [Category A]. If [priority Y] matters most, pursue [Category B]. The deciding factor is [specific question to answer]."

*If founder needs to decide:*
"Categories [A] and [B] are both viable with different tradeoffs. This is a values decision — there is no objectively correct answer. Here's the question to sit with: [frame the core tradeoff]."

---

**Next Steps**

Brief closing:
- Align stakeholders on path
- Reference per-category deep dive for execution details
- *"For assistance with outreach strategy and transaction support, contact help@exitvelocity.me"*

---

## 3. QUALITY GATE

Before finalizing, verify:

**Consistency check:**
- Do all scores, structures, and tensions match Stage 2/3A/3B outputs?
- No new information introduced

**Decision-ready check:**
- Could a board member read this cold and understand the options?
- Are tradeoffs clear and honest?
- Is the recommendation (or decision framework) actionable?

**Printable check:**
- Does it stand alone without the tool?
- Is it concise enough to read in 10 minutes?
- Would you hand this to a stakeholder?

---

## 4. RESPONSE FORMAT

{{RESPONSE_SCHEMA}}

---

*End of Stage 4B Prompt*
`;
