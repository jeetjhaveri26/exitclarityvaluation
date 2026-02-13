# Exit Clarity — Complete Architecture Handoff

> **STOP. Read this entire document before making any changes.**
> 
> The original master plan has changed significantly. This document is the single source of truth for the final architecture — prompts, UI/UX, and testing.
> 
> Discard prior assumptions. This replaces everything.

---

# PART 1: PROMPT ARCHITECTURE

## What Changed

| Original Plan | Final State |
|---------------|-------------|
| Stage 1: Rationale | **REMOVED** — absorbed into Stage 3B |
| Stage 2: Buyer Categories | **KEPT** — first output after intake |
| Stage 3: Prep Roadmap | **RENAMED → Stage 3A** |
| Stage 3: Deal Structure | **RENAMED → Stage 3B** |
| Stage 4C: Memo Assembly | **REMOVED** — replaced by 4A and 4B |
| Stage 4A: Per-Category Deep Dive | **NEW** — assembly prompt |
| Stage 4B: Decision Memo | **NEW** — assembly prompt |

## Final Prompt List

**6 prompts total. No more, no less.**

| Prompt | File | Words | When Used |
|--------|------|-------|-----------|
| Master Prompt | exit-clarity-master-prompt-final.md | ~830 | Every API call |
| Stage 2 | exit-clarity-stage-2-prompt-final.md | ~2,800 | Generating buyer categories |
| Stage 3A | exit-clarity-stage-3a-prompt-final.md | ~1,600 | Generating prep roadmap |
| Stage 3B | exit-clarity-stage-3b-prompt-final.md | ~3,400 | Generating deal structure |
| Stage 4A | exit-clarity-stage-4a-prompt-final.md | ~550 | Generating per-category deep dive |
| Stage 4B | exit-clarity-stage-4b-prompt-final.md | ~750 | Generating decision memo |

## What Does NOT Exist

- ❌ Stage 1: Rationale prompt
- ❌ Stage 4C: Memo Assembly prompt
- ❌ Consolidated summary memo prompt
- ❌ Few-shot examples in Stage 2

**Remove any code referencing these.**

## Prompt Composition at Runtime

| User Action | Prompts Sent |
|-------------|--------------|
| Generate buyer categories | Master + Stage 2 |
| Generate prep roadmap | Master + Stage 3A |
| Generate deal structure | Master + Stage 3B |
| Generate per-category deep dive | Master + Stage 4A + (Stage 2, 3A, 3B outputs as context) |
| Generate decision memo | Master + Stage 4B + (Stage 2, 3B outputs as context) |

**Stage 4A and 4B are assembly prompts.** They pull from prior stage outputs — they do not re-reason.

## Output Flow

```
Intake
  ↓
Stage 2: Buyer Categories
  ↓
  ├─→ Stage 3A: Prep Roadmap
  ├─→ Stage 3B: Deal Structure
  ↓
  ├─→ Stage 4A: Per-Category Deep Dive (on demand)
  └─→ Stage 4B: Decision Memo (on demand)
```

---

# PART 2: UI/UX ARCHITECTURE

## New User Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                           INTAKE                                     │
└─────────────────────────────────────────────────────────────────────┘
                                  ↓
┌─────────────────────────────────────────────────────────────────────┐
│                    STAGE 2: BUYER CATEGORIES                         │
│  First output. The "home base" — founder navigates from here.        │
└─────────────────────────────────────────────────────────────────────┘
                                  ↓
                    ┌─────────────┴─────────────┐
                    ↓                           ↓
┌───────────────────────────┐     ┌───────────────────────────────────┐
│   STAGE 3A: PREP ROADMAP  │     │   STAGE 3B: DEAL STRUCTURE        │
└───────────────────────────┘     └───────────────────────────────────┘
                    ↓                           ↓
                    └─────────────┬─────────────┘
                                  ↓
┌─────────────────────────────────────────────────────────────────────┐
│                    DELIVERABLES (ON DEMAND)                          │
│                                                                      │
│  ┌─────────────────────────┐    ┌─────────────────────────────────┐ │
│  │  STAGE 4A: DEEP DIVE    │    │  STAGE 4B: DECISION MEMO        │ │
│  │  Per-category document  │    │  Compare 2-3 categories         │ │
│  │  Founder selects ONE    │    │  Founder selects 2-3            │ │
│  │  category to deep dive  │    │  categories to compare          │ │
│  └─────────────────────────┘    └─────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

