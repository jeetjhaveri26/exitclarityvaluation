import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateDecisionMemoWithAI,
} from "@/lib/ai-service";

// Allow up to 120s for AI memo generation
export const maxDuration = 120;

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

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        userId: session.user.id,
      },
      include: {
        intakeResponses: true,
        memo: true,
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

    // Check if memo already exists and is generating or complete
    const existingMemo = company.memo;
    if (existingMemo) {
      if (existingMemo.narrativeText === "__GENERATING__") {
        return NextResponse.json({ status: "generating" });
      }
      if (existingMemo.narrativeText === "__FAILED__") {
        // Will be overwritten below — allow retry
      } else {
        // Valid memo exists — check if it's a decision memo (not legacy)
        try {
          JSON.parse(existingMemo.narrativeText);
          return NextResponse.json({ status: "already_exists" });
        } catch {
          // Legacy memo — allow regeneration
        }
      }
    }

    // Create/update placeholder immediately to prevent duplicate generation
    await prisma.memo.upsert({
      where: { companyId: company.id },
      update: { narrativeText: "__GENERATING__", generatedAt: new Date() },
      create: { companyId: company.id, narrativeText: "__GENERATING__" },
    });

    try {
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

      // Generate Decision Memo via AI (required — no fallback)
      console.log("[Decision Memo] Generating AI-powered Decision Memo...");
      const decisionMemoData = await generateDecisionMemoWithAI(
        company.name,
        categoryDataForAI,
        founderContext
      );

      if (!decisionMemoData) {
        console.error("[Decision Memo] AI generation failed");
        await prisma.memo.update({
          where: { companyId: company.id },
          data: { narrativeText: "__FAILED__" },
        });
        return NextResponse.json(
          { error: "AI generation failed. Please try again." },
          { status: 500 }
        );
      }

      console.log("[Decision Memo] AI generation successful");
      const memoContent = buildMemoFromAI(company.name, decisionMemoData);

      // Update the placeholder with real data
      await prisma.memo.update({
        where: { companyId: company.id },
        data: {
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
    } catch (aiError) {
      // Mark as failed so client can detect and offer retry
      console.error("[Decision Memo] Generation failed, marking as __FAILED__:", aiError);
      await prisma.memo.update({
        where: { companyId: company.id },
        data: { narrativeText: "__FAILED__" },
      }).catch((dbErr) => console.error("[Decision Memo] Failed to mark as __FAILED__:", dbErr));

      return NextResponse.json(
        { error: "Generation failed", details: aiError instanceof Error ? aiError.message : "Unknown error" },
        { status: 500 }
      );
    }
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

