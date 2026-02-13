# ExitClarity — AI Prompts Reference

## Architecture

Every AI call follows the same pattern:

```
System Message = MASTER_PROMPT + Stage-Specific Prompt
User Message   = Company context (built by prompt builder functions)
```

### Files

| File | Role |
|------|------|
| `lib/prompts/index.ts` | Master prompt + all 5 stage prompt constants + `buildSystemPrompt()` helper |
| `lib/ai-prompts.ts` | Builder functions that inject company-specific data into user messages |
| `lib/ai-service.ts` | AI generation functions that orchestrate calls and parse responses |
| `lib/prompts/legacy/ma-system-prompt-v1.txt` | Archived v1 monolithic prompt (reference only, not imported) |

---

## Master Prompt (~830 words)

**Constant:** `MASTER_PROMPT` in `lib/prompts/index.ts`

Sent on every AI call. Defines:
- **Role:** Senior M&A advisor (200+ deals, $3M-$100M range, buy-side and sell-side experience)
- **Writing style:** Direct, specific, no filler. Every sentence carries information. Take positions. Be honest over flattering.
- **Guardrails:** No hallucinated valuations, no invented deal precedents, no promises, no legal/tax advice. Never regurgitate intake. Passes the "genericism test" — output must be specific to the founder's actual business.

---

## Stage Prompts

### Stage 2: Buyer Categories (~2,800 words)

**Constant:** `STAGE_2_BUYER_CATEGORIES_PROMPT`
**Triggered by:** `POST /api/intake/process`
**Builder:** `buildBuyerCategoriesPrompt()` in `ai-prompts.ts`
**Service function:** `generateBuyerCategoriesWithAI()` in `ai-service.ts`

**Purpose:** Identify WHO would acquire this company and WHY.

**Sections:**
1. Buyer Logic Principles — 3 layers: what value, what urgency, what deal logic
2. Reference Patterns — 7 common buyer archetypes as reasoning starting points
3. Buyer Universe Mapping — Value chain analysis (upstream, downstream, parallel, platform)
4. Specificity Mandate — Use founder's industry language, go beyond templates
5. Signals That Shape the Universe — Revenue profile, scale, growth, concentration, team, IP, geography
6. Founder's Input as Signal — Read between the lines on timeline, preferences, energy
7. Reasoning Transparency — Show reasoning for each category
8. Example Buyer Credibility — High/medium/low confidence hierarchy
9. Fit Score Calibration — 50-90 scale with acquisition conflict adjustments
10. Output Schema — Category name, strategic logic, fit score, examples, strengths, gaps
11. Quality Gate — Recognition test, one-sentence test, credibility check

**Output:** 5-6 `BuyerCategory` records with structured metadata.

---

### Stage 3A: Prep Roadmap (~1,600 words)

**Constant:** `STAGE_3A_PREP_PROMPT`
**Triggered by:** `GET /api/universe/[categoryId]` (first access, parallel with 3B)
**Builder:** `buildPrepRoadmapPrompt()` in `ai-prompts.ts`
**Service function:** `generatePrepRoadmapWithAI()` in `ai-service.ts`

**Purpose:** Prepare the founder for conversations with a specific buyer type.

**Sections:**
1. Founder Dependency Framework — Types of dependency and deal implications
2. Diligence Anticipation Model — What strategic vs PE vs smaller buyers evaluate
3. Reasoning Chain — Gap/strength/table-stakes classification
4. Output Schema — Improve, Why It Matters, Target Good, Target Minimum Viable, Current State, Type, Priority
5. Prioritization Logic — High/medium by timeline (max 7 items per category)
6. Quality Gate — Tied to buyer, has targets, achievable in timeline

**Output:** JSON array of prep items stored in `CategoryDeepDive.prepRoadmap`.

---

### Stage 3B: Deal Structure Coaching (~3,400 words)

**Constant:** `STAGE_3B_DEAL_PROMPT`
**Triggered by:** `GET /api/universe/[categoryId]` (first access, parallel with 3A)
**Builder:** `buildDealStructureCoachingPrompt()` in `ai-prompts.ts`
**Service function:** `generateDealStructureCoachingWithAI()` in `ai-service.ts`

**Purpose:** Tell founders what deal structure to expect and how to navigate it.

**Sections:**
1. Deal Structure Heuristics — Upfront cash, earnout, equity rollover, seller note, employment, escrow
2. Structure by Buyer Type — How strategic, PE platform, PE bolt-on, search fund, competitor each structure deals
3. Founder Situation → Structure Logic — Read between lines on burnout, timeline pressure, co-founder dynamics
4. Tension Detection — Mismatches between founder wants and deal realities
5. Making Tensions Personal — Connect multiple signals into single insights ("mind-reading")
6. Negotiation Leverage Framework — What creates/erodes leverage, building leverage during process
7. Output Schema — Structure mix, tensions (ranked), leverage position, tradeoffs
8. Quality Gate — Grounded in buyer type, realistic ranges, honest leverage assessment

**Output:** JSON object stored in `CategoryDeepDive.dealStructure`.

---

### Buyer Thesis (generated alongside 3A/3B)

**Builder:** `buildBuyerThesisPrompt()` in `ai-prompts.ts`
**Service function:** `generateBuyerThesisWithAI()` in `ai-service.ts`

**Purpose:** Narrative explaining why this buyer type would acquire this company.

**Output:** Markdown text stored in `CategoryDeepDive.buyerThesis`.

---

### Stage 4A: Per-Category Deep Dive (~550 words)

**Constant:** `STAGE_4A_VALUE_PROMPT`
**Triggered by:** `POST /api/memo/generate`
**Builder:** `buildCoreValueDriversPrompt()` in `ai-prompts.ts`

**Purpose:** Assembly prompt — pulls from Stage 2 and 3 outputs into a focused working document for one buyer category.

**Key rule:** This is an assembly task, not a reasoning task. No re-scoring, no new information. Consistency with prior stages is mandatory.

---

### Stage 4B: Decision Memo (~750 words)

**Constant:** `STAGE_4B_MARKET_PROMPT`
**Triggered by:** `POST /api/memo/generate`
**Builder:** `buildDecisionMemoPrompt()` in `ai-prompts.ts`
**Service function:** `generateDecisionMemoWithAI()` in `ai-service.ts`

**Purpose:** Board-ready document comparing 2-3 buyer categories for stakeholder alignment.

**Document structure:**
1. Cover page with executive summary
2. Buyer categories under consideration (comparison table)
3. What You Get vs. What You Give Up (per category)
4. Tradeoff matrix (if you prioritize X, best path is Y)
5. Key tensions to resolve
6. Recommendation (clear winner / conditional / values decision)
7. Next steps

**Key rule:** Must stand alone without the tool. Designed to be printed and shared with board members.

**Output:** Structured JSON stored in `Memo.narrativeText` and `Memo.buyerMapData`.

---

## Prompt Evolution

| Version | Status | Notes |
|---------|--------|-------|
| v1 (monolithic) | Archived in `lib/prompts/legacy/` | Single large system prompt for all stages |
| v2 (current) | Active | Master + stage architecture. Stage 1 (Rationale) removed — absorbed into Stage 3B. |