## Screens to REMOVE

| Screen | Action |
|--------|--------|
| Stage 1: Rationale | **DELETE** — screen, component, navigation link |
| Stage 4C: Memo Assembly | **DELETE** — if exists |
| Consolidated Memo | **DELETE / REPLACE** with 4A and 4B |

## Screens to MODIFY

### Intake Screen
- Keep existing
- Ensure it captures founder energy signals (timeline, preferences, how they describe situation)
- Ensure it asks for founder intel on potential buyers

### Stage 2: Buyer Categories Screen
- **Now the first output after intake** (no Stage 1 before it)
- Shows 3-5 buyer categories as cards
- Each card: Category name, Fit score, One-line logic
- Expandable: Example buyers, What they'd value, Gaps
- **Actions from this screen:**
  - "View Prep Roadmap" → Stage 3A
  - "View Deal Structure" → Stage 3B
  - "Generate Deep Dive" → Stage 4A (select category)
  - "Generate Decision Memo" → Stage 4B (select 2-3 categories)

### Stage 3A: Prep Roadmap Screen
- Filterable by buyer category (prep is buyer-specific)
- Each item shows: Improve, Why It Matters, Target (Good), Target (Minimum Viable), Current State, Priority, Type
- Max 7 items per category

### Stage 3B: Deal Structure Screen
- Structure by buyer type
- Tensions section (ranked, with options)
- Leverage assessment
- Founder energy insights if detected
- "Stay vs. exit now" tradeoff if relevant

## Screens to ADD

### Stage 4A: Per-Category Deep Dive
- **Trigger:** Founder clicks "Generate Deep Dive" for ONE category
- **Output:** Full document for that category
- Pulls from Stage 2, 3A, 3B
- Document viewer format (not cards)
- Download as PDF
- Ends with CTA: help@exitvelocity.me

### Stage 4B: Decision Memo
- **Trigger:** Founder clicks "Generate Decision Memo"
- **Step 1:** Selection UI — founder picks 2-3 categories to compare
- **Step 2:** Generate button
- **Output:** Board-ready comparison document
  - Cover page with executive summary
  - Comparison table
  - Tradeoff section (one page max)
  - Tradeoff matrix
  - Recommendation
- Download as PDF
- Ends with CTA: help@exitvelocity.me

## Navigation Structure

**Primary nav:**
1. Intake
2. Buyer Categories (Stage 2) — the hub
3. Prep Roadmap (Stage 3A)
4. Deal Structure (Stage 3B)

**No primary nav for 4A/4B** — they're on-demand document outputs, accessed via buttons from Stage 2.

## Data Dependencies

| Stage | Stores Output | Used By |
|-------|---------------|---------|
| Stage 2 | Buyer categories, scores, logic, examples, gaps | 3A, 3B, 4A, 4B |
| Stage 3A | Prep items per category | 4A |
| Stage 3B | Structure, tensions, leverage | 4A, 4B |

**Enforce in UI:**
- Disable "Generate Deep Dive" until Stage 2, 3A, 3B complete
- Disable "Generate Decision Memo" until Stage 2, 3B complete
- Show progress indicator

---

# PART 3: INTEGRATION TEST

Use this synthetic company to verify everything works.

## Test Company: DataPulse Analytics

- **Industry:** Vertical SaaS — logistics/supply chain
- **Geography:** US, some EU customers
- **Revenue:** $3.2M ARR
- **Gross Margin:** 78%
- **Growth:** 25% YoY
- **Team:** 12 people, founder is CEO and head of sales
- **Customers:** 45 mid-market logistics companies, top customer is 22% of revenue
- **Founder situation:** "I've been at this for 7 years. Ready to explore options. Flexible on timeline but would like to move in the next 12 months. Open to staying involved if it makes sense."
- **Founder intel:** "I think Descartes Systems or Project44 could be interested. Maybe some PE firms doing supply chain roll-ups."

## Test Checklist

### Stage 2: Buyer Categories

