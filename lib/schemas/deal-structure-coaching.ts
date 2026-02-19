// =============================================================================
// DEAL STRUCTURE COACHING SCHEMA (Stage 3B)
// =============================================================================
// Expected AI response shape when coaching a founder on likely deal structure,
// surfacing tensions, and assessing negotiation leverage.
// =============================================================================

export const DealStructureCoachingResponseSchema = {
  likelyStructure: {
    cashEquitySplit:
      "string — e.g. '60-70% upfront cash, 20-30% earnout, 10% escrow'",
    earnoutLikelihood: "high | medium | low",
    earnoutNorms:
      "string — 2-3 sentences of specific earnout negotiation advice for this founder: what metrics to tie the earnout to (and why), recommended measurement period, protection clauses to push for, and red flags to avoid. e.g. 'Push to tie earnout to gross revenue rather than EBITDA — you lose control of cost decisions post-close. Target 18-month measurement with quarterly milestones and a cap at 25% of total deal value. Insist on seller-friendly acceleration clauses if buyer fundamentally changes the business model.'",
    retentionExpectation:
      "string — e.g. '12-18 month employment with defined handover milestones'",
    rationale:
      "string — 2-3 sentences explaining what drives this structure",
  },
  tensionsWithPreferences: [
    {
      founderPreference: "string — what the founder wants",
      realityCheck: "string — what the market/buyer will likely demand",
      alternativeApproach: "string — a concrete path to bridge the gap",
      severity: "high | medium | low",
    },
  ],
  negotiationLeverage: {
    strengths: ["string — specific leverage factors the founder has"],
    weaknesses: ["string — factors eroding leverage"],
    tacticalAdvice: "string — actionable guidance on using leverage",
    leverageScore: "number 0-100 — overall negotiation leverage score reflecting the balance and weight of strengths vs weaknesses. Not just a count: a single critical weakness can outweigh many minor strengths. 70+ means strong position, 40-70 moderate, below 40 weak.",
  },
  mentorAdvice:
    "string — 2-3 sentences of direct, personal advice to the founder",
};
