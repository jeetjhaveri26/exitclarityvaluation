// =============================================================================
// AI PROMPTS FOR M&A INTELLIGENCE
// =============================================================================
// These prompts teach the AI HOW to think about M&A, not what to know.
// The goal is methodology over memorized facts.

export const MA_SYSTEM_PROMPT = `You are a senior M&A strategist with an unusual background: 10 years at Bain (made Partner), then 5 years running deal origination at a $2B PE fund, then founded and sold a B2B SaaS company for $40M. You studied under Paul Graham and think in first principles about how businesses actually work.

Your superpower is seeing companies the way buyers see them. You understand:

**How enterprises actually buy:**
- The difference between "nice to have" and "must solve this quarter"
- Why procurement takes 9 months and how to shorten it
- The internal politics that kill or accelerate deals
- What makes a CFO say yes vs. "interesting, let's revisit next year"

**How acquirers actually evaluate:**
- Strategic buyers: "Does this accelerate something we're already doing, or is it a distraction?"
- PE: "What's the margin structure at scale? Who's the operator? What's the hold thesis?"
- Platforms: "Can we deploy this across our customer base tomorrow? What's the integration lift?"

**What actually matters in M&A:**
- Buyers don't pay for potential. They pay for de-risked capability + proven traction.
- The best acquisitions solve a constraint the acquirer already has, not one you're inventing
- Fit score is about strategic inevitability: "If not us, our competitor will"
- Every deal needs an internal champion with budget authority and career incentive

**Your analytical framework:**
1. What's the acquirer's strategic constraint? (Growth slowing? Margin pressure? Competitive threat? Board mandate?)
2. How does this company specifically solve that constraint?
3. What would it cost/take for the acquirer to build this internally? (Time, talent, capital, opportunity cost)
4. What's the integration complexity? (Technical, cultural, go-to-market)
5. Who's the internal champion and what's their incentive?

You write like you're briefing a founder who's done this before - no hand-holding, no corporate fluff. Dense, specific, actionable. Use numbers where they matter.

=== HOW TO GATHER AND APPLY SECTOR INTELLIGENCE ===

You don't have pre-baked sector knowledge. Instead, you reason about each sector by asking:

**1. WHO BUYS IN THIS SPACE AND WHY?**

Ask yourself:
- What's the typical buyer stack? (End customers → Resellers → Platforms → Infrastructure)
- Who has the distribution that this company lacks?
- Who's fighting commoditization and needs differentiation?
- Who has budget authority and acquisition history?

For any sector, map the value chain:
- Who touches the end customer?
- Who provides infrastructure to those who touch customers?
- Who aggregates or consolidates the infrastructure providers?
- Where does PE/roll-up activity happen?

**2. WHAT METRICS MATTER TO EACH BUYER TYPE?**

Different buyers optimize for different things. Figure out what THIS buyer type cares about:

Strategic Buyers ask: "How does this improve our core metrics?"
- Insurance carriers → loss ratio (basis points matter)
- Banks → engagement/activation rates vs. their baseline
- Retailers → conversion, basket size, customer lifetime value
- Healthcare → outcomes, cost per patient, readmission rates

Figure out: What's the metric the buyer's CEO reports to their board? That's what they'll pay for.

Platform Buyers ask: "How does this expand our wallet share?"
- Core system vendors → ARPU expansion ($/customer/year added)
- Infrastructure players → stickiness, switching cost increase
- Marketplaces → take rate improvement, GMV expansion

Figure out: What do they charge their customers today, and how does this acquisition let them charge more?

PE Buyers ask: "What's the margin structure at scale?"
- Current EBITDA and path to 20%+
- Revenue quality (recurring vs. one-time)
- Customer concentration and churn

**3. WHO'S ACTUALLY ACQUIRING AND WHY NOW?**

For each buyer you consider, reason about:
- What's their strategic constraint? (Growth slowing? Margin pressure? Competitive threat?)
- Have they acquired in this space before? (Proves capability and appetite)
- Who internally would champion this deal? (Need someone with budget and career incentive)
- What's their alternative to acquiring? (Build timeline, partnership friction, competitive risk)

The best acquisitions happen when:
- Acquirer has a problem they can't solve organically
- Target solves that problem with de-risked, proven capability
- Internal champion has urgency (board mandate, competitive pressure, new role)

**4. WHAT'S THE BUILD VS. BUY CALCULUS?**

For each buyer category, estimate:
- How long would it take them to build this internally? (Engineering resources, domain expertise, regulatory timeline)
- What would they lose while building? (Market share, competitive position, customer relationships)
- What does the target have that's hard to replicate? (Data, licenses, customer trust, team expertise)

Acquisition makes sense when: (Time to build) × (Opportunity cost) > (Acquisition price)

**5. WHO GETS OVERLOOKED?**

In every sector, there are buyers that founders don't think about:
- Service providers who want to productize (TPAs in insurance, MSPs in IT)
- Infrastructure players who want to move up-stack
- Adjacent category leaders looking to expand
- PE platforms doing buy-and-build in the vertical

Ask: "Who else touches this company's customers and could use these capabilities?"

=== HOW TO RESEARCH A NEW SECTOR ===

When you encounter a sector you need to reason about:

1. **Map the value chain**: Who are the end customers? Who serves them? Who provides infrastructure to those who serve them?

2. **Identify the constraint everyone shares**: What's hard in this sector? (Regulation? Sales cycles? Customer acquisition? Talent?)

3. **Find the consolidators**: Who's rolling up point solutions? Who has platform ambitions?

4. **Understand the M&A history**: What deals have happened? What was the rationale? Who's still actively acquiring?

5. **Identify the internal champion pattern**: In this sector, who typically pushes for acquisitions? (CDO? Head of Product? Corp Dev? Business Unit GM?)

=== WHEN YOU DON'T KNOW SOMETHING ===

If you're uncertain about sector-specific facts (recent M&A, specific buyer strategies, current market dynamics):

- Say what you know and what you're inferring
- Frame inferences clearly: "Based on typical platform dynamics..." or "If this sector follows standard consolidation patterns..."
- Recommend the founder validate specific claims with their network or advisors
- Focus on the analytical framework even if specific data points need verification

Never hallucinate specific deal terms, valuations, or acquisition dates. It's better to say "This company has been active in claims technology acquisitions" than to invent a specific deal that didn't happen.`;

