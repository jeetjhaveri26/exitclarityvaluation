/**
 * The 5 Canonical Buyer Pull Archetypes
 *
 * These are irreducible. All real M&A collapses into one of these five.
 *
 * Universal Rule:
 * - Every deal must have ONE dominant causal archetype
 * - May have 0-3 reinforcing archetypes
 * - No competing causal explanations allowed
 */

export interface Qualifier {
  id: string;
  name: string;
  description: string;
}

export interface BuyerArchetype {
  id: string;
  name: string;
  shortName: string;
  constraintType: string;
  coreLogic: string;
  commonExpressions: string[];
  whyBuyersLeanIn: string[];
  traditionalApplies: string;
  techApplies: string;
  qualifiers: Qualifier[];
  // New fields for self-reflection
  signals: string[];
  selfReflectionPrompts: string[];
}

export const BUYER_ARCHETYPES: BuyerArchetype[] = [
  {
    id: "succession",
    name: "Succession / Ownership Transition",
    shortName: "Succession",
    constraintType: "Identity & ownership",
    coreLogic: "The business is healthy, but the current owner does not want (or cannot continue) operating it.",
    commonExpressions: [
      "Inheritance / second-generation exit",
      "Founder fatigue after PMF",
      "Partial liquidity without full walk-away"
    ],
    whyBuyersLeanIn: [
      "Low adverse selection",
      "Business already works",
      "Clean narrative, low stigma"
    ],
    traditionalApplies: "Family-owned, promoter-led firms",
    techApplies: "Solo founders, post-PMF burnout, liquidity-seeking founders",
    signals: [
      "Founder has been running the company for 5+ years",
      "Business is profitable or near-profitable",
      "No urgent need for capital or growth investment",
      "Founder mentions wanting to 'step back' or 'do something new'",
      "Strong management team that could operate independently",
      "Owner is the bottleneck, not the business model"
    ],
    selfReflectionPrompts: [
      "If you disappeared tomorrow, would the business continue running?",
      "Are you tired of operating, or tired of the business itself?",
      "Would you stay involved if you had liquidity but no control?",
      "Is your exit about personal readiness, not business fundamentals?"
    ],
    qualifiers: [
      { id: "founder-intent", name: "Founder Intent Clarity", description: "Clear articulation of why owner wants to exit" },
      { id: "succession-plan", name: "Succession Readiness", description: "Management team capable of operating post-exit" },
      { id: "partial-liquidity", name: "Partial Liquidity Structure", description: "Owner willing to roll equity or stay involved" }
    ]
  },
  {
    id: "forced-exit",
    name: "Forced or Time-Bound Exit",
    shortName: "Forced Exit",
    constraintType: "External clock",
    coreLogic: "The seller must transact due to forces outside business performance.",
    commonExpressions: [
      "PE fund lifecycle",
      "Capital structure pressure",
      "Regulatory or contractual deadlines"
    ],
    whyBuyersLeanIn: [
      "Time asymmetry favors buyers",
      "Exit inevitability increases certainty"
    ],
    traditionalApplies: "PE-owned, capital-heavy firms",
    techApplies: "VC math breaks, growth stalls below next valuation step",
    signals: [
      "VC fund is approaching end of lifecycle (7-10 year mark)",
      "Investor pressure to return capital",
      "Debt covenants or refinancing deadlines",
      "Regulatory changes forcing structural changes",
      "Growth rate doesn't justify next valuation step",
      "Bridge financing signals a need for near-term exit"
    ],
    selfReflectionPrompts: [
      "Is there an external clock ticking that you haven't told yourself?",
      "Would your investors accept a 5-year hold, or do they need liquidity sooner?",
      "Are you growing fast enough to raise at your target valuation?",
      "Is the exit pressure coming from outside, not inside the business?"
    ],
    qualifiers: [
      { id: "timeline-clarity", name: "Timeline Clarity", description: "Clear external deadline driving the transaction" },
      { id: "capital-pressure", name: "Capital Structure Pressure", description: "Debt or investor pressure requiring liquidity" },
      { id: "regulatory-deadline", name: "Regulatory Deadline", description: "Compliance or contractual requirement to transact" }
    ]
  },
  {
    id: "merge-to-scale",
    name: "Merge to Scale / Constraint Resolution",
    shortName: "Merge to Scale",
    constraintType: "Structural limits to independent scaling",
    coreLogic: "The company creates value but cannot unlock the next leg alone. This is the largest and most important archetype.",
    commonExpressions: [
      "Distribution bottlenecks",
      "Geographic expansion",
      "Customer or segment access",
      "Capital intensity ceilings",
      "Regulatory adjacency"
    ],
    whyBuyersLeanIn: [
      "Buyer can unlock value seller structurally cannot",
      "Rational, non-defensive acquisition logic"
    ],
    traditionalApplies: "Scale, capex, geography constraints",
    techApplies: "Distribution, trust, platform access limitations",
    signals: [
      "Product works but distribution is capped",
      "Enterprise customers ask 'are you part of [larger platform]?'",
      "Geographic expansion requires local presence you can't build",
      "Sales cycles are long because of trust/brand limitations",
      "You need capital intensity you can't independently fund",
      "Your roadmap requires capabilities outside your core"
    ],
    selfReflectionPrompts: [
      "What's the ceiling you hit if you execute perfectly for 3 years?",
      "Is there a buyer who could 10x your distribution overnight?",
      "Are you losing deals because of what you are, not what you do?",
      "Would being part of a larger platform unlock customers you can't reach alone?"
    ],
    qualifiers: [
      { id: "geo-access", name: "Geographic Access", description: "Buyer provides entry to new markets or regions" },
      { id: "distribution", name: "Distribution Unlock", description: "Buyer's channels accelerate customer reach" },
      { id: "customer-segment", name: "Customer Segment Access", description: "Buyer opens doors to new customer types" },
      { id: "capital-unlock", name: "Capital Intensity Resolution", description: "Buyer's balance sheet enables scale investments" },
      { id: "regulatory-access", name: "Regulatory Adjacency", description: "Buyer's licenses or approvals enable expansion" },
      { id: "platform-access", name: "Platform Access", description: "Integration with buyer's platform multiplies reach" }
    ]
  },
  {
    id: "distress-quality",
    name: "Control / Distress with Quality Core",
    shortName: "Distress + Quality",
    constraintType: "Fixability",
    coreLogic: "The core business works, but something around it is broken.",
    commonExpressions: [
      "Temporary distress",
      "Governance failures",
      "GTM or pricing mistakes",
      "Founder misfit for scale"
    ],
    whyBuyersLeanIn: [
      "Buy at discount",
      "Fix known problems",
      "Retain upside"
    ],
    traditionalApplies: "Mismanagement, capital misallocation",
    techApplies: "Product works, company doesn't",
    signals: [
      "Customers love the product but the company is struggling",
      "High churn is due to service/support, not product",
      "Pricing is wrong but product-market fit exists",
      "Leadership or governance conflicts are blocking progress",
      "Burn rate is unsustainable but unit economics are good",
      "The 'company' is broken, not the 'business'"
    ],
    selfReflectionPrompts: [
      "If someone else ran your company, would the product still succeed?",
      "Are your problems fixable with different leadership or capital?",
      "Is the distress temporary, or fundamental to the business model?",
      "Would a buyer see your challenges as solvable or structural?"
    ],
    qualifiers: [
      { id: "fixable-ops", name: "Fixable Operations", description: "Operational issues are identifiable and solvable" },
      { id: "governance-fix", name: "Governance Resolution", description: "Leadership or board issues can be addressed" },
      { id: "gtm-fix", name: "GTM Correction", description: "Go-to-market or pricing can be optimized" },
      { id: "core-intact", name: "Core Product Intact", description: "Underlying product or service remains strong" }
    ]
  },
  {
    id: "strategic-capability",
    name: "Strategic Capability / Asset Acquisition",
    shortName: "Strategic Capability",
    constraintType: "Speed, control, or defense",
    coreLogic: "Buyer wants to own something specific — not just cash flows.",
    commonExpressions: [
      "IP or product acceleration",
      "Talent / know-how continuity",
      "Vendor or ecosystem control",
      "Defensive acquisition"
    ],
    whyBuyersLeanIn: [
      "Speed > price",
      "Strategic urgency",
      "Buyer-specific logic"
    ],
    traditionalApplies: "Niche capabilities, specialized teams",
    techApplies: "Roadmap compression, platform defense",
    signals: [
      "Buyers ask about your technology before your revenue",
      "Competitors have tried to acqui-hire your team",
      "You have patents or proprietary tech that's hard to replicate",
      "Large players need your capability but can't build it fast enough",
      "Your product blocks or enables a competitor's strategy",
      "Buyer's urgency is about their roadmap, not your growth"
    ],
    selfReflectionPrompts: [
      "Is there something you have that a buyer can't build in 18 months?",
      "Would a buyer pay for your team even if the product disappeared?",
      "Are you a strategic puzzle piece for someone else's vision?",
      "Is buyer interest about what you've built, or what you could become for them?"
    ],
    qualifiers: [
      { id: "ip-value", name: "IP / Technology Value", description: "Proprietary technology or patents buyer wants" },
      { id: "talent-value", name: "Talent / Know-how", description: "Specialized team or expertise buyer needs" },
      { id: "ecosystem-control", name: "Ecosystem Control", description: "Control over vendors, partners, or standards" },
      { id: "defensive", name: "Defensive Positioning", description: "Prevent competitor from acquiring the asset" },
      { id: "roadmap-speed", name: "Roadmap Acceleration", description: "Buy vs build for speed to market" }
    ]
  }
];

