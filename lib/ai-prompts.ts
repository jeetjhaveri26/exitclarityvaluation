// =============================================================================
// AI PROMPTS FOR M&A INTELLIGENCE
// =============================================================================
//
// ARCHITECTURE (as of 2025-02-05):
//   API Call = MASTER_PROMPT + Stage-Specific Prompt
//
// The MASTER_PROMPT is imported from ./prompts/index.ts
// Stage-specific prompts (buildXxxPrompt functions) are defined below.
// Each stage prompt is concatenated with the master prompt at call time.
//
// Legacy MA_SYSTEM_PROMPT is preserved in ./prompts/legacy/ for reference.
// =============================================================================

import {
  MASTER_PROMPT,
  buildSystemPrompt,
  STAGE_2_BUYER_CATEGORIES_PROMPT,
  STAGE_3A_PREP_PROMPT,
  STAGE_3B_DEAL_PROMPT,
  STAGE_4A_VALUE_PROMPT,
  STAGE_4B_MARKET_PROMPT,
} from "./prompts";

// Re-export for backwards compatibility during transition
// The new MASTER_PROMPT replaces the old monolithic system prompt
export const MA_SYSTEM_PROMPT = MASTER_PROMPT;

// =============================================================================
// LEGACY SYSTEM PROMPT CONTENT (REMOVED)
// =============================================================================
// The old monolithic system prompt has been moved to:
//   ./prompts/legacy/ma-system-prompt-v1.txt
//
// The new architecture uses:
//   - MASTER_PROMPT: Core identity, writing style, guardrails (~830 words)
//   - Stage prompts: Task-specific reasoning frameworks (appended per stage)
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
  // Customer info is now consolidated into company-description
  // Extract customer-relevant sections from it
  const description = ctx["company-description"] || "";
  const financials = ctx["financial-profile"] || "";

  // Try legacy fields first for backwards compat
  const topCustomers = ctx["top-customers"] || "";
  const legacyCustomers = ctx["target-customers"] || "";
  if (topCustomers) return topCustomers;
  if (legacyCustomers) return legacyCustomers;

  // Extract from company-description
  if (description) {
    // Look for customer-specific sentences (mentions of customers, accounts, clients, B2B, B2C)
    const lines = description.split(/\n+/);
    const customerLines = lines.filter(l =>
      /customer|client|account|b2b|b2c|enterprise|smb|mid-market|consumer|user|buyer/i.test(l)
    );
    if (customerLines.length > 0) {
      const extra = financials ? `\nFinancial context: ${financials}` : "";
      return customerLines.join("\n") + extra;
    }
    // If no specific customer lines, return the full description (it likely contains customer info)
    return description;
  }

  return "Not provided";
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
  // Buyer intel is now consolidated into why-exit-now and company-description
  // Legacy fields first
  const potentialAcquirers = ctx["potential-acquirers"] || "";
  const ecosystem = ctx["ecosystem-peers"] || "";
  const warmBuyers = ctx["warm-buyers"] || "";
  const inbound = ctx["inbound-interest"] || "";

  if (potentialAcquirers) return potentialAcquirers;
  if (ecosystem || warmBuyers || inbound) {
    const parts = [];
    if (ecosystem) parts.push(`Ecosystem: ${ecosystem}`);
    if (warmBuyers) parts.push(`Warm Buyers: ${warmBuyers}`);
    if (inbound) parts.push(`Inbound Interest: ${inbound}`);
    return parts.join("\n\n");
  }

  // Extract from new consolidated fields
  const whyExitNow = ctx["why-exit-now"] || "";
  const description = ctx["company-description"] || "";
  const geography = ctx["geography-and-market"] || "";

  const parts = [];

  // why-exit-now often mentions acquirer interest, board dynamics, inbound
  if (whyExitNow) {
    const buyerLines = whyExitNow.split(/\n+/).filter(l =>
      /acquir|buyer|interest|reach\s?out|corp\s?dev|inbound|board|strategic|partner/i.test(l)
    );
    if (buyerLines.length > 0) parts.push(buyerLines.join("\n"));
  }

  // company-description may mention competitors or ecosystem peers
  if (description) {
    const ecosystemLines = description.split(/\n+/).filter(l =>
      /competitor|indirect|ecosystem|peer|alternative|vs\.|versus/i.test(l)
    );
    if (ecosystemLines.length > 0) parts.push(ecosystemLines.join("\n"));
  }

  // geography may mention competitive landscape
  if (geography) {
    const competitorLines = geography.split(/\n+/).filter(l =>
      /competitor|share|position|leader|player/i.test(l)
    );
    if (competitorLines.length > 0) parts.push(competitorLines.join("\n"));
  }

  return parts.length > 0 ? parts.join("\n\n") : "Not provided";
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
  // IP info is now consolidated into defensibility field
  // Legacy fields first
  const ipAssets = ctx["ip-and-assets"] || "";
  const unfairAdvantage = ctx["unfair-advantage"] || "";
  if (ipAssets) return ipAssets;
  if (unfairAdvantage) return unfairAdvantage;

  // Extract from defensibility (the new consolidated field)
  const defensibility = ctx["defensibility"] || "";
  if (defensibility) {
    return defensibility;
  }

  return "Not provided";
}

