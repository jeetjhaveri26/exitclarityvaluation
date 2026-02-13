import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateDecisionMemoWithAI,
  shouldUseAI,
} from "@/lib/ai-service";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse selected category IDs and companyId from request body
    let selectedCategoryIds: string[] = [];
    let companyId: string | null = null;
    try {
      const body = await req.json();
      selectedCategoryIds = body.categoryIds || [];
      companyId = body.companyId || null;
    } catch {
      // If no body or parse error, we'll select top categories automatically
    }

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({
        memo: generateMockDecisionMemo("Test Company"),
      });
    }

    // Get the company with all related data — use companyId if provided, else latest
    const company = await prisma.company.findFirst({
      where: {
        userId: session.user.id,
        ...(companyId ? { id: companyId } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        intakeResponses: true,
        buyerCategories: {
          orderBy: { fitScore: "desc" },
          include: {
            deepDive: true,
          },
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
        { error: "No buyer categories found. Please generate buyer universe first." },
        { status: 404 }
      );
    }

    // Select categories: use provided IDs or top 2-3 by fit score
    let selectedCategories = company.buyerCategories;
    if (selectedCategoryIds.length >= 2) {
      selectedCategories = company.buyerCategories.filter(
        (cat) => selectedCategoryIds.includes(cat.id)
      );
    }
    // Take top 3 max
    selectedCategories = selectedCategories.slice(0, 3);

    if (selectedCategories.length < 2) {
      return NextResponse.json(
        { error: "Please select at least 2 buyer categories to compare." },
        { status: 400 }
      );
    }

    // Build intake context
    const intakeContext = company.intakeResponses.reduce((acc, response) => {
      acc[response.questionId] = response.responseText;
      return acc;
    }, {} as Record<string, string>);

    // Build founder context
    const founderContext = {
      energyLevel: company.founderContext?.energyLevel || null,
      timeHorizon: company.founderContext?.timeHorizon || null,
      dealBreakers: company.founderContext?.dealBreakers || intakeContext["deal-breakers"] || null,
      dealPreferences: intakeContext["deal-preferences"] || null,
    };

    // Build category data for the AI prompt
    const categoryDataForAI = selectedCategories.map((cat) => {
      const deepDiveData = cat.deepDive?.dealStructure as Record<string, unknown> || {};

      return {
        name: cat.name,
        fitScore: cat.fitScore,
        description: cat.description,
        strengths: (cat.strengths as string[]) || [],
        gaps: (cat.gaps as string[]) || [],
        dealStructure: {
          cashEquitySplit: (deepDiveData.cashEquitySplit as string) || "",
          earnoutNorms: (deepDiveData.earnoutNorms as string) || "",
          employmentTerms: (deepDiveData.employmentTerms as string) || "",
        },
        tensions: (deepDiveData.tensions as Array<{
          statement: string;
          whyItMatters: string;
          options: string[];
          rank: number;
          severity?: string;
        }>) || [],
        leverage: (deepDiveData.leverage as {
          have: string[];
          against: string[];
          canBuild: string[];
        }) || { have: [], against: [], canBuild: [] },
      };
    });

    // Generate Decision Memo via AI
    let decisionMemoData = null;

    if (shouldUseAI()) {
      console.log("[Decision Memo] Generating AI-powered Decision Memo...");
      decisionMemoData = await generateDecisionMemoWithAI(
        company.name,
        categoryDataForAI,
        founderContext
      );
      if (decisionMemoData) {
        console.log("[Decision Memo] AI generation successful");
      }
    }

    // Build the memo content (AI or fallback)
    const memoContent = decisionMemoData
      ? buildMemoFromAI(company.name, decisionMemoData)
      : buildMemoFromData(company.name, categoryDataForAI, founderContext);

    // Upsert the memo in the database
    await prisma.memo.upsert({
      where: { companyId: company.id },
      update: {
        narrativeText: JSON.stringify(memoContent),
        buyerMapData: categoryDataForAI.map((cat) => ({
          id: selectedCategories.find((c) => c.name === cat.name)?.id,
          name: cat.name,
          fitScore: cat.fitScore,
          strengths: cat.strengths,
        })),
        guidanceText: memoContent.recommendation,
        generatedAt: new Date(),
      },
      create: {
        companyId: company.id,
        narrativeText: JSON.stringify(memoContent),
        buyerMapData: categoryDataForAI.map((cat) => ({
          id: selectedCategories.find((c) => c.name === cat.name)?.id,
          name: cat.name,
          fitScore: cat.fitScore,
          strengths: cat.strengths,
        })),
        guidanceText: memoContent.recommendation,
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
        generatedAt: new Date().toISOString(),
        decisionMemo: memoContent,
      },
    });
  } catch (error) {
    console.error("[Decision Memo Generate] Error:", error);
    return NextResponse.json(
      {
        error: "Failed to generate decision memo",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// Build structured memo content from AI response
function buildMemoFromAI(
  companyName: string,
  ai: {
    executiveSummary: string;
    categories: Array<{
      name: string;
      fitScore: number;
      expectedStructure: string;
      timeline: string;
      keyStrength: string;
      keyRisk: string;
      fitAndLikelihood: string;
      speedAndStructure: string;
      whatYouGiveUp: string;
    }>;
    closingSummary?: string;
    tradeoffMatrix: Array<{
      priority: string;
      bestPath: string;
      why: string;
    }>;
    tensionsToResolve: Array<{
      tension: string;
      affectsCategories: string[];
      whyItMatters: string;
    }>;
    recommendation: string;
    nextSteps: string[];
  }
) {
  return {
    companyName,
    executiveSummary: ai.executiveSummary,
    categories: ai.categories,
    closingSummary: ai.closingSummary || "",
    tradeoffMatrix: ai.tradeoffMatrix,
    tensionsToResolve: ai.tensionsToResolve,
    recommendation: ai.recommendation,
    nextSteps: ai.nextSteps || [
      "Align stakeholders on path",
      "Reference per-category deep dive for execution details",
      "For assistance with outreach strategy and transaction support, contact help@exitvelocity.me",
    ],
  };
}

// Build structured memo content from data (non-AI fallback)
function buildMemoFromData(
  companyName: string,
  categories: Array<{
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
  }>,
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  }
) {
  const topCategory = categories[0];

  return {
    companyName,
    executiveSummary: `${companyName} has ${categories.length} viable buyer paths under consideration. The strongest fit is ${topCategory.name} at ${topCategory.fitScore}/100. This memo compares the paths to support a decision on which to pursue.`,
    categories: categories.map((cat) => ({
      name: cat.name,
      fitScore: cat.fitScore,
      expectedStructure: cat.dealStructure?.cashEquitySplit || "Structure varies by specific buyer",
      timeline: founderContext.timeHorizon || "6-18 months typical",
      keyStrength: cat.strengths.slice(0, 2).join(". "),
      keyRisk: cat.gaps.slice(0, 2).join(". "),
      fitAndLikelihood: cat.description,
      speedAndStructure: `${cat.dealStructure?.earnoutNorms || "Standard earnout expectations"} ${cat.dealStructure?.employmentTerms || ""}`.trim(),
      whatYouGiveUp: cat.gaps.join(". "),
    })),
    closingSummary: `The core tradeoff is between ${categories.map((c) => c.name).join(" and ")}. Each path offers distinct advantages—the right choice depends on your priorities.`,
    tradeoffMatrix: [
      {
        priority: "Maximum upfront cash",
        bestPath: topCategory.name,
        why: `Highest fit score (${topCategory.fitScore}) typically correlates with cleaner deal structures`,
      },
      {
        priority: "Speed to close",
        bestPath: categories.find((c) => c.fitScore >= 75)?.name || topCategory.name,
        why: "Higher fit means less buyer education needed",
      },
    ],
    tensionsToResolve: categories
      .flatMap((cat) =>
        (cat.tensions || []).slice(0, 2).map((t) => ({
          tension: t.statement,
          affectsCategories: [cat.name],
          whyItMatters: t.whyItMatters,
        }))
      )
      .slice(0, 3),
    recommendation: `Based on fit scores and strategic alignment, ${topCategory.name} presents the strongest path for ${companyName}. Consider running a focused process with 2-3 specific buyers from this category.`,
    nextSteps: [
      "Align stakeholders on preferred path",
      "Review per-category deep dive for execution details",
      "For assistance with outreach strategy and transaction support, contact help@exitvelocity.me",
    ],
  };
}

function generateMockDecisionMemo(companyName: string) {
  return {
    companyName,
    generatedAt: new Date().toISOString(),
    decisionMemo: {
      companyName,
      executiveSummary: `${companyName} has multiple viable buyer paths. This memo compares the top options.`,
      categories: [
        {
          name: "Strategic Acquirers",
          fitScore: 85,
          expectedStructure: "75-85% cash, 15-25% earnout",
          timeline: "6-12 months",
          keyStrength: "Strong strategic alignment with existing product suite",
          keyRisk: "Integration timeline may require 2+ year commitment",
          fitAndLikelihood: "High fit with realistic path to close",
          speedAndStructure: "Standard acquisition timeline with clean structure",
          whatYouGiveUp: "Operational independence and potentially longer retention",
        },
        {
          name: "PE-Backed Platforms",
          fitScore: 72,
          expectedStructure: "60-75% cash, 25-40% equity rollover",
          timeline: "4-8 months",
          keyStrength: "Speed to close and growth capital",
          keyRisk: "Rollover equity ties outcomes to platform performance",
          fitAndLikelihood: "Good fit with faster execution potential",
          speedAndStructure: "PE platforms move faster but expect operational involvement",
          whatYouGiveUp: "Clean exit — rollover means continued involvement",
        },
      ],
      closingSummary: "The core tradeoff is between strategic value (higher total consideration) and speed (faster close with PE).",
      tradeoffMatrix: [
        { priority: "Maximum upfront cash", bestPath: "Strategic Acquirers", why: "Strategics typically pay more cash upfront" },
        { priority: "Speed to close", bestPath: "PE-Backed Platforms", why: "PE platforms have dedicated BD teams and faster processes" },
      ],
      tensionsToResolve: [
        { tension: "Retention period vs. founder energy", affectsCategories: ["Strategic Acquirers"], whyItMatters: "2+ year commitment may not align with timeline" },
      ],
      recommendation: "Strategic Acquirers present the strongest path based on fit score and deal structure expectations.",
      nextSteps: [
        "Align stakeholders on preferred path",
        "Review per-category deep dive for execution details",
        "For assistance with outreach strategy, contact help@exitvelocity.me",
      ],
    },
  };
}