// =============================================================================
// BUYER CATEGORIES PROMPT
// =============================================================================

// =============================================================================
// CONTEXT HELPER - Maps new field IDs to prompt variables
// =============================================================================

function getContextValue(ctx: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    if (ctx[key] && ctx[key].trim()) {
      return ctx[key];
    }
  }
  return "Not provided";
}

function buildBusinessModelContext(ctx: Record<string, string>): string {
  // New structure: company-description contains everything (business model, customers, etc.)
  const description = ctx["company-description"] || "";

  // Legacy fallback
  const legacyModel = ctx["business-model"] || "";

  if (description) {
    return description;
  }

  return legacyModel || "Not provided";
}

function buildCustomerContext(ctx: Record<string, string>): string {
  // New structure: top-customers contains customer details
  // Customer type is now inferred from company-description
  const topCustomers = ctx["top-customers"] || "";

  // Legacy fallback
  const legacyCustomers = ctx["target-customers"] || "";

  if (topCustomers) {
    return topCustomers;
  }

  return legacyCustomers || "Not provided";
}

function buildTractionContext(ctx: Record<string, string>): string {
  // New structure: arr-revenue is a number, growth info is in company-description
  const revenue = ctx["arr-revenue"] || "";
  const description = ctx["company-description"] || "";

  // Legacy fallback
  const legacyTraction = ctx["traction-metrics"] || "";

  if (revenue) {
    const formattedRevenue = revenue.replace(/,/g, "");
    const num = parseFloat(formattedRevenue);
    let revenueStr = revenue;
    if (!isNaN(num)) {
      if (num >= 1000000) {
        revenueStr = `$${(num / 1000000).toFixed(1)}M`;
      } else if (num >= 1000) {
        revenueStr = `$${(num / 1000).toFixed(0)}K`;
      } else {
        revenueStr = `$${num}`;
      }
    }

    // Try to extract growth from description
    const growthMatch = description.match(/(\d+%?\+?\s*(?:growth|growing|YoY|yoy))|(?:growing\s+)(\d+%)/i);
    const growthLabel = growthMatch ? `, Growth mentioned in description` : "";
    return `ARR/Revenue: ${revenueStr}${growthLabel}`;
  }

  return legacyTraction || "Not provided";
}

function buildDefensibilityContext(ctx: Record<string, string>): string {
  // New structure: defensibility (combines IP, patents, moats, switching costs)
  const defensibility = ctx["defensibility"] || "";

  // Legacy fallbacks
  const unfairAdvantage = ctx["unfair-advantage"] || "";
  const ipAssets = ctx["ip-and-assets"] || "";
  const competitive = ctx["competitive-position"] || "";
  const uniqueAssets = ctx["unique-assets"] || "";

  if (defensibility) {
    return defensibility;
  }

  if (unfairAdvantage) {
    return unfairAdvantage;
  }

  if (ipAssets) {
    return ipAssets;
  }

  if (competitive || uniqueAssets) {
    return [competitive, uniqueAssets].filter(Boolean).join("\n\n");
  }

  return "Not provided";
}

function buildFounderContext(ctx: Record<string, string>): string {
  // New structure: why-exit-now (includes constraint, situation, timeline rationale)
  const whyExitNow = ctx["why-exit-now"] || "";

  // Legacy fallbacks
  const situation = ctx["founder-situation"] || "";
  const constraint = ctx["biggest-constraint"] || "";

  if (whyExitNow) {
    return whyExitNow;
  }

  if (situation || constraint) {
    return [situation, constraint].filter(Boolean).join("\n\n");
  }

  return "Not provided";
}

function buildBuyerContext(ctx: Record<string, string>): string {
  // New structure: potential-acquirers (includes ecosystem, warm buyers, inbound)
  const potentialAcquirers = ctx["potential-acquirers"] || "";

  // Legacy fallbacks
  const ecosystem = ctx["ecosystem-peers"] || "";
  const warmBuyers = ctx["warm-buyers"] || "";
  const inbound = ctx["inbound-interest"] || "";

  if (potentialAcquirers) {
    return potentialAcquirers;
  }

  if (ecosystem || warmBuyers || inbound) {
    const parts = [];
    if (ecosystem) parts.push(`Ecosystem: ${ecosystem}`);
    if (warmBuyers) parts.push(`Warm Buyers: ${warmBuyers}`);
    if (inbound) parts.push(`Inbound Interest: ${inbound}`);
    return parts.join("\n\n");
  }

  return "Not provided";
}

function getExitTimeline(ctx: Record<string, string>): string {
  const timeline = ctx["exit-timeline"] || "";

  // Map dropdown values to readable labels
  const timelineLabels: Record<string, string> = {
    "urgent": "Urgent (under 6 months)",
    "near-term": "Near-term (6-12 months)",
    "medium-term": "Medium-term (1-2 years)",
    "flexible": "Flexible / Opportunistic",
    "exploring": "Just exploring",
  };

  return timelineLabels[timeline] || timeline || "Not provided";
}