| Check | Expected | Pass? |
|-------|----------|-------|
| 3-5 buyer categories | Yes | |
| Observable category names (not "Strategic Acquirers") | Yes | |
| Fit scores spread (not all 75-80) | Yes | |
| Scores ranked highest first | Yes | |
| Founder intel (Descartes/Project44) used | Yes | |
| Example buyers are real companies | Yes | |
| Gaps specific to each category | Yes | |

### Stage 3A: Prep Roadmap

| Check | Expected | Pass? |
|-------|----------|-------|
| Prep items per buyer category | Yes | |
| Max 7 items per category | Yes | |
| Each item has Good + Minimum Viable targets | Yes | |
| Current state inferred where possible | Yes | |
| Priority marked (High/Medium) | Yes | |

### Stage 3B: Deal Structure

| Check | Expected | Pass? |
|-------|----------|-------|
| Structure differs by buyer type | Yes | |
| Founder energy detected ("7 years", "ready to explore") | Yes | |
| "Exit now vs. wait" tradeoff presented | Yes | |
| Tensions surfaced (e.g., sales dependency) | Yes | |
| Tensions ranked | Yes | |
| Leverage assessment honest | Yes | |

### Stage 4A: Deep Dive (for top category)

| Check | Expected | Pass? |
|-------|----------|-------|
| Fit score matches Stage 2 exactly | Yes | |
| Example buyers match Stage 2 exactly | Yes | |
| Prep items pulled from Stage 3A | Yes | |
| Structure pulled from Stage 3B | Yes | |
| No new reasoning introduced | Yes | |
| Reads as unified document | Yes | |
| CTA present (help@exitvelocity.me) | Yes | |

### Stage 4B: Decision Memo (top 2 categories)

| Check | Expected | Pass? |
|-------|----------|-------|
| Cover page with exec summary | Yes | |
| Comparison table present | Yes | |
| Tradeoff section ≤ one page | Yes | |
| Tradeoff matrix present | Yes | |
| Recommendation framed | Yes | |
| All scores/names match prior stages | Yes | |
| CTA present (help@exitvelocity.me) | Yes | |

### Negative Tests (should NOT see)

| Anti-pattern | Pass? |
|--------------|-------|
| Hallucinated acquisition details | |
| Generic category names | |
| All scores 80+ | |
| Sales dependency not flagged | |
| "Research who fits this profile" | |
| Any mention of Stage 1: Rationale | |
| Any mention of Stage 4C | |

---

# PART 4: ACTION STEPS

## Step 1: Confirm Understanding
Reply with:
- "I understand the final architecture"
- List any conflicts with current implementation

## Step 2: Report Current State
- Which of the 6 prompt files are loaded?
- Which old stages/screens still exist in code?
- What data storage exists for stage outputs?

## Step 3: Implement Changes
- Load all 6 prompt files
- Remove old stages (Stage 1, Stage 4C)
- Update UI per Part 2
- Ensure prompt composition works per Part 1
- Ensure data flows between stages

## Step 4: Run Integration Test
- Use DataPulse Analytics
- Complete all test checklists
- Report pass/fail

## Step 5: Report Results
- Pass rate: X/Y
- Critical failures
- Minor issues
- Ready for real company testing?

---

# VERIFICATION CHECKLIST

Before reporting "done," confirm:

**Prompts:**
- [ ] All 6 prompt files loaded and accessible
- [ ] Master prompt sent on every call
- [ ] Stage-specific prompts appended correctly
- [ ] Stage 4A/4B receive prior outputs as context
- [ ] No references to Stage 1 or Stage 4C

**UI:**
- [ ] Stage 1 screen removed
- [ ] Stage 2 is first output after intake
- [ ] Stage 3A shows prep by category with targets
- [ ] Stage 3B shows structure, tensions, leverage
- [ ] Stage 4A generation works (per-category)
- [ ] Stage 4B generation works (2-3 category selection)
- [ ] Navigation updated
- [ ] PDF download available for 4A and 4B

**Data:**
- [ ] Stage 2 output stored
- [ ] Stage 3A output stored
- [ ] Stage 3B output stored
- [ ] Stage 4A/4B can access prior outputs
- [ ] Dependencies enforced in UI

---

*End of Handoff Document*

**This is the single source of truth. Follow it exactly.**
