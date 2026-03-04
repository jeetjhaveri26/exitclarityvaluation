// =============================================================================
// VALUATION ASSUMPTIONS SCHEMA (5-Year Projections)
// =============================================================================
// Expected AI response shape when generating Year 1-5 projection assumptions
// from extracted historical financials + company intake context.
// All percentages are expressed as numbers (e.g. 25.0 = 25%).
// DSO and DPO are integers (days).
// =============================================================================

export const ValuationAssumptionsSchema = {
  years: [
    {
      year: 1,
      revenueGrowthRate: 30.0,
      grossMarginPct: 72.0,
      rdPct: 10.0,
      smPct: 18.0,
      gaPct: 7.0,
      daPct: 2.5,
      capexPct: 2.0,
      taxRate: 25.0,
      dso: 45,
      dpo: 30,
      rationale:
        "string — 2-3 sentences anchored to observed historical metrics. E.g. 'Year 1 growth of 30% reflects the observed FY2023→FY2024 CAGR of 33%, adjusted slightly downward to reflect typical post-growth-phase deceleration in SaaS businesses at this scale. Gross margin holds at 72% — consistent with the FY2024 actuals — as the business model is proven at this revenue level.'",
    },
    {
      year: 2,
      revenueGrowthRate: 25.0,
      grossMarginPct: 73.5,
      rdPct: 9.0,
      smPct: 17.0,
      gaPct: 6.5,
      daPct: 2.5,
      capexPct: 1.8,
      taxRate: 25.0,
      dso: 42,
      dpo: 32,
      rationale:
        "string — 2-3 sentences for Year 2. Reference the margin expansion assumptions and any operating leverage being applied.",
    },
    {
      year: 3,
      revenueGrowthRate: 20.0,
      grossMarginPct: 75.0,
      rdPct: 8.5,
      smPct: 16.0,
      gaPct: 6.0,
      daPct: 2.0,
      capexPct: 1.5,
      taxRate: 25.0,
      dso: 40,
      dpo: 35,
      rationale:
        "string — 2-3 sentences for Year 3.",
    },
    {
      year: 4,
      revenueGrowthRate: 17.0,
      grossMarginPct: 76.0,
      rdPct: 8.0,
      smPct: 15.0,
      gaPct: 5.5,
      daPct: 2.0,
      capexPct: 1.5,
      taxRate: 25.0,
      dso: 38,
      dpo: 35,
      rationale:
        "string — 2-3 sentences for Year 4.",
    },
    {
      year: 5,
      revenueGrowthRate: 15.0,
      grossMarginPct: 77.0,
      rdPct: 7.5,
      smPct: 14.0,
      gaPct: 5.0,
      daPct: 2.0,
      capexPct: 1.5,
      taxRate: 25.0,
      dso: 35,
      dpo: 35,
      rationale:
        "string — 2-3 sentences for Year 5.",
    },
  ],
  overallRationale:
    "string — 1 paragraph summarizing the key modeling philosophy. Should reference the business model, historical CAGR, the deceleration curve rationale, and the key margin expansion drivers over the 5-year period.",
};