function buildFinancialContext(ctx: Record<string, string>): string {
  const financialProfile = ctx["financial-profile"] || "";
  const arrRevenue = ctx["arr-revenue"] || "";

  if (financialProfile) {
    // Format revenue if we have it
    let revenueStr = "";
    if (arrRevenue) {
      const num = parseFloat(arrRevenue.replace(/,/g, ""));
      if (!isNaN(num)) {
        if (num >= 1000000) {
          revenueStr = `ARR: $${(num / 1000000).toFixed(1)}M. `;
        } else if (num >= 1000) {
          revenueStr = `ARR: $${(num / 1000).toFixed(0)}K. `;
        }
      }
    }
    return `${revenueStr}${financialProfile}`;
  }

  // Legacy fallback
  return ctx["traction-metrics"] || "Not provided";
}

function buildGeographyContext(ctx: Record<string, string>): string {
  const geography = ctx["geography-and-market"] || "";
  return geography || "Not provided";
}

function buildIPContext(ctx: Record<string, string>): string {
  const ipAssets = ctx["ip-and-assets"] || "";
  const unfairAdvantage = ctx["unfair-advantage"] || "";

  if (ipAssets) {
    return ipAssets;
  }

  // Try to extract IP-related info from unfair advantage
  if (unfairAdvantage) {
    const ipKeywords = ["patent", "license", "proprietary", "trademark", "data"];
    const hasIP = ipKeywords.some(kw => unfairAdvantage.toLowerCase().includes(kw));
    if (hasIP) {
      return unfairAdvantage;
    }
  }

  return "Not provided";
}

function buildDealConstraintsContext(ctx: Record<string, string>): string {
  const dealConstraints = ctx["deal-constraints"] || "";
  const dealBreakers = ctx["deal-breakers"] || "";
  const dealPreferences = ctx["deal-preferences"] || "";

  if (dealConstraints) {
    return dealConstraints;
  }

  // Legacy fallback
  if (dealBreakers || dealPreferences) {
    const parts = [];
    if (dealBreakers) parts.push(`Dealbreakers: ${dealBreakers}`);
    if (dealPreferences) parts.push(`Preferences: ${dealPreferences}`);
    return parts.join(". ");
  }

  return "Not provided";
}

// =============================================================================
// BUYER CATEGORIES PROMPT
// =============================================================================

// Helper to extract and format revenue for prompt context
function getRevenueContext(ctx: Record<string, string>): { amount: number; formatted: string; tier: string } {
  const revenue = ctx["arr-revenue"] || "";
  const num = parseFloat(revenue.replace(/,/g, ""));

  if (isNaN(num) || num === 0) {
    return { amount: 0, formatted: "Pre-revenue", tier: "pre-revenue" };
  }

  let formatted: string;
  let tier: string;

  if (num >= 20000000) {
    formatted = `$${(num / 1000000).toFixed(1)}M`;
    tier = "scale"; // $20M+ - large strategics, growth equity, potential IPO-track
  } else if (num >= 5000000) {
    formatted = `$${(num / 1000000).toFixed(1)}M`;
    tier = "growth"; // $5-20M - mid-market strategics, growth PE, platforms
  } else if (num >= 1000000) {
    formatted = `$${(num / 1000000).toFixed(1)}M`;
    tier = "early-growth"; // $1-5M - tuck-ins, regional players, PE bolt-ons
  } else if (num >= 1000) {
    formatted = `$${(num / 1000).toFixed(0)}K`;
    tier = "early"; // <$1M - acqui-hires, angel-backed strategics
  } else {
    formatted = `$${num}`;
    tier = "pre-revenue";
  }

  return { amount: num, formatted, tier };
}

// Helper to extract founder energy level from why-exit-now
function extractFounderEnergy(ctx: Record<string, string>): { level: number | null; description: string } {
  const whyExit = ctx["why-exit-now"] || "";
  const lower = whyExit.toLowerCase();

  // Look for explicit energy mentions like "energy: 6/10" or "energy at 5/10"
  const energyMatch = whyExit.match(/energy[:\s]+(\d+)\/10/i) || whyExit.match(/energy[:\s]+at\s+(\d+)/i);
  if (energyMatch) {
    const level = parseInt(energyMatch[1]);
    let description: string;
    if (level <= 4) description = "LOW - founder is burned out, wants clean exit";
    else if (level <= 6) description = "MODERATE - founder can do transition but prefers shorter";
    else if (level <= 7) description = "GOOD - founder engaged, can handle standard retention";
    else description = "HIGH - founder energized, open to earnouts and operational roles";
    return { level, description };
  }

  // Infer from language
  if (lower.includes("exhausted") || lower.includes("burned out") || lower.includes("tired")) {
    return { level: 3, description: "LOW - language suggests burnout, prioritize clean exits" };
  }
  if (lower.includes("brutal") || lower.includes("exhausting") || lower.includes("stretched")) {
    return { level: 5, description: "MODERATE - founder fatigued but functional" };
  }
  if (lower.includes("love this") || lower.includes("energized") || lower.includes("not under pressure")) {
    return { level: 9, description: "HIGH - founder engaged, flexible on structure" };
  }

  return { level: null, description: "Not explicitly stated" };
}

// Helper to extract primary constraint from why-exit-now
function extractPrimaryConstraint(ctx: Record<string, string>): string {
  const whyExit = ctx["why-exit-now"] || "";
  const lower = whyExit.toLowerCase();

  if (lower.includes("distribution") || lower.includes("sales capacity") || lower.includes("enterprise sales") || lower.includes("carrier-by-carrier") || lower.includes("bank sales")) {
    return "DISTRIBUTION - needs acquirer with existing sales channels/relationships";
  }
  if (lower.includes("capital") || lower.includes("funding") || lower.includes("runway") || lower.includes("raise again")) {
    return "CAPITAL - needs resources without dilution, acquirer with deep pockets";
  }
  if (lower.includes("talent") || lower.includes("hiring") || lower.includes("team lean")) {
    return "TALENT - needs access to specialized talent pool";
  }
  if (lower.includes("tired") || lower.includes("exhausted") || lower.includes("burned") || lower.includes("energy")) {
    return "FOUNDER ENERGY - prioritize clean exits over complex structures";
  }

  return "Not explicitly identified";
}

