// =============================================================================
// FALLBACK: Rule-based buyer category generation
// =============================================================================
// Used when AI generation fails or is disabled.
// Extracted from the original /api/intake/process route.
// =============================================================================

interface BuyerCategoryData {
  name: string;
  description: string;
  fitScore: number;
  fitReasoning: string;
  strengths: string[];
  gaps: string[];
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>;
  archetypeId: string;
  qualifierIds: string[];
}

interface BuyerExtractedMetrics {
  revenue?: string;
  arr?: string;
  growth?: string;
  retention?: string;
  nrr?: string;
  customers?: string;
  engagement?: string;
  conversion?: string;
  capacity?: string;
  licensingTime?: string;
}

function extractBuyerMetrics(traction: string): BuyerExtractedMetrics {
  const metrics: BuyerExtractedMetrics = {};
  const arrMatch = traction.match(/\$[\d.]+[MKB]?\s*ARR/i);
  if (arrMatch) metrics.arr = arrMatch[0];
  const revenueMatch = traction.match(/\$[\d.]+[MKB]?\s*(revenue|run rate)/i);
  if (revenueMatch) metrics.revenue = revenueMatch[0];
  const growthMatch = traction.match(/(\d+)%\s*(YoY|year-over-year|growth|QoQ)/i);
  if (growthMatch) metrics.growth = growthMatch[0];
  const nrrMatch = traction.match(/(\d+)%\s*NRR/i);
  if (nrrMatch) metrics.nrr = nrrMatch[0];
  const retentionMatch = traction.match(/(\d+)%\s*(retention|logo retention)/i);
  if (retentionMatch) metrics.retention = retentionMatch[0];
  const engagementMatch = traction.match(/(\d+)%\s*(daily|weekly|monthly)?\s*(engagement|active|MAU)/i);
  if (engagementMatch) metrics.engagement = engagementMatch[0];
  const conversionMatch = traction.match(/(\d+)%\s*conversion/i);
  if (conversionMatch) metrics.conversion = conversionMatch[0];
  const capacityMatch = traction.match(/[\d.]+\s*(GWh|MWh|MW|GW)/i);
  if (capacityMatch) metrics.capacity = capacityMatch[0];
  return metrics;
}

function calculateBuyerFitScore(combined: string, keywords: string[]): number {
  let score = 58;
  const matches = keywords.filter(kw => combined.includes(kw)).length;
  score += matches * 7;
  const hashCode = combined.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0);
  score += (Math.abs(hashCode) % 8);
  return Math.min(score, 88);
}

function buildBuyerVisceralFitReasoning(
  companyName: string,
  metrics: BuyerExtractedMetrics,
  buyerType: string,
  constraint: string
): string {
  if (buyerType === "carrier" && metrics.engagement) {
    return `Carriers spend millions trying to get ${metrics.engagement || "engagement"} with policyholders—you've proven it's possible.`;
  } else if (buyerType === "payments" && metrics.customers) {
    return `Payment networks need compliant crypto rails yesterday. Your licenses took years to build—that's what they're buying.`;
  } else if (buyerType === "storage" && metrics.capacity) {
    return `Your ${metrics.capacity || "battery data"} is training data for optimization algorithms.`;
  } else if (buyerType === "platform" && metrics.customers) {
    return `Platform vendors have massive distribution. Your capabilities become a feature they sell across their entire base.`;
  } else if (constraint) {
    return `Your constraint—${constraint.split('.')[0].toLowerCase()}—is what they solve. They have distribution, you have the product.`;
  }
  return `${companyName} offers capabilities these buyers would take 2+ years to build internally.`;
}

function extractBuyerStrengthsWithNumbers(
  ctx: Record<string, string>,
  metrics: BuyerExtractedMetrics,
  sector: string
): string[] {
  const strengths: string[] = [];
  if (metrics.arr) strengths.push(`${metrics.arr} in recurring revenue`);
  if (metrics.retention) strengths.push(`${metrics.retention} customer retention`);
  if (metrics.engagement) strengths.push(`${metrics.engagement} user engagement`);
  if (metrics.nrr) strengths.push(`${metrics.nrr} net revenue retention`);
  if (metrics.capacity) strengths.push(`${metrics.capacity} under management`);

  if (strengths.length < 3) {
    switch (sector) {
      case "insurance":
        strengths.push("MGA/regulatory licenses", "Established carrier relationships");
        break;
      case "crypto":
        strengths.push("Multi-jurisdiction licensing", "Direct banking relationships");
        break;
      case "energy":
        strengths.push("Battery performance dataset", "Hardware-agnostic platform");
        break;
      case "fintech":
        strengths.push("Bank/fintech customer base", "Compliance infrastructure");
        break;
    }
  }
  return strengths.slice(0, 4);
}

