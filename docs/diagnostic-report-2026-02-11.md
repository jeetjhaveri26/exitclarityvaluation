# ExitClarity AI Output Diagnostic Report

**Date:** 2026-02-11
**Issue:** AI outputs are generic filler and verbatim intake concatenation instead of rich, specific M&A analysis.

---

## 1. Prompt Loading

### Which prompt files are loaded for each stage?

All prompts are inline TypeScript strings in a single file. There are **no `-final.md` versions**.

| Stage | System Prompt Source | User Prompt Builder |
|-------|---------------------|-------------------|
| Stage 2 (Buyer Categories) | `MASTER_PROMPT` + `STAGE_2_BUYER_CATEGORIES_PROMPT` | `buildBuyerCategoriesPrompt()` |
| Stage 3A (Prep Roadmap) | `MASTER_PROMPT` + `STAGE_3A_PREP_PROMPT` | `buildPrepRoadmapPrompt()` |
| Stage 3B (Deal Structure) | `MASTER_PROMPT` + `STAGE_3B_DEAL_PROMPT` | `buildDealStructureCoachingPrompt()` |
| Stage 4A (Deep Dive) | `MASTER_PROMPT` + `STAGE_4A_VALUE_PROMPT` | `buildCoreValueDriversPrompt()` |
| Stage 4B (Decision Memo) | `MASTER_PROMPT` + `STAGE_4B_MARKET_PROMPT` | `buildDecisionMemoPrompt()` |

### File paths

| File | Role |
|------|------|
| `lib/prompts/index.ts` | All stage prompt constants + `MASTER_PROMPT` + `buildSystemPrompt()` |
| `lib/ai-prompts.ts` | All `build*Prompt()` user prompt builders + context helpers |
| `lib/ai-service.ts` | All `generate*WithAI()` functions that compose system+user and call API |

### Approximate token counts

| Prompt | ~Words | ~Tokens |
|--------|--------|---------|
| `MASTER_PROMPT` | 830 | ~1,100 |
| `STAGE_2_BUYER_CATEGORIES_PROMPT` | 2,800 | ~3,700 |
| `STAGE_3A_PREP_PROMPT` | 1,600 | ~2,100 |
| `STAGE_3B_DEAL_PROMPT` | 3,400 | ~4,500 |
| `STAGE_4A_VALUE_PROMPT` | 550 | ~730 |
| `STAGE_4B_MARKET_PROMPT` | 750 | ~1,000 |

---

## 2. API Calls

### Stage 2 (Buyer Categories) — exact call chain

```
POST /api/intake/process
  → shouldUseAI() checks env vars
  → generateBuyerCategoriesWithAI(companyName, intakeContext)
    → userPrompt = buildBuyerCategoriesPrompt(companyName, ctx)
    → systemPrompt = buildSystemPrompt(STAGE_2_BUYER_CATEGORIES_PROMPT)
                    = MASTER_PROMPT + "\n\n" + STAGE_2_BUYER_CATEGORIES_PROMPT
    → callAnthropicAPI(systemPrompt, userPrompt, 4000)
```

**Confirmed:** System prompt is `MASTER_PROMPT + "\n\n" + STAGE_2_BUYER_CATEGORIES_PROMPT`.

### Model and settings

| Setting | Value | Location |
|---------|-------|----------|
| Model | `claude-opus-4-20250514` | `lib/ai-service.ts:196` |
| Default max_tokens | `4000` | `lib/ai-service.ts:171` |
| Decision Memo max_tokens | `6000` | `lib/ai-service.ts:622` |
| Timeout | `55000ms` | `lib/ai-service.ts:186` |
| API endpoint | `https://api.anthropic.com/v1/messages` | Direct `fetch()`, not SDK |

### Environment variables (confirmed set correctly)

```
ANTHROPIC_API_KEY = set ✅
USE_MOCK_AI = "false" ✅
USE_DATABASE = "true" ✅
```

The AI path IS being taken. This is not a fallback issue.

---

## 3. Response Handling

### Raw response extraction

```typescript
// lib/ai-service.ts:221
return data.content?.[0]?.text || null;
```

No raw response logging exists. The response goes directly to JSON parsing.

### JSON parsing (`parseAIResponse`, lines 237-267)