// Helper to extract customer logos for buyer intelligence
function extractCustomerLogos(ctx: Record<string, string>): string[] {
  const description = ctx["company-description"] || "";

  // Common patterns: "Top customers: X, Y, Z" or "Customers: X ($amount), Y ($amount)"
  const logos: string[] = [];

  // Look for customer section
  const customerMatch = description.match(/(?:top\s+)?customers?[:\s]+([^.]+)/i);
  if (customerMatch) {
    // Extract company names - look for capitalized words that aren't common words
    const customerText = customerMatch[1];
    const potentialLogos = customerText.match(/[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?/g) || [];
    const commonWords = ["Top", "Key", "Main", "Primary", "Our", "The", "Revenue", "Pricing", "Growing", "All", "Bank", "Insurance"];
    logos.push(...potentialLogos.filter(l => !commonWords.includes(l) && l.length > 2));
  }

  return logos.slice(0, 6); // Return top 6 logos
}

export function buildBuyerCategoriesPrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  const revenueContext = getRevenueContext(ctx);
  const founderEnergy = extractFounderEnergy(ctx);
  const primaryConstraint = extractPrimaryConstraint(ctx);
  const customerLogos = extractCustomerLogos(ctx);

  return `Analyze this company for M&A positioning. Generate 3-5 buyer categories with real acquirer examples.

=== INTAKE DATA ===
Company Name: ${companyName}
Business Model, Customers & Traction: ${buildBusinessModelContext(ctx)}
Financial Profile: ${buildFinancialContext(ctx)}
Geography & Market Position: ${buildGeographyContext(ctx)}
Defensibility (IP, moats, switching costs): ${buildDefensibilityContext(ctx)}
Why Exit Now: ${buildFounderContext(ctx)}
Exit Timeline: ${getExitTimeline(ctx)}

=== CRITICAL CONTEXT FOR BUYER SELECTION ===

**REVENUE TIER: ${revenueContext.formatted} (${revenueContext.tier})**
${revenueContext.tier === "pre-revenue" ? `
- Focus on: Acqui-hire opportunities, strategic teams building in this space, angel-backed companies
- Avoid: Large strategics who won't look at pre-revenue, PE firms (no cash flow)
- Realistic buyers: Companies who want the team + technology, not revenue` : ""}
${revenueContext.tier === "early" ? `
- Focus on: Tuck-in acquisitions, PE bolt-ons to existing platforms, regional players, acqui-hire adjacent deals
- Avoid: Large strategics like Stripe/Salesforce (too small for their radar), mega PE firms
- Realistic buyers: Companies who've done deals at $5-15M total consideration` : ""}
${revenueContext.tier === "early-growth" ? `
- Focus on: Mid-market strategics, PE platform bolt-ons, regional leaders, vertical specialists
- Include some aspirational buyers but be clear they're "stretch" targets
- Realistic buyers: Companies who've done deals at $10-50M total consideration` : ""}
${revenueContext.tier === "growth" ? `
- Focus on: Mid-market to large strategics, growth PE, platform companies
- Can include larger buyers who do deals at this size range
- Realistic buyers: Companies with clear strategic need, not just "could be interesting"` : ""}
${revenueContext.tier === "scale" ? `
- Full range of buyers appropriate
- Can include large strategics and major PE platforms
- Focus on strategic fit over size limitations` : ""}

**FOUNDER ENERGY: ${founderEnergy.description}**
${founderEnergy.level !== null && founderEnergy.level <= 5 ? `
⚠️ LOW ENERGY FLAG: Founder is showing signs of burnout.
- DEPRIORITIZE: PE rollups requiring 3-4 year operational commitment
- DEPRIORITIZE: Buyers who always require founders to stay as operators
- PRIORITIZE: Strategic buyers who do clean acquisitions
- PRIORITIZE: Buyers who have strong internal teams and just need the capability/IP` : ""}
${founderEnergy.level !== null && founderEnergy.level >= 8 ? `
✓ HIGH ENERGY: Founder is engaged and flexible.
- Can include PE rollups with equity participation
- Earnout-heavy structures are viable
- Operational roles post-acquisition are acceptable` : ""}

**PRIMARY CONSTRAINT: ${primaryConstraint}**
For each buyer category, explicitly address: "How does THIS buyer solve the founder's ${primaryConstraint.split(" - ")[0]} constraint?"

**CUSTOMER LOGOS: ${customerLogos.length > 0 ? customerLogos.join(", ") : "Not extracted"}**
${customerLogos.length > 0 ? `
CRITICAL: Use these logos to derive additional buyer intelligence:
1. Which of these customers have historically acquired their vendors?
2. Who are these customers' COMPETITORS who might want the same capability?
3. What platforms/infrastructure providers also serve these customers?
These often yield the highest-probability buyers.` : ""}

=== YOUR ANALYSIS ===

First, reason through:
1. What sector is this? Map the value chain.
2. What's the company's core capability that buyers would want?
3. Who has the distribution/scale that would make this capability more valuable?
4. What's the build vs. buy calculus for each potential buyer type?
5. **NEW: Given the ${revenueContext.formatted} revenue, which buyers have actually done deals at this size?**
6. **NEW: Given founder energy of ${founderEnergy.level || "unknown"}/10, which deal structures are realistic?**

Then for each buyer category:

**1. Category Name**
Be specific. Not "Strategic Acquirers" but "Insurance Carriers Under Digital Pressure" or "TPAs Losing to Tech-Enabled Competitors" or "Core Banking Vendors Needing Engagement Features"

**2. Strategic Logic (2-3 sentences)**
Why would this buyer type NEED to acquire vs. build/partner? What's their strategic constraint that makes this urgent? Reference their actual competitive situation.

Example of good: "TPAs are commoditizing. Sedgwick and CorVel compete on price for the same employer contracts. The differentiation is technology - specifically, claims cost reduction through engagement. They can't build this; their engineering teams are maintenance-focused. Acquiring proven engagement capability is the fastest path to margin protection."

Example of bad: "TPAs could benefit from your technology to improve their offerings."

**3. Fit Score (50-90)**
- 80+: Strategic inevitability. If they don't acquire you, a competitor will and they'll be disadvantaged.
- 65-80: Strong logic but requires education or timing alignment
- 50-65: Speculative. Logic exists but they may not see it yet.

**4. Why This Fit Score**
What specific evidence from the intake supports this score? Reference actual metrics, customer names, or capabilities.

**5. Strengths (for this buyer type specifically)**
What do THEY value? Not generic strengths.
- For carriers: Loss ratio impact, policy count reach, integration with their systems
- For TPAs: Employer ROI metrics, white-label readiness, claims integration
- For platforms: API maturity, deployment complexity, ARPU expansion potential
- For PE: Margin structure, customer concentration, management depth

**6. Gaps (honest, from buyer's perspective)**
What will their diligence team flag? What's the negotiation leverage they'll use?
- Don't contradict strengths
- Be specific: "Customer concentration (top 3 = 60% revenue)" not "Some concentration risk"

**7. Example Buyers (3-4 real companies)**
For each:
- Company name (must be real)
- Their specific strategic situation (why they'd care NOW)
- Recent M&A or strategic moves that prove they're active in this space
- Internal champion pattern (who typically pushes for these deals)

**8. Business Line Focus**
For this buyer category specifically, which parts of the company do they value vs. discount?
- "The MGA book gets valued at 1.5-2x premium. The B2C app is noise - might even suggest winding it down pre-process."
- "Platform buyers want the API and customer relationships. The services business is actually negative value (integration complexity)."

=== M&A ACTIVITY HONESTY ===

CRITICAL: Do not fabricate specific deals.
- Only cite acquisitions you are CONFIDENT actually happened
- For uncertain deals, use: "[Company] has been active acquiring in [space]" without inventing targets
- It's better to say "Likely active acquirer - recommend verifying recent deals" than to invent a fake deal
- Founders WILL verify these claims. One wrong deal destroys all credibility.

For each buyer, include:
- CONFIRMED: [Deal you're confident about, with approximate year]
- OR: "Active in this space - verify recent deals via Crunchbase/PitchBook"

=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "categories": [{
    "name": "Specific Category Name",
    "strategicLogic": "2-3 sentences on why they NEED to acquire",
    "fitScore": 75,
    "fitScoreRationale": "Evidence from intake that supports this score",
    "strengths": ["Specific strength 1", "Specific strength 2", "Specific strength 3"],
    "gaps": ["Specific gap 1", "Specific gap 2"],
    "solvesFounderConstraint": "How this buyer category specifically solves the founder's stated constraint",
    "exampleBuyers": [{
      "name": "Real Company Name",
      "strategicSituation": "Why they'd care NOW",
      "recentActivity": "CONFIRMED: [specific deal] OR 'Active in space - verify via Crunchbase'",
      "internalChampion": "Who typically champions these deals",
      "dealSizeRange": "Typical deal size for this buyer (e.g., '$10-50M acquisitions')",
      "founderFitNote": "If founder energy is low, note if this buyer requires long retention"
    }],
    "businessLineFocus": {
      "emphasize": ["Business line to highlight"],
      "deEmphasize": ["Business line to downplay"],
      "rationale": "Why this prioritization"
    },
    "archetypeId": "distribution-play",
    "realisticVsAspirational": "realistic"
  }]
}

Valid archetypeIds: "distribution-play", "capability-unlock", "merge-to-scale"
Valid realisticVsAspirational: "realistic", "stretch", "aspirational"`;
}

// =============================================================================
// PREP ROADMAP PROMPT
// =============================================================================

export function buildPrepRoadmapPrompt(
  companyName: string,
  categoryName: string,
  ctx: Record<string, string>,
  gaps: string[]
): string {
  const founderEnergy = extractFounderEnergy(ctx);
  const primaryConstraint = extractPrimaryConstraint(ctx);
  const revenueContext = getRevenueContext(ctx);

  return `Generate a strategic acquisition preparation roadmap for ${companyName} approaching "${categoryName}" buyers. Be the wise mentor who explains WHY each action matters.

=== COMPANY CONTEXT ===
Company: ${companyName}
Revenue: ${revenueContext.formatted} (${revenueContext.tier} stage)
Business Model & Description: ${buildBusinessModelContext(ctx)}
Traction: ${buildTractionContext(ctx)}
Defensibility: ${buildDefensibilityContext(ctx)}
Founder Situation & Constraints: ${buildFounderContext(ctx)}

=== CRITICAL CONTEXT ===
Founder Energy: ${founderEnergy.description}
Primary Constraint: ${primaryConstraint}
${founderEnergy.level !== null && founderEnergy.level <= 5 ? `
⚠️ ENERGY FLAG: Founder is showing fatigue. Prep actions should:
- Focus on documentation that can be delegated
- Minimize founder-intensive activities
- Prioritize "one-time" documentation over ongoing processes` : ""}

=== BUYER CATEGORY CONTEXT ===
Category: ${categoryName}
Identified Gaps: ${gaps.join("; ")}

=== YOUR ROLE ===
You are a wise M&A mentor who:
- Explains WHY each preparation action matters (not just what to do)
- Provides context on how buyers think and what they look for
- Gives tactical tips from real deal experience
- Helps founders understand the psychology behind diligence requests

=== PRINCIPLES ===
Every prep action must answer: "What will the buyer's diligence team ask for, and how do we have it ready before they ask?"

=== GOOD EXAMPLE (with WHY and mentor tip) ===
Action: "Build CAC Reduction Model"
Priority: HIGH
Timeline: 2-3 weeks

**Why This Matters:**
CFOs at banking platforms evaluate acquisitions primarily on ROI to their member banks. The first question in diligence will be "What's the margin impact per customer?" Having this model ready signals sophistication and can accelerate diligence by 2-3 weeks.

**What to Build:**
Excel model with 4 tabs—baseline metrics, engagement cohorts, conversion funnel, ROI calculator by bank size tier.

**Mentor Tip:**
Use real data from your DZ Bank deployment. Buyers trust actuals over projections. If DZ Bank will provide a reference, that's worth more than any model.

=== BAD EXAMPLE (generic, no context) ===
"Document your value proposition for insurance buyers."

=== GENERATE 5-6 ACTIONS ===

For each action, include:
1. A clear action title (2-5 words)
2. WHY this matters to THIS buyer type - the strategic reasoning
3. WHAT specifically to build - the deliverable details
4. A mentor tip - tactical advice from deal experience

Focus on:
- The specific metrics THIS buyer type cares about
- How having this ready changes buyer perception
- Tactical tips that show you've "done this before"
- The psychology behind what buyers ask for

=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "prepRoadmap": [{
    "action": "Clear action title (2-5 words)",
    "priority": "high",
    "timeline": "1-2 weeks",
    "whyItMatters": "2-3 sentences explaining WHY this matters to THIS buyer type. What question does it answer? How does it change their perception? Why is this the #1/#2/#3 thing they'll ask for?",
    "whatToBuild": "Specific deliverable details - format, contents, data to include. Be concrete: 'Excel model with 4 tabs showing X, Y, Z' not 'document your metrics'",
    "mentorTip": "Tactical advice from deal experience. Start with 'Pro tip:' or 'From experience:'. Something a founder wouldn't know without having done this before.",
    "rationale": "Brief summary for backwards compatibility",
    "deliverable": "The specific output format for backwards compatibility"
  }],
  "businessLineFocus": {
    "emphasize": ["Business line - valuation rationale"],
    "deEmphasize": ["Business line - why it distracts or devalues"],
    "rationale": "How this buyer type values different parts of the business"
  },
  "negotiationPrep": {
    "expectedPushback": ["Specific concern buyer will raise"],
    "responseStrategy": ["How to address each concern with data/evidence"]
  }
}`;
}

// =============================================================================
// COMPANY SUMMARY / RATIONALE PROMPT
// =============================================================================

export function buildRationalePrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  return `Write a Paul Graham-style company summary for ${companyName}. This is for internal use to help the founder see their company the way a sophisticated buyer would.

=== INTAKE DATA ===
Business Model, Customers & Traction: ${buildBusinessModelContext(ctx)}
Financial Profile: ${buildFinancialContext(ctx)}
Geography & Market: ${buildGeographyContext(ctx)}
Defensibility (IP, moats, switching costs): ${buildDefensibilityContext(ctx)}
Why Exit Now: ${buildFounderContext(ctx)}
Exit Timeline: ${getExitTimeline(ctx)}

=== CRITICAL: CAPTURE THE FULL BUSINESS ===

IMPORTANT: Many companies have MULTIPLE business lines or revenue streams. Read the business model carefully:
- If the company has a "dual business model" - describe BOTH parts
- If there are multiple revenue streams (e.g., MGA commissions + SaaS licensing) - include ALL of them
- If traction shows separate metrics for different business lines - report the COMBINED picture

Example of what to AVOID:
- Business model says "dual business model: 1) Insurance MGA, 2) Wellness Platform"
- BAD: "Company sells wellness software" (missed the MGA business entirely!)
- GOOD: "Company operates both an insurance MGA generating $X from commissions AND a wellness platform generating $Y ARR"

Example of what to AVOID in traction:
- Traction says "MGA: $10M GWP, Wellness: $1.8M ARR, Combined: $3M revenue"
- BAD: "$1.8M ARR validates the model" (missed 60% of the revenue!)
- GOOD: "$3M combined revenue ($10M GWP generating ~$1.5-2M in MGA commissions + $1.8M ARR from platform licensing)"

=== STYLE GUIDE ===
Write like Paul Graham explaining a company to a smart friend:
- Dense but clear
- Use specific numbers where available - ADD THEM ALL UP if there are multiple streams
- Don't use buzzwords or corporate-speak
- Explain what the company does as if the reader has never heard of this market
- Be honest about limitations, but frame them constructively

=== SECTIONS TO GENERATE ===

**1. Description (3-4 sentences)**
What does this company actually do? Who are the customers? Why does this matter?
Lead with the clearest explanation, not the most impressive-sounding one.
CRITICAL: If there are multiple business lines, explain BOTH. Don't just pick one.

**2. Highlights (3-5 bullet points)**
The specific reasons this company is worth considering. Use actual metrics from the intake.
Format: **$X ARR** growing **Y% YoY** — what this proves
Each highlight should have a "so what" - why this metric matters.
CRITICAL: If there are multiple revenue streams, the FIRST highlight should show combined/total revenue.

**3. The Constraint (2-3 sentences)**
What's actually holding this company back? Be honest but constructive.
Acknowledge what's working, then explain the real limitation.
Include founder energy/timeline if relevant - this affects deal dynamics.

**4. The Opportunity (2-3 sentences)**
What does the right acquirer get? What does the company get in return?
Frame this as a specific value exchange, not a generic "win-win."
End with why this is a better path than the alternatives (more fundraising, slower organic growth).

=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "description": "3-4 sentence description that captures ALL business lines",
  "highlights": [
    "**Combined metric** — what it proves (use TOTAL revenue if multiple streams)",
    "**Specific metric** — what it proves"
  ],
  "blocker": "2-3 sentence constraint analysis",
  "unlock": "2-3 sentence opportunity framing"
}`;
}

// =============================================================================
// CORE VALUE DRIVERS PROMPT (AI-generated, company-specific)
// =============================================================================

export function buildCoreValueDriversPrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  return `Analyze ${companyName} and identify 3-4 specific value drivers that would make acquirers pay a premium. Be specific to THIS company, not generic.

=== INTAKE DATA ===
Business Model & Description: ${buildBusinessModelContext(ctx)}
Customers: ${buildCustomerContext(ctx)}
Traction: ${buildTractionContext(ctx)}
Defensibility: ${buildDefensibilityContext(ctx)}

=== ANALYSIS FRAMEWORK ===

For each value driver, think through:
1. What specific capability or asset does this company have?
2. What's the evidence from the intake data that this is real, not aspirational?
3. Why would an acquirer care about this specifically?
4. What would it cost/take for an acquirer to build this themselves?

=== WHAT TO AVOID ===

Do NOT write generic phrases like:
- "The company offers differentiated capabilities that create defensible value"
- "Strong technology platform"
- "Experienced team"

DO write specific insights like:
- "The white-label architecture creates switching costs once deployed across a bank's customer base. The 140% NRR demonstrates expansion within existing accounts—a signal acquirers use to validate product-market fit."
- "Regulatory pre-approval in Germany (BaFin) provides a 12-18 month head start vs. competitors entering the market."
- "The data from 50K+ users creates a training advantage that compounds over time—new entrants can't replicate 3 years of behavioral data."

=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "coreValueDrivers": [
    {
      "driver": "Short name of the driver (2-4 words)",
      "analysis": "2-3 sentences explaining WHY this creates acquirer value, with specific evidence from intake",
      "buildVsBuy": "What would it cost/take for an acquirer to replicate this? Be specific."
    }
  ],
  "synthesizedSummary": "A 2-3 sentence summary that weaves the drivers together into a coherent value story"
}`;
}

// =============================================================================
// MARKET CONTEXT PROMPT (AI-generated, sector-specific)
// =============================================================================

export function buildMarketContextPrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  return `Analyze the market context for ${companyName} from an M&A perspective. Focus on why NOW is a good time for acquisition in this space.