function extractBuyerGapsAvoidingContradiction(
  _ctx: Record<string, string>,
  _existingCategories: BuyerCategoryData[],
  sector: string
): string[] {
  switch (sector) {
    case "insurance":
      return ["Insurance M&A processes move slowly (6-12 months)", "Regulatory approvals required for change of control"];
    case "crypto":
      return ["Market volatility affects deal timing and appetite", "Regulatory uncertainty in crypto space"];
    case "energy":
      return ["Long utility/enterprise sales cycles (9-12 months)", "Technical integration with legacy systems"];
    case "fintech":
      return ["Bank procurement and security review timelines", "Intensive compliance due diligence"];
    default:
      return ["Integration complexity", "Valuation alignment"];
  }
}

export function generateFallbackCategories(
  companyName: string,
  ctx: Record<string, string>
): BuyerCategoryData[] {
  const categories: BuyerCategoryData[] = [];

  const companyDescription = ctx["company-description"] || "";
  const financialProfile = ctx["financial-profile"] || "";
  const geographyMarket = ctx["geography-and-market"] || "";
  const defensibility = ctx["defensibility"] || "";
  const whyExitNow = ctx["why-exit-now"] || "";
  const arrRevenue = ctx["arr-revenue"] || "";

  const businessModel = ctx["business-model"] || companyDescription;
  const customers = ctx["target-customers"] || companyDescription;
  const traction = ctx["traction-metrics"] || `${arrRevenue} ${financialProfile}`;
  const competitive = ctx["competitive-position"] || geographyMarket;
  const uniqueAssets = ctx["unique-assets"] || defensibility;
  const constraint = ctx["biggest-constraint"] || whyExitNow;
  const ecosystem = ctx["ecosystem-peers"] || companyDescription;
  const warmBuyers = ctx["warm-buyers"] || whyExitNow;

  const combined = `${companyDescription} ${financialProfile} ${geographyMarket} ${defensibility} ${whyExitNow} ${businessModel} ${customers} ${traction} ${competitive} ${uniqueAssets} ${constraint} ${ecosystem} ${warmBuyers}`.toLowerCase();
  const metrics = extractBuyerMetrics(traction);

  const isInsurance = combined.includes("insurance") || combined.includes("mga") || combined.includes("carrier");
  const isCrypto = combined.includes("crypto") || combined.includes("blockchain") || combined.includes("web3");
  const isEnergy = combined.includes("battery") || combined.includes("energy storage") || combined.includes("renewable");
  const isFintech = combined.includes("fintech") || (combined.includes("bank") && !isInsurance) || combined.includes("payment");

  if (isInsurance) {
    categories.push({
      name: "Insurance Carriers (Direct Acquirers)",
      description: `Large carriers who'd rather buy your capabilities than spend 2+ years building internally.`,
      fitScore: calculateBuyerFitScore(combined, ["carrier", "mga", "premium", "underwriting", "compliance", "policy"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "carrier", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "insurance"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "insurance"),
      exampleBuyers: [
        { name: "Aflac", rationale: "Looking to own engagement vs. license", maActivity: "Acquired Empyrean, multiple insurtechs since 2020" },
        { name: "Swiss Re", rationale: "Building insurtech portfolio through Corporate Solutions arm", maActivity: "Active M&A in digital underwriting" },
        { name: "Allianz X", rationale: "Strategic tech investments that often convert to acquisitions", maActivity: "Simplesurance acquisition" },
      ],
      archetypeId: "distribution-play",
      qualifierIds: [],
    });
    categories.push({
      name: "Insurance Tech Platforms",
      description: `Core system vendors adding capabilities to their suite.`,
      fitScore: calculateBuyerFitScore(combined, ["integration", "api", "platform", "data"]) - 5,
      fitReasoning: `Platform vendors could embed ${companyName} into their core offering.`,
      strengths: ["API/integration with core systems already proven", "Carrier relationships overlap", "Technology fills product gap"],
      gaps: ["May want you to fit their roadmap", "Valuation tied to strategic value", "Longer integration timeline"],
      exampleBuyers: [
        { name: "Guidewire", rationale: "Adding engagement/analytics to core insurance suite", maActivity: "Acquired Cyence, HazardHub" },
        { name: "Duck Creek", rationale: "Expanding platform with distribution tech", maActivity: "Agility Solutions acquisition" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  if (isCrypto) {
    categories.push({
      name: "Payment Networks (Visa, Mastercard, Stripe)",
      description: `Traditional payments giants racing to own crypto rails.`,
      fitScore: calculateBuyerFitScore(combined, ["payment", "fiat", "compliance", "license", "bank"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "payments", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "crypto"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "crypto"),
      exampleBuyers: [
        { name: "Visa", rationale: "Accelerating crypto strategy—bought CurrencyCloud", maActivity: "Active crypto infrastructure buildout" },
        { name: "Mastercard", rationale: "Acquired CipherTrace for compliance", maActivity: "Building crypto rails through M&A" },
      ],
      archetypeId: "distribution-play",
      qualifierIds: [],
    });
  }

  if (isEnergy) {
    categories.push({
      name: "Storage Integrators (Stem, Fluence)",
      description: `Companies deploying batteries want to own the intelligence layer.`,
      fitScore: calculateBuyerFitScore(combined, ["storage", "battery", "mwh", "gwh", "optimization"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "storage", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "energy"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "energy"),
      exampleBuyers: [
        { name: "Stem Inc", rationale: "Building Athena platform", maActivity: "Public, actively acquiring software" },
        { name: "Fluence (Siemens/AES)", rationale: "Software differentiation for hardware projects", maActivity: "Nispera acquisition" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  if (isFintech && !isInsurance && !isCrypto) {
    categories.push({
      name: "Banking Platform Vendors (FIS, Fiserv)",
      description: `Platform companies with 1000+ bank relationships.`,
      fitScore: calculateBuyerFitScore(combined, ["bank", "platform", "integration", "api", "compliance"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "platform", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "fintech"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "fintech"),
      exampleBuyers: [
        { name: "FIS", rationale: "Adding engagement capabilities to core banking", maActivity: "Regular capability acquisitions" },
        { name: "Fiserv", rationale: "Building out digital banking platform", maActivity: "First Data, Finxact acquisitions" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  // PE Platforms
  const hasRealRevenue = metrics.revenue || metrics.arr || (combined.includes("$") && combined.includes("arr"));
  const hasGrowth = metrics.growth || combined.includes("growth");
  const hasProfitSignals = combined.includes("profit") || combined.includes("margin") || combined.includes("ebitda");

  if (hasRealRevenue && (hasGrowth || hasProfitSignals)) {
    let peName = "PE-Backed Consolidators";
    let peDescription = `Private equity platforms executing buy-and-build strategies.`;
    if (isInsurance) { peName = "Insurance Software Rollups"; peDescription = `PE platforms consolidating insurance software.`; }
    else if (isFintech) { peName = "Fintech Platform Rollups"; peDescription = `PE platforms consolidating fintech point solutions.`; }

    categories.push({
      name: peName,
      description: peDescription,
      fitScore: hasProfitSignals ? 72 : 62,
      fitReasoning: hasProfitSignals
        ? `Your unit economics suggest a platform could acquire you at revenue multiple and improve margins.`
        : `Your growth profile fits a buy-and-build thesis.`,
      strengths: [
        metrics.arr ? `${metrics.arr} revenue adds to platform base` : "Revenue contribution to platform",
        metrics.retention ? `${metrics.retention} retention demonstrates sticky product` : "Customer relationships expand TAM",
        "Team operates well within platform structure",
      ],
      gaps: [
        "Valuation based on revenue multiple with quality adjustments",
        "Earnouts common to bridge valuation gaps",
        "Operations may be standardized post-acquisition",
      ],
      exampleBuyers: [
        { name: "Constellation Software", rationale: "Acquires vertical software", maActivity: "100+ acquisitions" },
        { name: "Vista Equity portfolio", rationale: "Software consolidation focus", maActivity: "Active platform building" },
      ],
      archetypeId: "merge-to-scale",
      qualifierIds: [],
    });
  }

  // Fallback if no sector-specific categories
  if (categories.length === 0) {
    categories.push({
      name: "Platform Vendors",
      description: `Companies that serve your same customers and could embed your capability.`,
      fitScore: 70,
      fitReasoning: `${companyName} could be a feature within a larger platform.`,
      strengths: ["Access to platform's existing customer base", "Technical team and infrastructure", "Go-to-market resources"],
      gaps: ["May have specific integration requirements", "Valuation tied to strategic fit", "Longer due diligence process"],
      exampleBuyers: [
        { name: "Industry platform leaders", rationale: "Adding capabilities to expand wallet share" },
        { name: "Adjacent SaaS vendors", rationale: "Building comprehensive solution" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
    categories.push({
      name: "Strategic Acquirers",
      description: `Larger companies looking to acquire technology, talent, or market position.`,
      fitScore: 60,
      fitReasoning: `Strategic buyers acquire to accelerate their roadmap. ${companyName} fills a gap.`,
      strengths: ["Technology or capability that fills a gap", "Customer relationships", "Team expertise"],
      gaps: ["Integration complexity", "Cultural fit considerations", "Longer evaluation timeline"],
      exampleBuyers: [{ name: "Identify through research", rationale: "Map companies with adjacent products" }],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  return categories.sort((a, b) => b.fitScore - a.fitScore);
}
