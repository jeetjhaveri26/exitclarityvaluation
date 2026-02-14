// =============================================================================
// PREP ROADMAP SCHEMA (Stage 3A)
// =============================================================================
// Expected AI response shape when generating a preparation roadmap
// for a founder targeting specific buyer categories.
// =============================================================================

export const PrepRoadmapResponseSchema = {
  prepRoadmap: [
    {
      action: "string — what to improve (the dimension, not a document)",
      priority: "high | medium | low",
      timeline: "string — e.g. 'Before outreach' or '30 days' or '60-90 days'",
      rationale: "string — why this matters for the deal",
      deliverable: "string — tangible output the founder produces",
      whyItMatters:
        "string — what the buyer is evaluating and how this affects perception/terms",
      whatToBuild: "string — specific, concrete step",
      mentorTip: "string — practical advice from an M&A perspective",
      buyer_category: "string — which buyer category this prep targets",
      improve: "string — the business dimension to strengthen",
      target_good: "string — benchmark that would be considered strong",
      target_minimum_viable: "string — the floor for M&A viability",
      current_state: "string | null — where the company appears to be now",
      type: "Gap | Strength | Table Stakes",
    },
  ],
  businessLineFocus: {
    emphasize: ["business lines to highlight"],
    deEmphasize: ["business lines to downplay"],
    rationale: "string — why this framing",
  },
  negotiationPrep: {
    expectedPushback: ["string — what buyers will challenge"],
    responseStrategy: ["string — how to respond to each pushback"],
  },
};
