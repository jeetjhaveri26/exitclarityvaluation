import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateCoreValueDriversWithAI,
  generateMarketContextWithAI,
  shouldUseAI,
} from "@/lib/ai-service";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({
        memo: generateMockMemo("Test Company", [], ""),
      });
    }

    // Get the company with all related data
    const company = await prisma.company.findUnique({
      where: { userId: session.user.id },
      include: {
        intakeResponses: true,
        acquisitionRationale: true,
        buyerCategories: {
          orderBy: { fitScore: "desc" },
        },
        founderContext: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "No company found. Please complete intake first." },
        { status: 404 }
      );
    }

    if (company.buyerCategories.length === 0) {
      return NextResponse.json(
        { error: "No buyer categories found. Please confirm rationale first." },
        { status: 404 }
      );
    }

    // Build context
    const intakeContext = company.intakeResponses.reduce((acc, response) => {
      acc[response.questionId] = response.responseText;
      return acc;
    }, {} as Record<string, string>);

    const rationale = company.acquisitionRationale?.userEdits ||
                      company.acquisitionRationale?.rationaleText ||
                      "";

    // Generate AI-powered content for Core Value Drivers and Market Context
    let coreValueDriversContent: string | null = null;
    let marketContextContent: string | null = null;

    if (shouldUseAI()) {
      console.log("[Memo] Generating AI content for Core Value Drivers and Market Context...");

      // Run both AI calls in parallel for better performance
      const [coreValueDriversResponse, marketContextResponse] = await Promise.all([
        generateCoreValueDriversWithAI(company.name, intakeContext),
        generateMarketContextWithAI(company.name, intakeContext),
      ]);

      if (coreValueDriversResponse) {
        // Format the core value drivers into readable text
        const driversText = coreValueDriversResponse.coreValueDrivers
          .map(d => `**${d.driver}:** ${d.analysis}\n*Build vs. Buy:* ${d.buildVsBuy}`)
          .join("\n\n");
        coreValueDriversContent = `${driversText}\n\n**Summary:** ${coreValueDriversResponse.synthesizedSummary}`;
      }

      if (marketContextResponse) {
        marketContextContent = `${marketContextResponse.marketContext}\n\n**Key Consolidation Drivers:**\n${marketContextResponse.consolidationDrivers.map(d => `- ${d}`).join("\n")}\n\n**Why Now:** ${marketContextResponse.timingSignal}`;
      }
    }

    // Generate memo content
    const narrativeText = generateNarrativeText(
      company.name,
      intakeContext,
      rationale,
      company.buyerCategories,
      coreValueDriversContent,
      marketContextContent
    );

    const guidanceText = generateGuidanceText(
      company.founderContext,
      company.buyerCategories
    );

    const buyerMapData = company.buyerCategories.map(cat => ({
      id: cat.id,
      name: cat.name,
      fitScore: cat.fitScore,
      strengths: cat.strengths || [],
    }));

    // Upsert the memo
    const memo = await prisma.memo.upsert({
      where: { companyId: company.id },
      update: {
        narrativeText,
        buyerMapData,
        guidanceText,
        generatedAt: new Date(),
      },
      create: {
        companyId: company.id,
        narrativeText,
        buyerMapData,
        guidanceText,
      },
    });

    // Update company step
    await prisma.company.update({
      where: { id: company.id },
      data: { currentStep: "complete" },
    });

    return NextResponse.json({
      memo: {
        companyName: company.name,
        generatedAt: memo.generatedAt.toISOString(),
        narrativeText: memo.narrativeText,
        buyerSummary: company.buyerCategories.map(cat => ({
          name: cat.name,
          fitScore: cat.fitScore,
          keyStrengths: cat.strengths || [],
        })),
        guidanceText: memo.guidanceText || "",
      },
    });
  } catch (error) {
    console.error("[Memo Generate] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate memo", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// Parse structured rationale from JSON string
interface StructuredRationale {
  description: string;
  highlights: string[];
  blocker: string;
  unlock: string;
  fullText: string;
}

function parseRationale(rationaleText: string): StructuredRationale | null {
  try {
    // Check if it's JSON
    if (rationaleText.startsWith('{')) {
      return JSON.parse(rationaleText) as StructuredRationale;
    }
    return null;
  } catch {
    return null;
  }
}

// Build core value drivers text - AI first, then intelligent fallback from intake
function buildCoreValueDriversText(
  aiContent: string | null,
  ctx: Record<string, string>,
  companyName: string
): string {
  if (aiContent) return aiContent;

  // Build from intake data - always produce useful content
  const parts: string[] = [];

  // Technology/IP assets
  const uniqueAssets = ctx["unique-assets"] || ctx["differentiation"] || "";
  if (uniqueAssets) {
    const assetLines = uniqueAssets.split('\n')
      .map(l => l.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim())
      .filter(l => l.length > 10)
      .slice(0, 3);
    if (assetLines.length > 0) {
      parts.push(`**Technology & IP:** ${assetLines.join('. ')}`);
    }
  }

  // Traction evidence
  const traction = ctx["traction-metrics"] || ctx["revenue-metrics"] || "";
  if (traction) {
    const tractionLines = traction.split('\n')
      .map(l => l.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim())
      .filter(l => l.length > 5)
      .slice(0, 3);
    if (tractionLines.length > 0) {
      parts.push(`**Traction:** ${tractionLines.join('. ')}`);
    }
  }

  // Customer relationships
  const customers = ctx["key-customers"] || ctx["customer-base"] || "";
  if (customers) {
    const customerPreview = customers.split('\n')[0].replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim();
    if (customerPreview.length > 10) {
      parts.push(`**Customer Relationships:** ${customerPreview}`);
    }
  }

  // Team expertise
  const team = ctx["team-strengths"] || ctx["founding-team"] || "";
  if (team) {
    const teamPreview = team.split('\n')[0].replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim();
    if (teamPreview.length > 10) {
      parts.push(`**Team:** ${teamPreview}`);
    }
  }

  if (parts.length > 0) {
    return parts.join('\n\n');
  }

  // Minimal fallback - still useful, never mentions AI
  return `${companyName}'s value drivers include technology assets, customer relationships, and team expertise that would take significant time and investment to replicate.`;
}

// Build market context text - AI first, then intelligent fallback from intake
function buildMarketContextText(
  aiContent: string | null,
  ctx: Record<string, string>,
  companyName: string
): string {
  if (aiContent) return aiContent;

  // Build from intake data
  const parts: string[] = [];

  // Competitive position
  const competitive = ctx["competitive-position"] || ctx["market-position"] || "";
  if (competitive) {
    const competitiveLines = competitive.split('\n')
      .map(l => l.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim())
      .filter(l => l.length > 10)
      .slice(0, 2);
    if (competitiveLines.length > 0) {
      parts.push(`**Market Position:** ${competitiveLines.join('. ')}`);
    }
  }

  // Industry/sector context
  const sector = ctx["industry-sector"] || ctx["target-market"] || "";
  if (sector) {
    const sectorPreview = sector.split('\n')[0].replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim();
    if (sectorPreview.length > 10) {
      parts.push(`**Sector:** ${sectorPreview}`);
    }
  }

  // Constraint (often reveals market dynamics)
  const constraint = ctx["biggest-constraint"] || "";
  if (constraint) {
    const constraintPreview = constraint.split('.')[0].replace(/\*\*/g, '').trim();
    if (constraintPreview.length > 10) {
      parts.push(`**Growth Constraint:** ${constraintPreview}`);
    }
  }

  // Ecosystem players (indicates market landscape)
  const ecosystem = ctx["ecosystem-peers"] || "";
  if (ecosystem) {
    const ecosystemPreview = ecosystem.split('\n').slice(0, 2)
      .map(l => l.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim())
      .filter(l => l.length > 3)
      .join(', ');
    if (ecosystemPreview.length > 10) {
      parts.push(`**Ecosystem:** ${ecosystemPreview}`);
    }
  }

  if (parts.length > 0) {
    return parts.join('\n\n');
  }

  // Minimal fallback - still useful, never mentions AI
  return `${companyName} operates in a market with consolidation activity and strategic buyer interest. The company's positioning creates opportunities for acquirers seeking capability additions.`;
}

function generateNarrativeText(
  companyName: string,
  intakeContext: Record<string, string>,
  rationale: string,
  buyerCategories: Array<{
    name: string;
    fitScore: number;
    description: string;
    fitReasoning: string;
  }>,
  aiCoreValueDrivers: string | null,
  aiMarketContext: string | null
): string {
  const topCategories = buyerCategories.slice(0, 3);

  // Parse the structured rationale
  const structured = parseRationale(rationale);

  // Build a punchy executive summary - direct and insight-driven
  const executiveSummary = buildPunchyExecutiveSummary(
    companyName,
    structured,
    topCategories,
    intakeContext
  );

  // Build highlights section
  const highlightsSection = structured?.highlights && structured.highlights.length > 0
    ? structured.highlights.map(h => `- ${h}`).join("\n")
    : "";

  // Build constraint and opportunity sections
  const constraintSection = structured?.blocker || "";
  const opportunitySection = structured?.unlock || "";

  // Use AI-generated content, with intelligent intake-derived fallbacks
  const coreValueDriversText = buildCoreValueDriversText(aiCoreValueDrivers, intakeContext, companyName);
  const marketContextText = buildMarketContextText(aiMarketContext, intakeContext, companyName);

  // Build the bottom line - the key insight
  const bottomLine = buildBottomLine(companyName, topCategories, structured, intakeContext);

  return `## Executive Summary

${executiveSummary}

## The Acquisition Thesis

### What We Do

${structured?.description || buildWhatWeDoFallback(companyName, intakeContext)}

${highlightsSection ? `### Why It Matters\n\n${highlightsSection}` : ""}

${constraintSection ? `### The Constraint\n\n${constraintSection}` : ""}

${opportunitySection ? `### The Opportunity\n\n${opportunitySection}` : ""}

## Why Acquirers Would Pay a Premium

### Core Value Drivers

${coreValueDriversText}

### Market Context

${marketContextText}

## Buyer Universe Analysis

${topCategories.length} buyer categories show strong strategic alignment:

${topCategories.map((cat, i) => `
### ${i + 1}. ${cat.name} (${cat.fitScore}/100)

${cat.description}

${cat.fitReasoning}
`).join("\n")}

## The Bottom Line

${bottomLine}`;
}

// Build a punchy executive summary that doesn't sound like a template
function buildPunchyExecutiveSummary(
  companyName: string,
  structured: StructuredRationale | null,
  topCategories: Array<{ name: string; fitScore: number }>,
  ctx: Record<string, string>
): string {
  // Try to use the structured description first
  if (structured?.description) {
    return structured.description;
  }

  // Build from intake data - make it specific
  const traction = ctx["traction-metrics"] || "";
  const businessModel = ctx["business-model"] || "";
  const constraint = ctx["biggest-constraint"] || "";

  // Extract key numbers from traction
  const revenueMatch = traction.match(/\$[\d.,]+\s*[MKBmkb]?\s*(ARR|revenue|MRR|GWP)?/i);
  const revenue = revenueMatch ? revenueMatch[0] : null;

  // Build sentence parts
  const parts: string[] = [];

  // Lead with what the company actually does (from business model)
  if (businessModel) {
    const firstSentence = businessModel.split('.')[0].trim();
    if (firstSentence.length > 20 && firstSentence.length < 200) {
      parts.push(firstSentence + '.');
    }
  }

  // Add traction context
  if (revenue) {
    parts.push(`At ${revenue}, the company has proven market fit.`);
  }

  // Add buyer context
  if (topCategories.length > 0 && topCategories[0].fitScore >= 75) {
    parts.push(`${topCategories[0].name} show the strongest acquisition logic.`);
  }

  // Add constraint/opportunity framing
  if (constraint) {
    const shortConstraint = constraint.split('.')[0].trim();
    if (shortConstraint.length < 100) {
      parts.push(`The constraint—${shortConstraint.toLowerCase()}—is exactly what strategic acquirers solve.`);
    }
  }

  if (parts.length > 0) {
    return parts.join(' ');
  }

  // Minimal fallback - still specific to company
  return `${companyName} has built capabilities that strategic acquirers are actively seeking. The buyer universe analysis identifies ${topCategories.length} categories with strong fit.`;
}

// Build a "What We Do" section from intake data
function buildWhatWeDoFallback(companyName: string, ctx: Record<string, string>): string {
  const businessModel = ctx["business-model"] || "";
  const customers = ctx["target-customers"] || ctx["customer-base"] || "";

  if (businessModel) {
    // Take first 2 sentences
    const sentences = businessModel.split(/(?<=[.!?])\s+/).slice(0, 2);
    return sentences.join(' ');
  }

  if (customers) {
    return `${companyName} serves ${customers.split('.')[0].trim()}.`;
  }

  return `${companyName} provides specialized capabilities in its market segment.`;
}

// Build the "Bottom Line" section - direct advice
function buildBottomLine(
  companyName: string,
  topCategories: Array<{ name: string; fitScore: number; description: string }>,
  structured: StructuredRationale | null,
  ctx: Record<string, string>
): string {
  const parts: string[] = [];

  // Key strategic insight
  if (topCategories.length > 0) {
    const topBuyer = topCategories[0];
    if (topBuyer.fitScore >= 80) {
      parts.push(`**Highest-probability path:** ${topBuyer.name} at ${topBuyer.fitScore}/100 fit. ${topBuyer.description.split('.')[0].trim()}.`);
    } else if (topBuyer.fitScore >= 65) {
      parts.push(`**Most promising:** ${topBuyer.name}. The fit logic is strong but may require buyer education.`);
    }
  }

  // Timeline/energy context from founder situation
  const founderSituation = ctx["founder-situation"] || "";
  const timeline = ctx["exit-timeline"] || "";

  if (timeline.includes("6") || timeline.toLowerCase().includes("urgent")) {
    parts.push(`**Timeline consideration:** A 6-month timeline means prioritizing ready-to-transact buyers. Skip the strategics with 18-month procurement cycles.`);
  }

  if (founderSituation.toLowerCase().includes("burn") || founderSituation.toLowerCase().includes("tired")) {
    parts.push(`**Energy check:** If you're running low on fuel, engage an advisor to run the process. M&A is a second job, and fatigue shows in negotiations.`);
  }

  // Constraint framing
  if (structured?.blocker) {
    const shortBlocker = structured.blocker.split('.')[0].trim();
    parts.push(`**The unlock:** The constraint (${shortBlocker.toLowerCase()}) is solvable through acquisition. Lead with this in buyer conversations—you're selling a capability they can't build fast enough.`);
  }

  // Default actionable advice
  if (parts.length === 0) {
    parts.push(`**Next step:** Start with the top-ranked buyer category. Identify 2-3 specific companies, research their recent M&A activity, and find a warm introduction path.`);
  }

  parts.push(`This memo should inform—not replace—conversations with advisors who know your specific situation.`);

  return parts.join('\n\n');
}

function generateGuidanceText(
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    biggestConstraint?: string | null;
    dealBreakers?: string | null;
  } | null,
  buyerCategories: Array<{
    name: string;
    fitScore: number;
    gaps: unknown;
  }>
): string {
  const guidance: string[] = [];

  // Add time-based guidance
  if (founderContext?.timeHorizon === "6-months") {
    guidance.push("**Timeline Alert:** Given your 6-month timeline, prioritize ready-to-transact buyers (typically PE platforms or strategics with active BD teams). Avoid processes that require extensive internal approvals.");
  } else if (founderContext?.timeHorizon === "flexible") {
    guidance.push("**Timeline Advantage:** Your flexible timeline allows for optimized positioning. Consider soft outreach to gauge interest before formal process.");
  }

  // Add energy-based guidance
  if (founderContext?.energyLevel === "burned-out" || founderContext?.energyLevel === "low") {
    guidance.push("**Process Energy:** Given your current energy level, strongly consider engaging an advisor to manage the process. M&A is intensive, and bandwidth constraints can affect outcomes.");
  }

  // Add gap-based preparation recommendations
  const topGaps = buyerCategories
    .flatMap(cat => (cat.gaps as string[] || []).slice(0, 2))
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 3);

  if (topGaps.length > 0) {
    guidance.push(`**Address Key Gaps:**\n${topGaps.map(gap => `- ${gap}`).join("\n")}`);
  }

  // Add deal structure guidance
  const hasStrategicFit = buyerCategories.some(c => c.fitScore >= 80);
  if (hasStrategicFit) {
    guidance.push("**Negotiation Position:** Your high fit scores with certain buyer categories give you leverage. Consider running a structured process to create competitive tension.");
  }

  // Add deal breaker awareness
  if (founderContext?.dealBreakers) {
    guidance.push(`**Your Deal Breakers:** Remember your stated non-negotiables as the process progresses. It's easy to compromise under pressure.`);
  }

  // General preparation steps
  guidance.push(`**Standard Preparation Checklist:**
1. Financial statements audited/reviewed (last 3 years)
2. Customer contracts organized and summarized
3. IP documentation and ownership clear
4. Key employee retention strategy in place
5. Data room prepared with standard DD materials`);

  return guidance.join("\n\n");
}