function buildDealConstraintsContext(ctx: Record<string, string>): string {
  // Deal constraints are now consolidated into why-exit-now
  // Legacy fields first
  const dealConstraints = ctx["deal-constraints"] || "";
  const dealBreakers = ctx["deal-breakers"] || "";
  const dealPreferences = ctx["deal-preferences"] || "";
  if (dealConstraints) return dealConstraints;
  if (dealBreakers || dealPreferences) {
    const parts = [];
    if (dealBreakers) parts.push(`Dealbreakers: ${dealBreakers}`);
    if (dealPreferences) parts.push(`Preferences: ${dealPreferences}`);
    return parts.join(". ");
  }

  // Extract from why-exit-now (the new consolidated field)
  const whyExitNow = ctx["why-exit-now"] || "";
  if (whyExitNow) {
    return whyExitNow;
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
  const logos: string[] = [];

  // Try specific patterns first (Top customers, Key accounts), then generic
  // Pattern 1: "Top customers: Aflac ($500K/yr), Blue Shield CA ($400K/yr)"
  // Pattern 2: "Key accounts: X ($amount), Y ($amount)"
  // Pattern 3: "Customers: X, Y, Z" (generic fallback)
  const customerMatch =
    description.match(/(?:top|key|major|largest)\s+(?:customers?|accounts?|clients?)[:\s]+([^\n]+)/i) ||
    description.match(/(?:customers?|accounts?|clients?)[:\s]+([^\n]+)/i);
  if (customerMatch) {
    const customerText = customerMatch[1];
    // Split by comma and extract the name part (before any parenthetical)
    const segments = customerText.split(/,\s*/);
    for (const segment of segments) {
      // Extract name before ($...) or other parenthetical
      const nameMatch = segment.trim().match(/^([A-Z][A-Za-z\s&.]+?)(?:\s*\(|\s*-\s*\$|\s*$)/);
      if (nameMatch) {
        const name = nameMatch[1].trim();
        const commonWords = ["Top", "Key", "Main", "Primary", "Our", "The", "Revenue", "Pricing", "Growing", "All"];
        if (!commonWords.includes(name) && name.length > 2) {
          logos.push(name);
        }
      }
    }
  }

  return logos.slice(0, 6);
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
    "improve": "What dimension of the business to strengthen (one line)",
    "priority": "high",
    "timeline": "1-2 weeks",
    "whyItMatters": "2-3 sentences explaining WHY this matters to THIS buyer type. What question does it answer? How does it change their perception?",
    "target_good": "The benchmark that would be considered strong by this buyer type. Be specific and measurable.",
    "target_minimum_viable": "The floor. Below this, the deal gets harder or terms get worse.",
    "current_state": "Where the company appears to be now based on intake data, or null if not inferable",
    "type": "Gap",
    "whatToBuild": "Specific deliverable details - format, contents, data to include. Be concrete.",
    "mentorTip": "Tactical advice from deal experience. Something a founder wouldn't know without having done this before.",
    "rationale": "Brief summary for backwards compatibility",
    "deliverable": "The specific output format for backwards compatibility"
  }],

  Valid "type" values: "Gap" (weakness to fix), "Strength" (to amplify/prove), "Table Stakes" (baseline expectation).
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
// BUYER THESIS PROMPT (AI-generated, per-category deep dive)
// =============================================================================

export function buildBuyerThesisPrompt(
  companyName: string,
  categoryName: string,
  ctx: Record<string, string>,
  fitScore: number,
  strengths: string[],
  gaps: string[],
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>,
  categoryDescription: string
): string {
  const buyerNames = exampleBuyers.slice(0, 2).map(b => b.name).join(" or ");
  const strengthsList = strengths.map(s => `- ${s}`).join("\n");
  const gapsList = gaps.map(g => `- ${g}`).join("\n");

  return `Generate a buyer thesis for why "${categoryName}" would acquire ${companyName}. This will be shown to the founder as the deep dive analysis for this buyer category.

=== COMPANY CONTEXT ===
Company: ${companyName}
Business Model: ${buildBusinessModelContext(ctx)}
Financial Profile: ${buildFinancialContext(ctx)}
Defensibility: ${buildDefensibilityContext(ctx)}
Why Exit Now: ${buildFounderContext(ctx)}
Exit Timeline: ${getExitTimeline(ctx)}

=== BUYER CATEGORY CONTEXT ===
Category: ${categoryName}
Strategic Logic: ${categoryDescription}
Fit Score: ${fitScore}
Example Buyers: ${buyerNames}
Strengths (for this buyer type):
${strengthsList}
Gaps (from this buyer's perspective):
${gapsList}

=== OUTPUT FORMAT ===
Write in markdown with these EXACT section headers (## prefix). Each section should be 2-4 sentences, specific to THIS company and THIS buyer type.

## The Acquisition Case
Lead with the most compelling metric from the intake. Why is this company acquisition-ready? What makes the numbers attractive?

## Why ${categoryName} Specifically
Why would THIS buyer type need to acquire vs. build/partner? What's their strategic constraint? Reference real industry dynamics. If example buyers are available, name them and explain why they'd care.

## The Constraint Flip
The founder's biggest challenge is often exactly what makes them attractive to the right buyer. Name the founder's constraint and show how this buyer type solves it. If no clear constraint, skip this section.

## What They're Buying
Bullet list (use - prefix) of 3-5 specific assets/capabilities this buyer type would value. Not generic — mapped to what THIS buyer cares about.

## Bottom Line
1-2 sentences. Honest assessment tied to the fit score. If score is 80+, say it's strong and why. If 65-79, name what needs to fall into place. If <65, be direct about the gaps.

Return ONLY the markdown text, no JSON wrapper, no code blocks.`;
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

// =============================================================================
// DECISION MEMO PROMPT (Stage 4B)
// =============================================================================

export function buildDecisionMemoPrompt(
  companyName: string,
  selectedCategories: Array<{
    name: string;
    fitScore: number;
    description: string;
    strengths: string[];
    gaps: string[];
    dealStructure?: {
      cashEquitySplit?: string;
      earnoutNorms?: string;
      employmentTerms?: string;
    };
    tensions?: Array<{
      statement: string;
      whyItMatters: string;
      options: string[];
      rank: number;
      severity?: string;
    }>;
    leverage?: {
      have: string[];
      against: string[];
      canBuild: string[];
    };
  }>,
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  }
): string {
  const categorySummaries = selectedCategories.map((cat) => {
    const tensionsSummary = (cat.tensions || [])
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((t) => `  - #${t.rank} [${t.severity || "medium"}]: ${t.statement} → ${t.whyItMatters}`)
      .join("\n");

    const leverageSummary = cat.leverage
      ? `  Have: ${cat.leverage.have.join("; ")}\n  Against: ${cat.leverage.against.join("; ")}`
      : "  No leverage data";

    return `
--- CATEGORY: ${cat.name} (Fit: ${cat.fitScore}/100) ---
Description: ${cat.description}
Strengths: ${cat.strengths.join("; ")}
Gaps: ${cat.gaps.join("; ")}
Deal Structure:
  Cash/Equity: ${cat.dealStructure?.cashEquitySplit || "Not specified"}
  Earnout: ${cat.dealStructure?.earnoutNorms || "Not specified"}
  Employment: ${cat.dealStructure?.employmentTerms || "Not specified"}
Top Tensions:
${tensionsSummary || "  None identified"}
Leverage:
${leverageSummary}`;
  }).join("\n");

  return `Generate a Decision Memo for ${companyName} comparing ${selectedCategories.length} buyer categories.

=== FOUNDER CONTEXT ===
Energy: ${founderContext.energyLevel || "Not specified"}
Timeline: ${founderContext.timeHorizon || "Not specified"}
Deal Preferences: ${founderContext.dealPreferences || "Not specified"}
Deal Breakers: ${founderContext.dealBreakers || "Not specified"}

=== CATEGORIES TO COMPARE ===
${categorySummaries}

=== OUTPUT FORMAT ===
Return valid JSON with this structure:
{
  "executiveSummary": "2-3 sentence situation summary + the decision to be made + bottom line recommendation/framework",
  "categories": [
    {
      "name": "Category Name",
      "fitScore": 85,
      "expectedStructure": "Summary of cash/equity/earnout structure",
      "timeline": "Expected timeline range",
      "keyStrength": "1-2 sentences on primary strength, may use inline (a), (b) lists",
      "keyRisk": "1-2 sentences on primary risk",
      "fitAndLikelihood": "2-3 sentences on fit and realistic probability",
      "speedAndStructure": "2-3 sentences on timeline and deal terms",
      "whatYouGiveUp": "2-3 sentences on tradeoffs connected to founder preferences"
    }
  ],
  "closingSummary": "2-3 sentences summarizing the core tradeoff between paths",
  "tradeoffMatrix": [
    {
      "priority": "Maximum upfront cash",
      "bestPath": "Category Name",
      "why": "One line reason"
    }
  ],
  "tensionsToResolve": [
    {
      "tension": "Tension statement",
      "affectsCategories": ["Category A", "Category B"],
      "whyItMatters": "Why resolving this unlocks progress"
    }
  ],
  "recommendation": "Clear recommendation or decision framework (use one of: clear winner, conditional, or values decision framing)",
  "nextSteps": ["Align stakeholders on path", "Reference per-category deep dive for execution", "For outreach strategy and transaction support, contact help@exitvelocity.me"]
}`;
}
