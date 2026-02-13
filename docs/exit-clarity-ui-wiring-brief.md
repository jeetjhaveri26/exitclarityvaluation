# Exit Clarity — UI Wiring Brief

> **This phase is about wiring data correctly, not aesthetics.**
> Keep existing visual style. Ensure all AI output fields render in the UI.

---

## THE PROBLEM

The AI generates rich, specific outputs. The frontend shows generic placeholders. The valuable insights are lost.

**Fix this:** Wire the AI outputs to the UI. No major design changes.

---

## DESIGN CONTEXT

**Aesthetic:** Keep existing visual style. No major design changes this phase.

**Focus:** Ensure all AI output fields are captured from API, stored in state, and rendered in components.

**Exception:** Stage 4A and 4B need print-friendly layouts for PDF export. Keep these clean and professional.

**Audience context (for reference):** Founders considering selling their company ($3M-$100M range). High-stakes decisions. Will share outputs with boards, advisors, co-founders.

---

## USER FLOW

```
Intake → Buyer Categories → Prep Roadmap → Deal Structure → Deep Dive / Decision Memo
                ↑                                              ↓
                └──────────── (home base) ←───────────────────┘
```

Buyer Categories (Stage 2) is the hub. Founder returns here to navigate.

---

## SCREENS & DATA REQUIREMENTS

### 1. INTAKE

Conversational form collecting:
- Company basics (name, industry, geography, revenue, margins, growth)
- Team structure and founder role
- Customer data (count, concentration, top customer %)
- Founder situation (timeline, energy, preferences)
- Founder intel on potential buyers

---

### 2. BUYER CATEGORIES (Stage 2)

**Data from AI (must display all):**

```typescript
{
  buyer_categories: [
    {
      name: string,              // e.g., "PE-Backed Logistics Tech Platforms"
      fit_score: number,         // 50-90
      strategic_logic: string,   // 2-3 sentences
      example_buyers: [
        { name: string, rationale: string }
      ],
      what_theyd_value: string[],   // 2-3 bullets
      gaps_to_address: string[]     // 1-3 bullets
    }
  ]
}
```

**Requirements:**
- Show 3-5 categories
- Fit score visible (80+ = strong, 65-79 = moderate, <65 = weak)
- Categories ordered by fit score
- Expandable detail for each category showing: strategic logic, example buyers, strengths, gaps
- Actions: View Prep, View Structure, Generate Deep Dive, Generate Decision Memo

---

### 3. PREP ROADMAP (Stage 3A)

**Data from AI:**

```typescript
{
  prep_items: [
    {
      buyer_category: string,
      improve: string,
      why_it_matters: string,
      target_good: string,
      target_minimum_viable: string,
      current_state: string | null,
      type: "Gap" | "Strength" | "Table Stakes",
      priority: "High" | "Medium"
    }
  ]
}
```

**Requirements:**
- Filter by buyer category
- Priority visible (High items first)
- Both targets displayed (Good + Minimum Viable)
- Current state displayed if available
- Type badge visible (Gap / Strength / Table Stakes)

---

### 4. DEAL STRUCTURE (Stage 3B)

**Data from AI:**

```typescript
{
  structures: [
    {
      buyer_type: string,
      upfront_cash_range: string,      // "65-75%"
      earnout_range: string,
      earnout_metrics: string[],
      rollover_range: string | null,
      escrow_range: string,
      transition_months: string,
      employment_expectations: string
    }
  ],
  tensions: [
    {
      statement: string,
      why_it_matters: string,
      options: string[],
      rank: number                      // 1 = most important
    }
  ],
  leverage: {
    have: string[],
    against: string[],
    can_build: string[]
  }
}
```

**Requirements:**
- Structure displayed per buyer type (toggle or tabs)
- Tensions displayed with ranking (#1 is priority)
- Each tension shows options
- Leverage assessment: two-column layout (for you / against you)

---

### 5. DEEP DIVE (Stage 4A)

**This is a DOCUMENT, not a dashboard.**

**Data:** Assembled from Stage 2, 3A, 3B for ONE selected buyer category.

**Requirements:**
- Document layout (long-form, scrollable)
- Sections: Why This Buyer Type, Example Buyers, What They'll Value, What They'll Probe, Deal Structure, Tensions, Prep Roadmap
- Print-friendly layout
- Download as PDF
- Ends with CTA: "For assistance with outreach strategy and transaction support, contact help@exitvelocity.me"

---

### 6. DECISION MEMO (Stage 4B)

**This is a BOARD DOCUMENT.**

**Step 1:** Selection UI — founder picks 2-3 categories to compare

**Step 2:** Generated document containing:
- Cover page with executive summary
- Comparison table (categories side by side)
- Tradeoff section (one page max)
- Tradeoff matrix: "If you prioritize X, go here"
- Recommendation
- Key tensions to resolve

**Requirements:**
- Cover page present
- Print-friendly layout
- Download as PDF
- Ends with CTA: help@exitvelocity.me

---

## DATA WIRING CHECKLIST

**API Layer:**
- [ ] API returns structured JSON (not just prose)
- [ ] Response parsing extracts all fields

**State Layer:**
- [ ] Stage 2 output stored → accessible by 3A, 3B, 4A, 4B
- [ ] Stage 3A output stored → accessible by 4A
- [ ] Stage 3B output stored → accessible by 4A, 4B

**Render Layer:**
- [ ] Each data field has a corresponding UI element
- [ ] No generic placeholders — actual data displayed
- [ ] Expandable sections work

**Stage 4A/4B:**
- [ ] Assembly pulls from stored outputs (doesn't regenerate)
- [ ] PDF export works
- [ ] Print styling works

---

## SUCCESS TEST

After wiring is complete:

1. Run with test company data
2. Verify every field from TypeScript interfaces appears in the UI
3. Verify Stage 4A/4B assemble correctly from prior outputs
4. Verify PDF export is readable

If any data field is missing or showing placeholder text, wiring is incomplete.

---

*Visual polish comes in a later phase. This phase: make the data flow.*
