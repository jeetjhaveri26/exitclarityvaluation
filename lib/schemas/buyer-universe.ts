// =============================================================================
// BUYER UNIVERSE SCHEMA (Stage 2)
// =============================================================================
// Expected AI response shape when identifying potential buyer categories.
// Each category describes a type of acquirer, their strategic rationale,
// fit assessment, and example companies.
// =============================================================================

export const BuyerUniverseResponseSchema = {
  categories: [
    {
      name: "string — category name per naming rules (observable, geographic, industry-specific)",
      strategicLogic: "string — 2-3 sentences: why this buyer type would acquire",
      fitScore: 72,
      fitScoreRationale: "string — why this score, what's strong/weak/conditional",
      strengths: ["string — what this buyer type would value"],
      gaps: ["string — what would give this buyer pause"],
      solvesFounderConstraint: "string — optional, what founder problem this path solves",
      exampleBuyers: [
        {
          name: "Company Name",
          strategicSituation: "string — why they'd be interested",
          recentActivity: "string — observable M&A or expansion signals",
          internalChampion: "string — likely decision-maker title/role",
          dealSizeRange: "string — optional, e.g. '$5M-$20M'",
          founderFitNote: "string — optional, how founder situation maps to this buyer",
        },
      ],
      businessLineFocus: {
        emphasize: ["business lines to highlight for this buyer"],
        deEmphasize: ["business lines to downplay"],
        rationale: "string — why this framing",
      },
      archetypeId:
        "string — one of: capability-unlock, revenue-bolt-on, platform-play, geographic-expansion, talent-acquisition, vertical-integration",
      realisticVsAspirational: "realistic or aspirational",
    },
  ],
};