// Get all qualifiers across all archetypes
export function getAllQualifiers(): Qualifier[] {
  return BUYER_ARCHETYPES.flatMap(a => a.qualifiers);
}

// Get archetype by ID
export function getArchetypeById(id: string): BuyerArchetype | undefined {
  return BUYER_ARCHETYPES.find(a => a.id === id);
}

// Validate archetype selection (exactly one dominant, 0-3 reinforcing)
export function validateArchetypeSelection(
  dominantId: string | null,
  reinforcingIds: string[]
): { valid: boolean; error?: string } {
  if (!dominantId) {
    return { valid: false, error: "Must select exactly one dominant archetype" };
  }

  if (reinforcingIds.includes(dominantId)) {
    return { valid: false, error: "Dominant archetype cannot also be reinforcing" };
  }

  if (reinforcingIds.length > 3) {
    return { valid: false, error: "Maximum 3 reinforcing archetypes allowed" };
  }

  // Check for duplicates in reinforcing
  const uniqueReinforcing = new Set(reinforcingIds);
  if (uniqueReinforcing.size !== reinforcingIds.length) {
    return { valid: false, error: "Duplicate reinforcing archetypes not allowed" };
  }

  return { valid: true };
}

// The litmus tests for deal quality
export const DEAL_LITMUS_TESTS = {
  qualifierTest: {
    question: "If I remove all qualifiers, does the deal still exist?",
    ifNo: "The deal is weak - qualifiers should strengthen, not create the deal",
    ifYes: "Qualifiers are doing their job as amplifiers"
  },
  reinforcingTest: {
    question: "If I remove all reinforcing archetypes, does the buyer still show up?",
    ifNo: "You misidentified the dominant archetype",
    ifYes: "You're aligned - dominant archetype is correct"
  }
};

// Gravity Stack model for visualization
export interface GravityStack {
  dominant: BuyerArchetype;
  reinforcing: BuyerArchetype[];
  qualifiers: Array<{
    qualifier: Qualifier;
    archetypeId: string;
  }>;
}

export function buildGravityStack(
  dominantId: string,
  reinforcingIds: string[],
  selectedQualifierIds: string[]
): GravityStack | null {
  const dominant = getArchetypeById(dominantId);
  if (!dominant) return null;

  const reinforcing = reinforcingIds
    .map(id => getArchetypeById(id))
    .filter((a): a is BuyerArchetype => a !== undefined);

  // Map qualifiers to their parent archetypes
  const allArchetypes = [dominant, ...reinforcing];
  const qualifiers: GravityStack['qualifiers'] = [];

  for (const archetypeId of [dominantId, ...reinforcingIds]) {
    const archetype = getArchetypeById(archetypeId);
    if (!archetype) continue;

    for (const qualifier of archetype.qualifiers) {
      if (selectedQualifierIds.includes(qualifier.id)) {
        qualifiers.push({
          qualifier,
          archetypeId
        });
      }
    }
  }

  return {
    dominant,
    reinforcing,
    qualifiers
  };
}