Three-step fallback:
1. `JSON.parse(response)` — direct parse
2. `response.match(/\{[\s\S]*\}/)` — regex extract JSON object
3. `response.match(/\[[\s\S]*\]/)` — regex extract JSON array
4. Returns `null` → triggers rule-based fallback

### Transform: AI response → database (`transformAICategoriesToDB`, lines 288-317)

| AI Response Field | Database Field | Notes |
|-------------------|---------------|-------|
| `name` | `name` | Direct |
| `strategicLogic` | `description` | Renamed |
| `fitScore` | `fitScore` | Direct |
| `fitScoreRationale` | `fitReasoning` | Renamed |
| `strengths` | `strengths` | Direct |
| `gaps` | `gaps` | Direct |
| `exampleBuyers[].name` | `exampleBuyers[].name` | Direct |
| `exampleBuyers[].strategicSituation` + `internalChampion` | `exampleBuyers[].rationale` | Concatenated |
| `exampleBuyers[].recentActivity` | `exampleBuyers[].maActivity` | Renamed |

### Fields DROPPED in transform (exist in AI response, never stored)

| Lost Field | Description |
|------------|-------------|
| `businessLineFocus` | Which business lines to emphasize/de-emphasize for this buyer |
| `solvesFounderConstraint` | How this buyer path addresses the founder's primary constraint |
| `realisticVsAspirational` | Whether this category is realistic or aspirational |
| `dealSizeRange` | Expected deal size range for this buyer type |
| `founderFitNote` | Personalized note about founder fit with this buyer type |

### Deal structure transform (`transformAIDealStructureToDB`, route file lines 354-430)

This transform is well-structured and preserves tensions, leverage, structures, and mentor advice. No significant data loss here.

---

## 4. Legacy Code

### Old prompt files still in codebase

| File | Status |
|------|--------|
| `lib/prompts/legacy/ma-system-prompt-v1.txt` | Archived, NOT imported anywhere |

### `MA_SYSTEM_PROMPT` — is the old monolithic prompt still used?

**No.** It's aliased to `MASTER_PROMPT` for backwards compatibility:
```typescript
// lib/ai-prompts.ts:27
export const MA_SYSTEM_PROMPT = MASTER_PROMPT;
```

### Multiple API call functions?

| File | Function | Status |
|------|----------|--------|
| `lib/ai-service.ts` → `callAnthropicAPI()` | Direct `fetch()` to Anthropic API | **ACTIVE — sole implementation** |
| `lib/anthropic.ts` | Uses Anthropic SDK `anthropic.messages.create` | **DEAD CODE — not imported anywhere** |

### Rule-based fallback (`generateBuyerCategories` in `app/api/intake/process/route.ts`, line ~1155)

- Uses intake data + sector keyword matching (insurance, crypto, energy, fintech)
- Sector-specific paths produce **real company names** (Aflac, Swiss Re, Visa, Mastercard, Stem Inc, FIS, Fiserv)
- **Generic fallback** (no sector detected) produces placeholder text: `"Industry platform leaders"`, `"Adjacent SaaS vendors"`, `"Identify through research"`
- This fallback is only reached if AI call fails AND no sector is detected

---

## 5. Data Flow — Where Data Gets Lost or Transformed

### Full trace: Intake → API → Response → State → UI

```
Intake form (6 fields)
  → saved to DB as IntakeResponse[] (questionId → responseText)
  → POST /api/intake/process
    → builds intakeContext = { questionId: responseText }
    → buildBuyerCategoriesPrompt(companyName, intakeContext)
      → context helpers extract fields by questionId
      → 4 helpers return "Not provided" (see Root Cause #1)
    → callAnthropicAPI(systemPrompt, userPrompt)
    → parseAIResponse() extracts JSON
    → transformAICategoriesToDB() maps fields (drops 5 fields)
    → prisma.buyerCategory.createMany()
  → GET /api/universe reads from DB
  → UI renders buyer category cards
```

For deep dives:
```
Click category → GET /api/universe/[categoryId]
  → checks for existing CategoryDeepDive
  → if missing: generates via AI (Stage 3A + 3B in parallel)
    → buyerThesis comes from RULE-BASED generator (see Root Cause #2)
    → prepRoadmap from AI (Stage 3A)
    → dealStructure from AI (Stage 3B)
  → stores in CategoryDeepDive
  → extracts tensions, leverage, structures from dealStructure JSON
  → returns to UI
```