function generateMockMemo(
  companyName: string,
  buyerCategories: Array<{ name: string; fitScore: number; keyStrengths: string[] }>,
  guidanceText: string
) {
  // Note: This is dev-only mock data. In production, real AI-generated content is used.
  // Mock data should still be specific to the company name to avoid confusion.
  const categories = buyerCategories.length > 0 ? buyerCategories : [
    { name: "Strategic Acquirers", fitScore: 85, keyStrengths: ["Technology", "Team"] },
    { name: "PE Platforms", fitScore: 70, keyStrengths: ["Revenue", "Operations"] },
  ];

  return {
    companyName,
    generatedAt: new Date().toISOString(),
    narrativeText: `## Executive Summary

${companyName} memo generation requires intake data. Complete the intake process to generate your personalized M&A narrative.

## The Acquisition Thesis

*This section will be populated with your company-specific acquisition thesis after intake.*

## Why Acquirers Would Pay a Premium

*Core value drivers and market context will be generated based on your intake responses.*

## Buyer Universe Analysis

${companyName} buyer categories: ${categories.map(c => c.name).join(", ")}

## Process Considerations

*Process guidance will be tailored to your specific situation after intake completion.*`,
    buyerSummary: categories,
    guidanceText: guidanceText || `**Next Step:** Complete the intake process to generate your personalized preparation roadmap and M&A narrative.`,
  };
}
