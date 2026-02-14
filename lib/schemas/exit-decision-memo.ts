// =============================================================================
// EXIT DECISION MEMO SCHEMA (Stage 4B)
// =============================================================================
// Expected AI response shape when generating a board-ready decision memo
// comparing 2-3 buyer categories for stakeholder alignment.
// =============================================================================

export const ExitDecisionMemoResponseSchema = {
  executiveSummary:
    "string — half page max, situation + decision to be made + recommendation",
  categories: [
    {
      name: "string — category name",
      fitScore: 72,
      expectedStructure: "string — deal structure summary",
      timeline: "string — expected timeline range",
      keyStrength: "string — 1-2 sentences",
      keyRisk: "string — 1-2 sentences",
      fitAndLikelihood:
        "string — 2-3 sentences on match quality and realism",
      speedAndStructure:
        "string — 2-3 sentences on timeline and terms",
      whatYouGiveUp: "string — 2-3 sentences on tradeoffs",
    },
  ],
  tradeoffMatrix: [
    {
      priority: "string — e.g. 'Maximum upfront cash'",
      bestPath: "string — which category",
      why: "string — one line reason",
    },
  ],
  tensionsToResolve: [
    {
      tension: "string — the tension statement",
      affectsCategories: ["string — which categories this impacts"],
      whyItMatters: "string — what resolving it unlocks",
    },
  ],
  recommendation:
    "string — clear recommendation or conditional framework",
  nextSteps: ["string — actionable next steps"],
  marketContext:
    "string — 2-3 paragraphs on market dynamics, consolidation trends, and timing",
  consolidationDrivers: [
    "string — key drivers of M&A activity in this space",
  ],
  timingSignal: "string — assessment of market timing for this exit",
};