---

## ROOT CAUSES

### 🔴 Root Cause #1: Stale Context Helpers in `ai-prompts.ts`

The intake form was consolidated from many fields to 5 fields, but **4 context helper functions still look for old field IDs that no longer exist**:

| Helper Function | Looks For (OLD IDs) | Should Check (NEW ID) | Returns |
|----------------|--------------------|-----------------------|---------|
| `buildCustomerContext()` | `top-customers`, `target-customers` | `company-description` | **"Not provided"** |
| `buildBuyerContext()` | `potential-acquirers`, `ecosystem-peers`, `warm-buyers`, `inbound-interest` | `why-exit-now` | **"Not provided"** |
| `buildIPContext()` | `ip-and-assets`, `unfair-advantage` | `defensibility` | **"Not provided"** |
| `buildDealConstraintsContext()` | `deal-constraints`, `deal-breakers`, `deal-preferences` | `why-exit-now` | **"Not provided"** |

**Impact:** The user prompt sent to Claude contains these sections as literal `"Not provided"`, depriving the AI of customer data, buyer intelligence, IP details, and deal constraints. The AI still receives `company-description`, `financial-profile`, `geography-and-market`, `defensibility`, and `why-exit-now` via other helpers that ARE correctly mapped — so it's not completely blind, but it's working with incomplete structured context.

**File:** `lib/ai-prompts.ts`, lines 67-270

### 🟡 Root Cause #2: Deep Dive Buyer Thesis Always Rule-Based

In `app/api/universe/[categoryId]/route.ts` (lines 101-120), even when AI is enabled:

```typescript
// ALWAYS generates rule-based content first
const baseContent = generateContextualDeepDive(...);

generatedContent = {
  ...baseContent,                     // ← buyerThesis from rule-based
  prepRoadmap: aiRoadmap ? ...,       // ← Only these two are AI
  dealStructure: aiDealStructure ? ...,
};
```

The `buyerThesis` and `recentDeals` fields **always** come from the rule-based `generateContextualDeepDive()` function. Only `prepRoadmap` and `dealStructure` get AI-generated content.

### 🟡 Root Cause #3: Stage 4A Prompt Exists But Is Never Called

`STAGE_4A_VALUE_PROMPT` exists in `lib/prompts/index.ts` (line 1100) and `generateCoreValueDriversWithAI()` exists in `lib/ai-service.ts` (line 521), but the deep dive route (`/api/universe/[categoryId]`) **never calls it**. The deep dive only calls Stage 3A (prep) and Stage 3B (deal structure).

The full category value analysis that Stage 4A was designed to produce is never generated.

### 🟡 Root Cause #4: Transform Drops Rich AI Fields

`transformAICategoriesToDB()` discards 5 fields from the Stage 2 AI response:
- `businessLineFocus` — which lines to emphasize/de-emphasize per buyer
- `solvesFounderConstraint` — how the path addresses founder's constraint
- `realisticVsAspirational` — whether the category is realistic
- `dealSizeRange` — expected deal size range
- `founderFitNote` — personalized founder fit assessment

These would add significant specificity to the buyer category cards but are lost before database storage.

---

## Summary

| Issue | Severity | File | Lines |
|-------|----------|------|-------|
| 4 context helpers return "Not provided" for real intake data | 🔴 High | `lib/ai-prompts.ts` | 67-270 |
| `buyerThesis` always from rule-based generator, never AI | 🟡 Medium | `app/api/universe/[categoryId]/route.ts` | 101-120 |
| Stage 4A value driver prompt exists but is never invoked | 🟡 Medium | `lib/ai-service.ts` | 521 |
| Transform drops 5 rich AI-generated fields | 🟡 Medium | `lib/ai-service.ts` | 288-317 |
| Dead code: `lib/anthropic.ts` (unused SDK wrapper) | 🟢 Low | `lib/anthropic.ts` | entire file |
| Generic rule-based fallback for unknown sectors | 🟢 Low | `app/api/intake/process/route.ts` | 1341-1387 |
