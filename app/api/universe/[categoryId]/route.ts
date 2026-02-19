import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Allow up to 120s for AI deep dive generation
export const maxDuration = 120;
import {
  generatePrepRoadmapWithAI,
  transformAIPrepRoadmapToDB,
  generateDealStructureCoachingWithAI,
  generateBuyerThesisWithAI,
} from "@/lib/ai-service";

// =============================================================================
// GET — Read-only: return deep dive data if it exists, or { needsGeneration }
// =============================================================================

export async function GET(
  req: Request,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { categoryId } = await params;

    const category = await prisma.buyerCategory.findFirst({
      where: {
        id: categoryId,
        company: { userId: session.user.id },
      },
      include: {
        company: { select: { name: true } },
        deepDive: true,
      },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const deepDive = category.deepDive;

    // No deep dive yet — tell client to trigger generation
    if (!deepDive) {
      return NextResponse.json({
        needsGeneration: true,
        categoryName: category.name,
        companyName: category.company.name,
        fitScore: category.fitScore,
      });
    }

    // Generation in progress — tell client to keep polling
    if (deepDive.buyerThesis === "__GENERATING__") {
      return NextResponse.json({ generating: true });
    }

    // Generation failed — tell client to show retry
    if (deepDive.buyerThesis === "__FAILED__") {
      return NextResponse.json({ generationFailed: true });
    }

    // Return existing data
    const dealStructureData = deepDive.dealStructure as {
      cashEquitySplit?: string;
      earnoutNorms?: string;
      employmentTerms?: string;
      tensionsWithPreferences?: Array<{
        founderPreference: string;
        realityCheck: string;
        alternativeApproach: string;
        severity: string;
      }>;
      tensions?: Array<{
        statement: string;
        whyItMatters: string;
        options: string[];
        rank: number;
        founderPreference?: string;
        realityCheck?: string;
        alternativeApproach?: string;
        severity?: string;
      }>;
      negotiationLeverage?: {
        strengths: string[];
        weaknesses: string[];
        tacticalAdvice: string;
        leverageScore?: number;
      };
      leverage?: {
        have: string[];
        against: string[];
        canBuild: string[];
        strengths?: string[];
        weaknesses?: string[];
        tacticalAdvice?: string;
        leverageScore?: number;
      };
      mentorAdvice?: string;
      structures?: Array<{
        buyerType: string;
        upfrontCashRange: string;
        earnoutLikelihood: string;
        retentionExpectation: string;
        rationale: string;
      }>;
    } || {};

    return NextResponse.json({
      data: {
        categoryId: category.id,
        categoryName: category.name,
        companyName: category.company.name,
        fitScore: category.fitScore,
        fitReasoning: category.fitReasoning,
        buyerThesis: deepDive.buyerThesis,
        dealStructure: {
          cashEquitySplit: dealStructureData.cashEquitySplit || "",
          earnoutNorms: dealStructureData.earnoutNorms || "",
          employmentTerms: dealStructureData.employmentTerms || "",
        },
        structures: dealStructureData.structures || [],
        tensions: dealStructureData.tensions || (dealStructureData.tensionsWithPreferences || []).map((t, i) => ({
          statement: t.founderPreference,
          whyItMatters: t.realityCheck,
          options: [t.alternativeApproach],
          rank: i + 1,
          severity: t.severity,
        })),
        leverage: dealStructureData.leverage || (dealStructureData.negotiationLeverage ? {
          have: dealStructureData.negotiationLeverage.strengths,
          against: dealStructureData.negotiationLeverage.weaknesses,
          canBuild: [],
          leverageScore: dealStructureData.negotiationLeverage.leverageScore,
        } : { have: [], against: [], canBuild: [] }),
        dealCoaching: dealStructureData.tensionsWithPreferences ? {
          tensionsWithPreferences: dealStructureData.tensionsWithPreferences,
          negotiationLeverage: dealStructureData.negotiationLeverage,
          mentorAdvice: dealStructureData.mentorAdvice,
        } : null,
        mentorAdvice: dealStructureData.mentorAdvice || null,
        prepRoadmap: deepDive.prepRoadmap || [],
        recentDeals: deepDive.recentDeals || [],
        strengths: category.strengths || [],
        gaps: category.gaps || [],
        exampleBuyers: category.exampleBuyers || [],
        description: category.description,
      },
    });
  } catch (error) {
    console.error("[Universe Deep Dive GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch deep dive", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST — Trigger deep dive generation (runs server-side, client polls GET)
// =============================================================================

export async function POST(
  req: Request,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { categoryId } = await params;

    const category = await prisma.buyerCategory.findFirst({
      where: {
        id: categoryId,
        company: { userId: session.user.id },
      },
      include: {
        company: {
          include: {
            intakeResponses: true,
            founderContext: true,
          },
        },
        deepDive: true,
      },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    // Already generated or in-progress — no-op
    if (category.deepDive) {
      const isGenerating = category.deepDive.buyerThesis === "__GENERATING__";
      const isFailed = category.deepDive.buyerThesis === "__FAILED__";
      return NextResponse.json({
        status: isGenerating ? "generating" : isFailed ? "failed" : "already_exists",
      });
    }

    // Create placeholder record immediately to prevent duplicate generation
    await prisma.categoryDeepDive.create({
      data: {
        categoryId: category.id,
        buyerThesis: "__GENERATING__",
      },
    });

    console.log("[Deep Dive] Generating AI content for buyer thesis, prep roadmap, and deal structure coaching...");

    try {
      const intakeContext = category.company.intakeResponses.reduce((acc, response) => {
        acc[response.questionId] = response.responseText;
        return acc;
      }, {} as Record<string, string>);

      const founderContextForAI = {
        energyLevel: category.company.founderContext?.energyLevel || null,
        timeHorizon: category.company.founderContext?.timeHorizon || null,
        dealBreakers: category.company.founderContext?.dealBreakers || intakeContext["deal-breakers"] || null,
        dealPreferences: intakeContext["deal-preferences"] || null,
      };

      const categoryStrengths = category.strengths as string[] || [];
      const categoryGaps = category.gaps as string[] || [];
      const categoryBuyers = category.exampleBuyers as Array<{ name: string; rationale: string; maActivity?: string }> || [];

      // Run Stage 3A (prep roadmap) and 3B (deal structure) in parallel
      const [aiRoadmap, aiDealStructure] = await Promise.all([
        generatePrepRoadmapWithAI(
          category.company.name,
          category.name,
          intakeContext,
          categoryGaps
        ),
        generateDealStructureCoachingWithAI(
          category.company.name,
          category.name,
          intakeContext,
          founderContextForAI
        ),
      ]);

      // Build prep data for thesis
      const prepDataForThesis = aiRoadmap
        ? aiRoadmap.prepRoadmap.map((item) => ({
            action: item.action,
            improve: item.improve,
            priority: item.priority,
            timeline: item.timeline,
            rationale: item.rationale,
            whyItMatters: item.whyItMatters,
            type: item.type,
          }))
        : undefined;

      // Run buyer thesis with Stage 3A output as context
      const aiBuyerThesis = await generateBuyerThesisWithAI(
        category.company.name,
        category.name,
        intakeContext,
        category.fitScore,
        categoryStrengths,
        categoryGaps,
        categoryBuyers,
        category.description,
        prepDataForThesis
      );

      if (!aiRoadmap || !aiDealStructure || !aiBuyerThesis) {
        console.error(`[Deep Dive] AI generation partially failed: thesis=${aiBuyerThesis ? 'OK' : 'FAILED'}, roadmap=${aiRoadmap ? 'OK' : 'FAILED'}, dealStructure=${aiDealStructure ? 'OK' : 'FAILED'}`);
      }

      const recentDeals = (categoryBuyers || [])
        .filter(b => b.maActivity && b.maActivity.length > 10)
        .slice(0, 4)
        .map(b => ({
          acquirer: b.name,
          target: "Various targets",
          date: "Recent",
          rationale: b.maActivity!,
        }));

      const generatedContent = {
        buyerThesis: aiBuyerThesis || `## ${category.name}\n\nAI generation failed. Please retry.`,
        prepRoadmap: aiRoadmap ? transformAIPrepRoadmapToDB(aiRoadmap, category.name) : [],
        dealStructure: aiDealStructure ? transformAIDealStructureToDB(aiDealStructure, category.name) : { cashEquitySplit: "", earnoutNorms: "", employmentTerms: "" },
        recentDeals,
      };

      console.log(`[Deep Dive] AI results: thesis=${aiBuyerThesis ? `${aiBuyerThesis.length} chars` : 'FAILED'}, roadmap=${aiRoadmap ? 'OK' : 'FAILED'}, dealStructure=${aiDealStructure ? 'OK' : 'FAILED'}`);

      // Update the placeholder record with real data
      await prisma.categoryDeepDive.update({
        where: { categoryId: category.id },
        data: {
          buyerThesis: generatedContent.buyerThesis,
          dealStructure: generatedContent.dealStructure,
          prepRoadmap: generatedContent.prepRoadmap,
          recentDeals: generatedContent.recentDeals,
        },
      });

      return NextResponse.json({ status: "complete" });
    } catch (aiError) {
      // Mark as failed so client can detect and offer retry
      console.error("[Deep Dive] AI generation failed, marking as __FAILED__:", aiError);
      await prisma.categoryDeepDive.update({
        where: { categoryId: category.id },
        data: { buyerThesis: "__FAILED__" },
      }).catch((dbErr) => console.error("[Deep Dive] Failed to mark as __FAILED__:", dbErr));

      return NextResponse.json(
        { error: "Generation failed", details: aiError instanceof Error ? aiError.message : "Unknown error" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[Universe Deep Dive POST] Error:", error);
    return NextResponse.json(
      { error: "Generation failed", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// =============================================================================
// Transform AI Deal Structure Coaching to DB format
// =============================================================================

function transformAIDealStructureToDB(
  aiCoaching: {
    likelyStructure: {
      cashEquitySplit: string;
      earnoutLikelihood: "high" | "medium" | "low";
      retentionExpectation: string;
      rationale: string;
    };
    tensionsWithPreferences: Array<{
      founderPreference: string;
      realityCheck: string;
      alternativeApproach: string;
      severity: "high" | "medium" | "low";
    }>;
    negotiationLeverage: {
      strengths: string[];
      weaknesses: string[];
      tacticalAdvice: string;
      leverageScore?: number;
    };
    mentorAdvice: string;
  },
  buyerTypeName?: string
) {
  const cashEquitySplit = `**Likely Structure:** ${aiCoaching.likelyStructure.cashEquitySplit}\n\n${aiCoaching.likelyStructure.rationale}`;

  const earnoutLikelihood = aiCoaching.likelyStructure.earnoutLikelihood;
  const earnoutEmoji = earnoutLikelihood === "high" ? "\u26a0\ufe0f" : earnoutLikelihood === "medium" ? "\ud83d\udcca" : "\u2705";
  const earnoutNorms = `${earnoutEmoji} **Earnout Likelihood:** ${earnoutLikelihood.charAt(0).toUpperCase() + earnoutLikelihood.slice(1)}\n\n${aiCoaching.negotiationLeverage.tacticalAdvice}`;

  const employmentTerms = `**Typical Retention:** ${aiCoaching.likelyStructure.retentionExpectation}\n\n**Mentor Advice:** ${aiCoaching.mentorAdvice}`;

  const tensions = aiCoaching.tensionsWithPreferences.map((t, i) => ({
    statement: t.founderPreference,
    whyItMatters: t.realityCheck,
    options: [t.alternativeApproach],
    rank: i + 1,
    founderPreference: t.founderPreference,
    realityCheck: t.realityCheck,
    alternativeApproach: t.alternativeApproach,
    severity: t.severity,
  }));

  const leverage = {
    have: aiCoaching.negotiationLeverage.strengths,
    against: aiCoaching.negotiationLeverage.weaknesses,
    canBuild: [] as string[],
    strengths: aiCoaching.negotiationLeverage.strengths,
    weaknesses: aiCoaching.negotiationLeverage.weaknesses,
    tacticalAdvice: aiCoaching.negotiationLeverage.tacticalAdvice,
    leverageScore: aiCoaching.negotiationLeverage.leverageScore,
  };

  const structureEntry = {
    buyerType: buyerTypeName || "This Buyer Type",
    upfrontCashRange: aiCoaching.likelyStructure.cashEquitySplit,
    earnoutLikelihood: aiCoaching.likelyStructure.earnoutLikelihood,
    retentionExpectation: aiCoaching.likelyStructure.retentionExpectation,
    rationale: aiCoaching.likelyStructure.rationale,
  };

  return {
    cashEquitySplit,
    earnoutNorms,
    employmentTerms,
    tensionsWithPreferences: aiCoaching.tensionsWithPreferences,
    tensions,
    negotiationLeverage: aiCoaching.negotiationLeverage,
    leverage,
    mentorAdvice: aiCoaching.mentorAdvice,
    structures: [structureEntry],
  };
}