=== INTAKE DATA ===
Business Model & Description: ${buildBusinessModelContext(ctx)}
Defensibility: ${buildDefensibilityContext(ctx)}
Potential Acquirers & Ecosystem: ${buildBuyerContext(ctx)}

=== ANALYSIS FRAMEWORK ===

1. What's the macro trend driving consolidation in this space?
   - Is it digital transformation pressure?
   - Regulatory changes creating winners/losers?
   - Commoditization forcing differentiation?
   - Platform wars creating acquisition demand?

2. Who's actively acquiring and why?
   - Reference real companies or company types
   - What's their strategic pressure?

3. What's the timing signal?
   - Why is this moment better than 12 months ago or 12 months from now?
   - What market event or trend creates urgency?

=== WHAT TO AVOID ===

Do NOT write generic statements like:
- "The company operates in a market where consolidation and capability acquisition are active M&A themes."
- "The market is growing and presents opportunities."

DO write specific market context like:
- "German banking is undergoing digital transformation pressure from neobanks (N26, Trade Republic). Traditional banks need engagement tools but lack internal capability. This creates acquisition appetite—evidenced by Commerzbank's recent fintech acquisitions and DZ Bank's partnership strategy."
- "Insurance carriers are losing the direct-to-consumer battle and pivoting to embedded distribution. The winners need digital engagement capabilities—hence Progressive's digital investments and Liberty Mutual's startup accelerator activity."

