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

    // Get the buyer category with company and intake data
    const category = await prisma.buyerCategory.findFirst({
      where: {
        id: categoryId,
        company: {
          userId: session.user.id,
        },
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
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    // Build intake context
    const intakeContext = category.company.intakeResponses.reduce((acc, response) => {
      acc[response.questionId] = response.responseText;
      return acc;
    }, {} as Record<string, string>);

    // If no deep dive exists, generate one
    let deepDive = category.deepDive;

    if (!deepDive) {
      console.log("[Deep Dive] Generating AI content for buyer thesis, prep roadmap, and deal structure coaching...");

      // Build founder context for deal structure coaching
      const founderContextForAI = {
        energyLevel: category.company.founderContext?.energyLevel || null,
        timeHorizon: category.company.founderContext?.timeHorizon || null,
        dealBreakers: category.company.founderContext?.dealBreakers || intakeContext["deal-breakers"] || null,
        dealPreferences: intakeContext["deal-preferences"] || null,
      };

      const categoryStrengths = category.strengths as string[] || [];
      const categoryGaps = category.gaps as string[] || [];
      const categoryBuyers = category.exampleBuyers as Array<{ name: string; rationale: string; maActivity?: string }> || [];

      // Run Stage 3A (prep roadmap) and 3B (deal structure) in parallel first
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

      // Build prep roadmap data to feed into buyer thesis (Stage 3A → 4A)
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

      // Now run buyer thesis with Stage 3A output as context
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

      // Build recent deals from category data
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

      deepDive = await prisma.categoryDeepDive.create({
        data: {
          categoryId: category.id,
          buyerThesis: generatedContent.buyerThesis,
          dealStructure: generatedContent.dealStructure,
          prepRoadmap: generatedContent.prepRoadmap,
          recentDeals: generatedContent.recentDeals,
        },
      });
    }

    // Extract enhanced deal structure fields if available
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
        // Spec-aligned structured data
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
        // Legacy deal coaching format (backwards compat)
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
    console.error("[Universe Deep Dive] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch deep dive", details: error instanceof Error ? error.message : "Unknown error" },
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
  // Build the cash/equity split with rationale (legacy flat format)
  const cashEquitySplit = `**Likely Structure:** ${aiCoaching.likelyStructure.cashEquitySplit}\n\n${aiCoaching.likelyStructure.rationale}`;

  // Build earnout section with likelihood
  const earnoutLikelihood = aiCoaching.likelyStructure.earnoutLikelihood;
  const earnoutEmoji = earnoutLikelihood === "high" ? "⚠️" : earnoutLikelihood === "medium" ? "📊" : "✅";
  const earnoutNorms = `${earnoutEmoji} **Earnout Likelihood:** ${earnoutLikelihood.charAt(0).toUpperCase() + earnoutLikelihood.slice(1)}\n\n${aiCoaching.negotiationLeverage.tacticalAdvice}`;

  // Build employment terms with retention expectation
  const employmentTerms = `**Typical Retention:** ${aiCoaching.likelyStructure.retentionExpectation}\n\n**Mentor Advice:** ${aiCoaching.mentorAdvice}`;

  // Map tensions to spec format with ranking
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

  // Map leverage to spec format
  const leverage = {
    have: aiCoaching.negotiationLeverage.strengths,
    against: aiCoaching.negotiationLeverage.weaknesses,
    canBuild: [] as string[],
    strengths: aiCoaching.negotiationLeverage.strengths,
    weaknesses: aiCoaching.negotiationLeverage.weaknesses,
    tacticalAdvice: aiCoaching.negotiationLeverage.tacticalAdvice,
    leverageScore: aiCoaching.negotiationLeverage.leverageScore,
  };

  // Build per-buyer-type structure entry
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

