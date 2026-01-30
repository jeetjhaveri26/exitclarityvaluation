import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";
const useMockAI = process.env.USE_MOCK_AI === "true";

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

    // Generate memo content
    const narrativeText = generateNarrativeText(
      company.name,
      intakeContext,
      rationale,
      company.buyerCategories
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
    
    return NextResponse.json(
      { error: "Failed to generate memo" },
      { status: 500 }
    );
  }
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
  }>
): string {
  const description = intakeContext["company-description"] || "";
  const differentiation = intakeContext["differentiation"] || "";
  const idealBuyer = intakeContext["ideal-acquirer"] || "";
  const topCategories = buyerCategories.slice(0, 3);

  return `## Executive Summary

${companyName} is positioned for acquisition by buyers seeking ${
    topCategories.length > 0
      ? topCategories.map(c => c.name.toLowerCase()).slice(0, 2).join(" or ")
      : "strategic expansion"
  }. The company's core value proposition—${description.substring(0, 200)}${description.length > 200 ? "..." : ""}—addresses a clear market need.

## The Acquisition Thesis

${rationale || `Buyers evaluating ${companyName} are considering a "build vs. buy" decision. The acquisition thesis centers on accelerating time-to-market for capabilities that would be expensive and time-consuming to develop internally.`}

## Why Acquirers Would Pay a Premium

**Core Value Drivers:**
${differentiation || "The company offers differentiated capabilities that create defensible value."}

**Market Context:**
${intakeContext["market-position"] || "The company operates in a market where consolidation and capability acquisition are active M&A themes."}

## Buyer Universe Analysis

${companyName} is relevant to ${buyerCategories.length} distinct buyer categories, ranked by strategic fit:

${topCategories.map((cat, i) => `
### ${i + 1}. ${cat.name} (Fit Score: ${cat.fitScore}/100)

${cat.description}

${cat.fitReasoning}
`).join("\n")}

## Positioning Guidance

${idealBuyer ? `The founder has indicated that ${idealBuyer.substring(0, 200)} would be an ideal acquirer type. This suggests emphasis should be placed on ${topCategories[0]?.name || "strategic"} positioning.` : "Position differently based on the buyer category: emphasize technology and integration for strategics, unit economics for financial sponsors."}

## Process Considerations

When engaging potential acquirers, lead with the thesis that best matches their strategic priorities:

1. **For Strategic Acquirers:** Lead with capability gaps you fill and time-to-market advantage
2. **For PE/Financial Buyers:** Emphasize unit economics, growth trajectory, and operational leverage
3. **For Acqui-hire Scenarios:** Highlight team expertise and cultural fit potential

The narrative should remain consistent while adjusting emphasis based on the specific buyer's known priorities.`;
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
  return {
    companyName,
    generatedAt: new Date().toISOString(),
    narrativeText: `## Executive Summary

${companyName} is positioned for strategic acquisition by buyers seeking to accelerate their capabilities through M&A.

## The Acquisition Thesis

The company offers a compelling "build vs. buy" proposition for acquirers facing capability gaps.

## Why Acquirers Would Pay a Premium

The company's technology, customer relationships, and team expertise create defensible value that would be expensive to replicate organically.

## Buyer Universe Analysis

Multiple buyer categories show strong strategic fit, with strategic acquirers and PE-backed platforms showing the highest alignment.

## Process Considerations

Position the narrative based on each buyer's strategic priorities while maintaining consistency in core value proposition.`,
    buyerSummary: buyerCategories.length > 0 ? buyerCategories : [
      { name: "Strategic Acquirers", fitScore: 85, keyStrengths: ["Technology", "Team"] },
      { name: "PE Platforms", fitScore: 70, keyStrengths: ["Revenue", "Operations"] },
    ],
    guidanceText: guidanceText || `**Preparation Checklist:**
1. Document technical architecture
2. Formalize customer contracts
3. Prepare financial materials
4. Develop retention strategy`,
  };
}