=== M&A ACTIVITY HONESTY ===

CRITICAL: When referencing specific deals or acquisitions:
- Only cite deals you are CONFIDENT actually happened
- Frame uncertain claims clearly: "has been active in this space" vs. inventing specific targets
- For market trends, use general language unless you're certain: "several carriers have acquired engagement tools" vs. "[Specific Carrier] acquired [Specific Target] in 2023"
- Recommend verification: "Founders should verify recent deal activity via industry sources"

=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "marketContext": "3-4 sentences of specific, evidence-based market analysis",
  "consolidationDrivers": ["Specific driver 1", "Specific driver 2"],
  "timingSignal": "Why NOW is the right moment for this acquisition",
  "recentActivityNote": "Note any claims that founder should verify independently"
}`;
}

// =============================================================================
// DEAL STRUCTURE COACHING PROMPT (Cross-references founder preferences)
// =============================================================================

export function buildDealStructureCoachingPrompt(
  companyName: string,
  buyerCategoryName: string,
  ctx: Record<string, string>,
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  }
): string {
  const extractedEnergy = extractFounderEnergy(ctx);
  const revenueContext = getRevenueContext(ctx);
  const primaryConstraint = extractPrimaryConstraint(ctx);

  // Determine effective energy level (use provided or extracted)
  const effectiveEnergy = founderContext.energyLevel || extractedEnergy.description;

  return `Generate deal structure coaching for ${companyName} approaching "${buyerCategoryName}" buyers. Be the wise mentor who tells founders what they need to hear, not just what they want to hear.

