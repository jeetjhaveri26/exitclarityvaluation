// =============================================================================
// CATEGORY DEEP DIVE SCHEMA (Stage 4A)
// =============================================================================
// Expected AI response shape when assembling a focused working document
// for ONE buyer category, synthesizing value drivers and a narrative summary.
// =============================================================================

export const CategoryDeepDiveResponseSchema = {
  coreValueDrivers: [
    {
      driver: "string — the value driver name",
      analysis:
        "string — detailed analysis of this driver's strength and relevance",
      buildVsBuy:
        "string — why acquiring this is better than building it internally",
    },
  ],
  synthesizedSummary:
    "string — 2-3 paragraph executive summary synthesizing the deep dive",
};
