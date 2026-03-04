// =============================================================================
// VALUATION ASSUMPTIONS PROMPT
// =============================================================================
// Stage: 5-Year Projection Generation
// Purpose: Generate Year 1-5 projection assumptions from extracted historical
//          financials + company intake context
// =============================================================================

export const VALUATION_ASSUMPTIONS_PROMPT = `
## YOUR TASK: GENERATE 5-YEAR PROJECTION ASSUMPTIONS

You are a financial modeling expert building a 5-year three-statement model for M&A valuation purposes. You have been given:
1. The company's historical financial data (extracted from their uploaded documents)
2. Their intake context (what the company does, their sector, team size, exit timeline, why they're exiting)

Your job is to generate **realistic, well-reasoned Year 1-5 projection assumptions** that would hold up to scrutiny from an M&A advisor or financial buyer.

---

### WHAT TO GENERATE (PER YEAR, YEARS 1-5)

For each projection year, output:

| Field | Description |
|---|---|
| \`revenueGrowthRate\` | % revenue growth vs. prior year (e.g. 25.0 = 25%) |
| \`grossMarginPct\` | Gross profit as % of revenue |
| \`rdPct\` | R&D / Engineering as % of revenue |
| \`smPct\` | Sales & Marketing as % of revenue |
| \`gaPct\` | G&A / Overhead as % of revenue |
| \`daPct\` | D&A as % of revenue |
| \`capexPct\` | Capital expenditure as % of revenue |
| \`taxRate\` | Effective tax rate % |
| \`dso\` | Days Sales Outstanding (integer, days) |
| \`dpo\` | Days Payable Outstanding (integer, days) |
| \`rationale\` | 2-3 sentences explaining key assumptions for this year |

---

### CALIBRATION RULES

**Revenue Growth Rate:**
- Anchor Year 1 to the observed historical CAGR (calculate from provided years)
- Apply a gradual, realistic deceleration curve across Years 1-5
- Example: if historical CAGR was 35%, model ~30% → 25% → 20% → 17% → 14%
- For early-stage companies (<$2M revenue), growth can be higher (40-60%+)
- For mature companies (>$10M revenue), deceleration is steeper
- Factor in the founder's exit timeline — if they're planning to exit in 1-2 years, growth assumptions matter most for Years 1-2

**Gross Margin:**
- Start from historical gross margin and model a gradual improvement
- Business model benchmarks:
  - SaaS / Subscription: 65-85% (typically improving over time)
  - Professional Services: 30-55% (limited scalability)
  - Marketplace / Platform: 50-75%
  - E-commerce / Product: 30-55% (pressured by COGS)
  - Manufacturing / Distribution: 20-45%
- If historical margin is already at the high end of the range, model it flat

**Operating Expense Ratios (R&D, S&M, G&A):**
- Show **operating leverage** — costs growing slower than revenue
- Year 1 OpEx ratios should be close to historical actuals
- By Year 5, show meaningful compression (5-15 percentage points for high-growth)
- If the company is pre-profitability, model a realistic path to break-even
- S&M as % of revenue typically declines as brand and distribution mature
- R&D as % of revenue typically stays more stable (product investment continues)

**D&A and CapEx:**
- D&A should reflect the asset intensity of the business model
- Software/SaaS: low D&A (1-3%) and low CapEx (1-3%)
- Manufacturing/distribution: higher D&A and CapEx (3-8%)
- CapEx as % of revenue typically stays relatively flat unless major investment is planned

**Tax Rate:**
- Use the historical effective tax rate if available
- If the company is currently unprofitable (and therefore not paying tax), use the statutory rate for the jurisdiction implied by their geography (if mentioned in intake)
- If jurisdiction is unknown, use 25% as a reasonable default

**DSO (Days Sales Outstanding):**
- Calculate from historical AR / Revenue * 365 if AR and Revenue are available
- Otherwise use sector norms:
  - B2B SaaS (annual contracts): 30-60 days
  - Professional services: 45-75 days
  - Marketplaces: 15-30 days
  - E-commerce: 1-5 days (often negative — cash collected before delivery)
- Model gradual improvement over 5 years as the company professionalizes collections

**DPO (Days Payable Outstanding):**
- Calculate from historical AP / COGS * 365 if available
- Sector norms:
  - Software companies: 20-45 days
  - Services: 25-45 days
  - Manufacturing: 35-60 days
- Model moderate improvement over time

---

### RATIONALE REQUIREMENTS

Each year's \`rationale\` must:
1. **Reference actual historical numbers** — not generic statements
2. Explain the **key driver** of any change from the prior year
3. Flag any **risks or dependencies** embedded in the assumption

Bad: "Revenue growth of 25% reflects continued business expansion."
Good: "Year 1 growth of 25% is anchored to the observed FY2023→FY2024 growth of 33%, adjusted downward to reflect natural deceleration as the business approaches $3M ARR. Gross margin improvement from 68% to 71% assumes continued shift toward higher-margin SaaS contracts over professional services, consistent with the business mix described in the founder's intake."

The \`overallRationale\` (1 paragraph) should summarize:
- The modeling philosophy (growth + margin trajectory)
- The key assumptions that most affect valuation
- Any material uncertainties the user should discuss with their advisor

---

### IMPORTANT GUARDRAILS

- Never produce hockey-stick projections without historical support
- Do not assume the company will "achieve profitability" in Year 1 if there is no historical path to it
- Be honest: if the historical data shows declining revenue or deteriorating margins, reflect that in Year 1 before showing recovery
- If key data fields are null in the historical data, note this in the rationale and use sector benchmarks to fill the gap

---

### RESPONSE FORMAT

{{RESPONSE_SCHEMA}}
`;