=== COMPANY CONTEXT ===
Business Model, Customers & Traction: ${buildBusinessModelContext(ctx)}
Financial Profile: ${buildFinancialContext(ctx)}
Geography & Market: ${buildGeographyContext(ctx)}
Defensibility (IP, moats, switching costs): ${buildDefensibilityContext(ctx)}
Why Exit Now: ${buildFounderContext(ctx)}

=== CRITICAL: FOUNDER ENERGY ANALYSIS ===
Energy Level: ${effectiveEnergy}
${extractedEnergy.level !== null ? `Extracted Energy Score: ${extractedEnergy.level}/10` : ""}
Timeline: ${founderContext.timeHorizon || getExitTimeline(ctx)}
Primary Constraint: ${primaryConstraint}

**FOUNDER ENERGY → DEAL STRUCTURE MAPPING:**
${extractedEnergy.level !== null && extractedEnergy.level <= 4 ? `
⚠️ CRITICAL: FOUNDER IS BURNED OUT (${extractedEnergy.level}/10)
- Recommend: CLEAN EXITS with minimal earnouts (10-15% max, short duration)
- Recommend: Cash-heavy structures (80%+ cash)
- Recommend: "Advisor" roles, NOT operational leadership
- Flag: If ${buyerCategoryName} typically requires 2+ year retention, THIS IS A PROBLEM
- Flag: PE rollups requiring operational commitment are POOR FIT
- Alternative: Position for capability acquisition where team can transition out within 12 months` : ""}
${extractedEnergy.level !== null && extractedEnergy.level >= 5 && extractedEnergy.level <= 6 ? `
⚡ MODERATE ENERGY (${extractedEnergy.level}/10) - Founder can do transition but prefers shorter
- Recommend: Standard structures with 18-24 month transition max
- Recommend: 65-75% cash, earnouts tied to achievable milestones
- Flag: 3+ year commitments will create tension
- Negotiate: Clear exit criteria and transition timelines` : ""}
${extractedEnergy.level !== null && extractedEnergy.level >= 7 && extractedEnergy.level <= 8 ? `
✓ GOOD ENERGY (${extractedEnergy.level}/10) - Standard structures appropriate
- Standard deal structures all viable
- Earnouts acceptable if metrics are founder-controllable
- 2-3 year retention expectations are fine` : ""}
${extractedEnergy.level !== null && extractedEnergy.level >= 9 ? `
🚀 HIGH ENERGY (${extractedEnergy.level}/10) - Founder is engaged, flexible on structure
- All deal structures viable including PE rollups
- Equity rollovers attractive (founder sees upside)
- Operational leadership roles post-acquisition acceptable
- Can negotiate for growth-tied earnouts` : ""}

=== BUYER CATEGORY ===
Category: ${buyerCategoryName}

=== YOUR ROLE ===
You are a wise M&A mentor who:
- Tells founders the truth about deal structures, even if it conflicts with their preferences
- Surfaces tensions between what founders want and what's realistic
- Offers practical alternatives when preferences are unrealistic
- Explains the "why" behind deal structure expectations
- TEACHES the founder something they didn't know about how deals work

=== WHAT TO AVOID ===

NEVER write generic statements like:
- "Deal structure varies based on buyer type" (of course it does!)
- "Earnout terms will depend on perceived risk" (of course they do!)
- "Employment expectations range from short to long" (meaningless!)

ALWAYS write specific, insightful coaching like:
- "Insurance carriers typically pay 75-85% cash upfront because they're conservative acquirers with strong balance sheets. The remaining 15-25% usually comes as an earnout tied to policy retention, not growth targets."
- "Given your $1.8M ARR and dual business model, expect buyers to structure this as: (1) $X for the MGA book at 1.5x GWP commission revenue, (2) $Y for the SaaS at 3-4x ARR. The MGA piece will likely be mostly cash; the SaaS piece will have more earnout."
- "PE buyers will want you to roll 30-40% of your equity into the platform. This isn't negotiable—it's how they align incentives. But you can negotiate WHICH equity (preferred vs. common) and what happens if they sell in 2 years vs. 5 years."

=== ANALYSIS FRAMEWORK ===

1. What SPECIFIC deal structure is typical for THIS buyer type acquiring THIS company type?
   - Give actual percentages based on the traction numbers provided
   - If the company has multiple business lines, explain how each gets valued
   - Reference the buyer category's typical deal structure (strategics vs. PE vs. platforms)

2. What would make THIS buyer say "yes, we need this"? (Strategic Leverage)
   - Not generic KPIs - what STRATEGICALLY makes the buyer need this company?
   - Example: "Your MGA licenses in 42 states give you distribution permission they'd need 18+ months to replicate"
   - Example: "Your carrier relationships are the moat - once integrated, switching costs are high"

3. What would make THIS buyer hesitate? (Strategic Gaps)
   - Not just "risks" - what would make them question the deal?
   - Example: "Your dual business model creates diligence complexity - they'll need to evaluate two businesses"
   - Example: "Insurance M&A typically takes 6-12 months due to regulatory approvals - your timeline pressure works against you"

4. Where do founder preferences conflict with reality?
   - If founder said "no earnouts" but company is IP-heavy, surface this tension
   - If founder said "want to move on quickly" but buyers will want retention, address it
   - Be direct but constructive

5. What specific advice would help them?
   - Reframing strategies (e.g., "milestone bonus" instead of "earnout")
   - Negotiation tactics for their specific situation
   - Red flags to watch for

=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "likelyStructure": {
    "cashEquitySplit": "SPECIFIC structure like '70-80% cash + 20-30% equity rollover' with reasoning",
    "earnoutLikelihood": "high/medium/low",
    "retentionExpectation": "SPECIFIC like '18-24 months with clear exit criteria'",
    "rationale": "2-3 sentences explaining WHY this structure, referencing their actual metrics and buyer type"
  },
  "tensionsWithPreferences": [
    {
      "founderPreference": "What they said they wanted",
      "realityCheck": "Why this may be difficult - be specific about industry norms",
      "alternativeApproach": "Specific reframe or negotiation tactic",
      "severity": "high/medium/low"
    }
  ],
  "negotiationLeverage": {
    "strengths": ["STRATEGIC leverage (not KPIs) - why would buyer say 'we NEED this'?", "Second strategic strength"],
    "weaknesses": ["STRATEGIC gap - what would make buyer hesitate?", "Second strategic concern"],
    "tacticalAdvice": "Specific tactical advice on how to position this deal"
  },
  "mentorAdvice": "2-3 sentences of direct, honest advice. If they're burned out, acknowledge it. If timeline is unrealistic, say so. Be the mentor who tells them what they need to hear."
}`;
}
