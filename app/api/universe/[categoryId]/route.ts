import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generatePrepRoadmapWithAI,
  transformAIPrepRoadmapToDB,
  generateDealStructureCoachingWithAI,
  generateBuyerThesisWithAI,
  shouldUseAI,
} from "@/lib/ai-service";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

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

    // In dev mode without database, return mock data
    if (isDev && !useDatabase) {
      return NextResponse.json({
        data: generateMockDeepDive(categoryId),
      });
    }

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
      // Try AI generation first for prep roadmap and deal structure coaching
      let generatedContent;

      if (shouldUseAI()) {
        console.log("Using AI generation for buyer thesis, prep roadmap, and deal structure coaching...");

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

        // Get base content as fallback for buyer thesis and recent deals
        const baseContent = generateContextualDeepDive(
          category.name,
          category.company.name,
          category.description,
          category.fitScore,
          categoryStrengths,
          categoryGaps,
          categoryBuyers,
          intakeContext,
          category.company.founderContext
        );

        generatedContent = {
          ...baseContent,
          // Use AI-generated buyer thesis if available, otherwise fall back to rule-based
          buyerThesis: aiBuyerThesis || baseContent.buyerThesis,
          // Use AI-generated prep roadmap if available
          prepRoadmap: aiRoadmap ? transformAIPrepRoadmapToDB(aiRoadmap, category.name) : baseContent.prepRoadmap,
          // Use AI-generated deal structure coaching if available
          dealStructure: aiDealStructure ? transformAIDealStructureToDB(aiDealStructure, category.name) : baseContent.dealStructure,
        };

        console.log(`[Deep Dive] AI results: thesis=${aiBuyerThesis ? `${aiBuyerThesis.length} chars` : 'FAILED (using fallback)'}, roadmap=${aiRoadmap ? 'OK' : 'FAILED (using fallback)'}, dealStructure=${aiDealStructure ? 'OK' : 'FAILED (using fallback)'}`);
      } else {
        console.log("AI not enabled, using rule-based generation");
        generatedContent = generateContextualDeepDive(
          category.name,
          category.company.name,
          category.description,
          category.fitScore,
          category.strengths as string[] || [],
          category.gaps as string[] || [],
          category.exampleBuyers as Array<{ name: string; rationale: string; maActivity?: string }> || [],
          intakeContext,
          category.company.founderContext
        );
      }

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
      };
      leverage?: {
        have: string[];
        against: string[];
        canBuild: string[];
        strengths?: string[];
        weaknesses?: string[];
        tacticalAdvice?: string;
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
// Mock Data for Development
// =============================================================================

function generateMockDeepDive(categoryId: string) {
  return {
    categoryId,
    categoryName: "Insurance Carriers",
    companyName: "WellX",
    fitScore: 85,
    buyerThesis: `## The Acquisition Case

At **$2.4M ARR**, WellX has proven product-market fit. **140% NRR** signals strong product stickiness. Growing **85% YoY** shows trajectory buyers will pay for.

## Why Insurance Carriers Specifically

Insurance carriers are under pressure to modernize customer engagement and reduce loss ratios. They've tried building internally—it takes 18-24 months and usually fails. Acquisition is faster, de-risked by your existing traction.

For **Aflac or Swiss Re**, the math: your capabilities deployed across their book could save millions in claims costs annually. Your 23% claims reduction data is the headline—that translates to 10 points off their loss ratio.

## The Constraint Flip

Your biggest challenge—**scaling enterprise sales without more dilution**—is exactly what makes you attractive. The right acquirer has already solved this problem at scale. They get your product and proven execution. You get their infrastructure and resources.

## What They're Buying

- Proven claims reduction data (23% improvement documented)
- 68% daily engagement vs 12% industry average
- MGA licenses in 42 states
- 12 existing carrier relationships reduce integration risk

## Bottom Line

Fit score of **85** reflects strong strategic alignment. These buyers have clear motivation and the resources to execute.`,
    dealStructure: {
      cashEquitySplit: "Insurance carriers typically offer 75-90% cash at close. The insurance industry is conservative—they prefer clean deals with minimal ongoing contingencies. Larger carriers may offer some stock, but expect it to be heavily weighted toward cash.",
      earnoutNorms: "Earnouts of 10-20% are common, typically tied to integration milestones (platform migration complete, key customers retained) rather than aggressive growth targets. Carriers understand that post-acquisition, your growth rate will change as you integrate into their distribution.",
      employmentTerms: "Expect 2-3 year employment agreements for key technical and product personnel. Carriers will want your team to lead the integration and potentially expand the platform across their book. Founder roles often transition to 'Head of Digital Engagement' or similar.",
    },
    prepRoadmap: [
      {
        action: "Document claims reduction methodology and data",
        priority: "high",
        timeline: "Immediate",
        rationale: "Your 23% claims reduction is the core value driver. Buyers will scrutinize this data heavily. Prepare cohort analyses, methodology documentation, and third-party validation if possible.",
      },
      {
        action: "Clean up carrier partnership agreements",
        priority: "high",
        timeline: "2-4 weeks",
        rationale: "Your 12 carrier relationships are strategic assets. Ensure contracts are assignable, understand change-of-control provisions, and identify any exclusivity clauses that could complicate an acquisition.",
      },
      {
        action: "Prepare technology architecture documentation",
        priority: "high",
        timeline: "2-4 weeks",
        rationale: "Carriers will need to understand how your platform integrates with core insurance systems (policy admin, claims). Document your existing integrations and the effort required for new ones.",
      },
      {
        action: "Build financial model showing value to acquirer",
        priority: "medium",
        timeline: "4-6 weeks",
        rationale: "Help buyers see the math: if they deploy your platform across their book, what's the claims savings? Build a model they can adapt to their own numbers.",
      },
      {
        action: "Identify and brief key team members",
        priority: "medium",
        timeline: "4-6 weeks",
        rationale: "You mentioned team outcomes matter. Identify who the acquirer will consider 'key' and have preliminary conversations about their willingness to stay through integration.",
      },
    ],
    recentDeals: [
      {
        acquirer: "Aflac",
        target: "Empyrean Benefit Solutions",
        date: "2023",
        rationale: "Acquired benefits technology platform to enhance employer-sponsored insurance engagement",
      },
      {
        acquirer: "Swiss Re",
        target: "IptiQ",
        date: "2022-ongoing",
        rationale: "Built digital insurance platform through multiple technology acquisitions",
      },
      {
        acquirer: "Allianz",
        target: "Simplesurance",
        date: "2022",
        rationale: "Acquired embedded insurance platform for digital distribution capabilities",
      },
    ],
    strengths: [
      "Proven claims reduction data (23% improvement)",
      "68% daily engagement vs 12% industry average",
      "MGA licenses in 42 states",
      "Existing carrier relationships reduce integration risk",
    ],
    gaps: [
      "Enterprise sales capacity limits growth rate",
      "Carrier concentration risk if top partnerships change",
      "2-year founder commitment may not align with your timeline",
    ],
  };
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

// =============================================================================
// Contextual Deep Dive Generation
// =============================================================================

function generateContextualDeepDive(
  categoryName: string,
  companyName: string,
  categoryDescription: string,
  fitScore: number,
  strengths: string[],
  gaps: string[],
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>,
  intakeContext: Record<string, string>,
  founderContext: any
) {
  // NEW fields FIRST, then legacy fallbacks (order matters for the new intake flow!)
  const businessModel = intakeContext["company-description"] || intakeContext["business-model"] || "";
  const financialProfile = intakeContext["financial-profile"] || "";
  // Build traction: include arr-revenue field so metric extraction works
  const arrRevenue = intakeContext["arr-revenue"] || "";
  let traction = financialProfile || intakeContext["traction-metrics"] || "";
  // Prepend ARR if it's stored separately and not already in the financial profile text
  if (arrRevenue && !traction.toLowerCase().includes("arr")) {
    const arrNum = parseFloat(arrRevenue);
    if (arrNum >= 1000000) traction = `ARR: $${(arrNum / 1000000).toFixed(1)}M. ${traction}`;
    else if (arrNum >= 1000) traction = `ARR: $${Math.round(arrNum / 1000)}K. ${traction}`;
    else traction = `ARR: $${arrNum}. ${traction}`;
  }
  const defensibility = intakeContext["defensibility"] || "";
  const competitive = defensibility || intakeContext["competitive-position"] || "";
  const uniqueAssets = defensibility || intakeContext["unique-assets"] || "";
  const geographyAndMarket = intakeContext["geography-and-market"] || "";
  const constraint = intakeContext["why-exit-now"] || intakeContext["biggest-constraint"] || "";
  const timeline = intakeContext["exit-timeline"] || "";
  const dealPrefs = intakeContext["deal-preferences"] || "";
  const dealBreakers = intakeContext["deal-breakers"] || "";
  const ecosystem = geographyAndMarket || intakeContext["ecosystem-peers"] || "";

  // Detect sector for sector-specific content
  const combined = (businessModel + traction + competitive).toLowerCase();
  const isInsurance = combined.includes("insurance") || combined.includes("mga") || combined.includes("carrier");
  const isCrypto = combined.includes("crypto") || combined.includes("blockchain") || combined.includes("web3");
  const isEnergy = combined.includes("battery") || combined.includes("energy") || combined.includes("storage");
  const isFintech = combined.includes("fintech") || combined.includes("bank") || combined.includes("payment");

  // Generate contextual buyer thesis
  const buyerThesis = generateBuyerThesis(
    categoryName,
    companyName,
    exampleBuyers,
    businessModel,
    traction,
    uniqueAssets,
    constraint,
    strengths,
    fitScore
  );

  // Generate deal structure based on category and preferences
  const dealStructure = generateDealStructure(
    categoryName,
    dealPrefs,
    timeline,
    isInsurance,
    isCrypto,
    isEnergy,
    isFintech,
    traction,
    constraint
  );

  // Generate preparation roadmap based on gaps and context
  const prepRoadmap = generatePrepRoadmap(
    categoryName,
    gaps,
    constraint,
    dealBreakers,
    uniqueAssets,
    traction,
    isInsurance,
    isCrypto,
    isEnergy,
    isFintech
  );

  // Generate recent deals based on sector and category
  const recentDeals = generateRecentDeals(
    categoryName,
    exampleBuyers,
    isInsurance,
    isCrypto,
    isEnergy,
    isFintech
  );

  return {
    buyerThesis,
    dealStructure,
    prepRoadmap,
    recentDeals,
  };
}

function generateBuyerThesis(
  categoryName: string,
  companyName: string,
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>,
  businessModel: string,
  traction: string,
  uniqueAssets: string,
  constraint: string,
  strengths: string[],
  fitScore: number
): string {
  // Extract concrete metrics from traction
  const metrics = extractAllMetrics(traction);
  const buyerNames = exampleBuyers.slice(0, 2).map(b => b.name).join(" or ");

  // Build a specific, insightful thesis
  let thesis = "";

  // SECTION 1: The specific acquisition case (not generic)
  thesis += `## The Acquisition Case\n\n`;

  // Lead with the most compelling metric
  if (metrics.arr) {
    thesis += `At **${metrics.arr} ARR**, ${companyName} has proven product-market fit. `;
  } else if (metrics.revenue) {
    thesis += `With **${metrics.revenue} in revenue**, ${companyName} has demonstrated real customer demand. `;
  } else if (metrics.customers) {
    thesis += `With **${metrics.customers} customers**, ${companyName} has validated the market need. `;
  } else {
    thesis += `${companyName} has built something buyers need. `;
  }

  // Add retention if available
  if (metrics.retention) {
    thesis += `**${metrics.retention} retention** signals strong product stickiness. `;
  }

  // Add growth if available
  if (metrics.growth) {
    thesis += `Growing **${metrics.growth} YoY** shows trajectory buyers will pay for.\n\n`;
  } else {
    thesis += `\n\n`;
  }

  // SECTION 2: Why this specific category (tied to their strategy)
  thesis += `## Why ${categoryName} Specifically\n\n`;

  const categoryLower = categoryName.toLowerCase();
  if (categoryLower.includes("carrier") || categoryLower.includes("insurance")) {
    thesis += `Insurance carriers are under pressure to modernize customer engagement and reduce loss ratios. `;
    thesis += `They've tried building internally—it takes 18-24 months and usually fails. `;
    thesis += `Acquisition is faster, de-risked by your existing traction.\n\n`;
    thesis += `For **${buyerNames}**, the math: your capabilities deployed across their book could save millions in claims costs annually.\n\n`;
  } else if (categoryLower.includes("platform") || categoryLower.includes("infrastructure")) {
    thesis += `Platform players are racing for category dominance through horizontal expansion. `;
    thesis += `Your capability fills a gap in their offering that customers are asking for. `;
    thesis += `Building would take 18+ months and distract from core priorities.\n\n`;
    thesis += `For **${buyerNames}**, acquiring you means instant access to proven technology plus your customer relationships.\n\n`;
  } else if (categoryLower.includes("pe") || categoryLower.includes("rollup") || categoryLower.includes("private equity")) {
    thesis += `PE-backed consolidators in this space are acquiring to build scale and operational leverage. `;
    thesis += `You represent a strategic add-on: complementary capabilities that strengthen the platform.\n\n`;
    thesis += `For **${buyerNames}**, the thesis is operational—your team and technology integrate into their existing infrastructure.\n\n`;
  } else if (categoryLower.includes("shortlist") || categoryLower.includes("identified")) {
    thesis += `These are companies you've already identified as potential acquirers. `;
    thesis += `They likely see strategic value in your capabilities based on their existing market position.\n\n`;
    thesis += `Consider: what specific capability or customer relationship would they gain that's hard to replicate?\n\n`;
  } else {
    // Use company-specific data instead of generic text
    if (traction && traction.length > 20) {
      const tractionPreview = traction.split('\n')[0].replace(/\*\*/g, '').substring(0, 100);
      thesis += `Based on your traction (${tractionPreview}...), buyers in this category would gain proven execution rather than starting from scratch.\n\n`;
    } else if (uniqueAssets && uniqueAssets.length > 20) {
      const assetPreview = uniqueAssets.split('\n')[0].replace(/\*\*/g, '').substring(0, 100);
      thesis += `Your key assets (${assetPreview}...) represent capability that would take years to build internally.\n\n`;
    } else {
      // Minimal but useful fallback - focuses on the strategic angle
      thesis += `Buyers in this category are typically looking for capability additions that accelerate their roadmap. `;
      thesis += `The key question: what would they gain from ${companyName} that's hard to build or acquire elsewhere?\n\n`;
    }
  }

  // SECTION 3: The constraint flip (this is the insight)
  if (constraint) {
    thesis += `## The Constraint Flip\n\n`;
    // Summarize the constraint rather than dumping raw intake text
    const constraintLower = constraint.toLowerCase();
    let constraintSummary = "scaling the business";
    if (constraintLower.includes("distribution") || constraintLower.includes("sales cycle") || constraintLower.includes("carrier")) {
      constraintSummary = "distribution and long sales cycles";
    } else if (constraintLower.includes("capital") || constraintLower.includes("funding") || constraintLower.includes("dilution")) {
      constraintSummary = "growth capital constraints";
    } else if (constraintLower.includes("team") || constraintLower.includes("hiring") || constraintLower.includes("capacity")) {
      constraintSummary = "team capacity limitations";
    } else if (constraintLower.includes("regulation") || constraintLower.includes("compliance") || constraintLower.includes("licens")) {
      constraintSummary = "regulatory and compliance overhead";
    } else if (constraintLower.includes("energy") || constraintLower.includes("burn") || constraintLower.includes("exhaust")) {
      constraintSummary = "founder bandwidth and operational fatigue";
    }
    thesis += `Your biggest challenge—**${constraintSummary}**—is exactly what makes you attractive to the right buyer. `;
    thesis += `They've already solved this problem at scale. `;
    thesis += `They get your product and proven execution. You get their infrastructure and resources.\n\n`;
  }

  // SECTION 4: Concrete strengths (pulled from intake)
  if (strengths.length > 0) {
    thesis += `## What They're Buying\n\n`;
    strengths.slice(0, 4).forEach(s => {
      thesis += `- ${s}\n`;
    });
    thesis += `\n`;
  }

  // SECTION 5: The bottom line
  thesis += `## Bottom Line\n\n`;
  if (fitScore >= 80) {
    thesis += `Fit score of **${fitScore}** reflects strong strategic alignment. These buyers have clear motivation and the resources to execute.`;
  } else if (fitScore >= 60) {
    thesis += `Fit score of **${fitScore}** indicates solid potential. There's strategic logic here, though you may need to help buyers see the full picture.`;
  } else {
    thesis += `Fit score of **${fitScore}** suggests exploratory fit. Worth pursuing if you have existing relationships, but may require education on the opportunity.`;
  }

  return thesis.trim();
}

function extractAllMetrics(traction: string): { arr?: string; revenue?: string; customers?: string; growth?: string; retention?: string } {
  const text = traction.toLowerCase();
  const result: { arr?: string; revenue?: string; customers?: string; growth?: string; retention?: string } = {};

  // ARR matching - look for patterns like "$2M ARR", "$500K ARR", "2M ARR"
  const arrMatch = text.match(/\$?([\d.,]+)\s*(m|k|mm)?\s*arr/i) ||
                   traction.match(/ARR[:\s]+\$?([\d.,]+)\s*(M|K|MM)?/i);
  if (arrMatch) {
    const amount = arrMatch[1].replace(/,/g, '');
    const unit = (arrMatch[2] || '').toLowerCase();
    if (unit === 'm' || unit === 'mm') {
      result.arr = `$${amount}M`;
    } else if (unit === 'k') {
      result.arr = `$${amount}K`;
    } else {
      const num = parseFloat(amount);
      if (num >= 1000000) result.arr = `$${(num / 1000000).toFixed(1)}M`;
      else if (num >= 1000) result.arr = `$${Math.round(num / 1000)}K`;
      else result.arr = `$${amount}`;
    }
  }

  // Revenue if no ARR
  if (!result.arr) {
    const revMatch = text.match(/\$?([\d.,]+)\s*(m|k|mm)?\s*(?:revenue|mrr)/i);
    if (revMatch) {
      const amount = revMatch[1].replace(/,/g, '');
      const unit = (revMatch[2] || '').toLowerCase();
      if (unit === 'm' || unit === 'mm') result.revenue = `$${amount}M`;
      else if (unit === 'k') result.revenue = `$${amount}K`;
      else result.revenue = `$${amount}`;
    }
  }

  // Customer count - look for patterns like "50 customers", "200 enterprise clients"
  const custMatch = text.match(/([\d,]+)\s*(?:customer|client|enterprise|logo|user)/i);
  if (custMatch) {
    const num = parseInt(custMatch[1].replace(/,/g, ''));
    if (num >= 1000) result.customers = `${(num/1000).toFixed(0)}K+`;
    else result.customers = `${num}`;
  }

  // Retention - look for patterns like "95% retention", "120% NRR"
  const retMatch = text.match(/([\d.]+)\s*%?\s*(?:retention|nrr|ndr|net\s+revenue)/i);
  if (retMatch) {
    result.retention = `${retMatch[1]}%`;
  }

  // Growth - look for patterns like "100% YoY", "2x growth"
  const growthMatch = text.match(/([\d.]+)\s*%?\s*(?:yoy|year.over.year|growth|mom)/i) ||
                      text.match(/([\d.]+)x\s*(?:growth|yoy)/i);
  if (growthMatch) {
    if (growthMatch[0].includes('x')) {
      result.growth = `${growthMatch[1]}x`;
    } else {
      result.growth = `${growthMatch[1]}%`;
    }
  }

  return result;
}

function extractKeyMetrics(traction: string): string[] {
  const metrics: string[] = [];
  const lines = traction.split('\n');

  for (const line of lines) {
    // Look for lines with numbers/percentages
    if (line.match(/\$[\d,]+[KMB]?|\d+%|\d+[KMB]\+?/) && line.length < 150) {
      const cleaned = line.replace(/^[-•*]\s*/, '').trim();
      if (cleaned) metrics.push(cleaned);
    }
  }

  return metrics;
}

function generateDealStructure(
  categoryName: string,
  dealPrefs: string,
  timeline: string,
  isInsurance: boolean,
  isCrypto: boolean,
  isEnergy: boolean,
  isFintech: boolean,
  traction: string,
  constraint: string
): { cashEquitySplit: string; earnoutNorms: string; employmentTerms: string } {
  const categoryLower = categoryName.toLowerCase();
  const isPE = categoryLower.includes("pe") || categoryLower.includes("private equity") || categoryLower.includes("rollup");
  const isStrategic = categoryLower.includes("strategic") || categoryLower.includes("carrier") || categoryLower.includes("platform");

  let cashEquitySplit = "";
  let earnoutNorms = "";
  let employmentTerms = "";

  if (isPE) {
    cashEquitySplit = "PE buyers typically structure deals with 60-80% cash and 20-40% rollover equity. The equity component aligns your interests with the platform's growth. Expect the cash portion to cover early investor liquidity while founders maintain upside through equity.";
    earnoutNorms = "Earnouts of 20-40% are standard in PE deals, usually tied to financial metrics (revenue, EBITDA) over 2-3 years. PE firms are sophisticated about earnout structures—they want alignment, not conflict. Negotiate for metrics you can control.";
    employmentTerms = "PE platforms typically require 3-4 year commitments from key operators. You'll likely join the platform's leadership team with responsibility beyond just your original business. This is a feature, not a bug—PE values operators who can help build the broader platform.";
  } else if (isStrategic) {
    if (isInsurance) {
      cashEquitySplit = "Insurance carriers prefer clean, cash-heavy deals—typically 75-90% cash at close. The industry is conservative and values certainty. Larger carriers may offer some stock but expect minimal complexity.";
      earnoutNorms = "Earnouts of 10-20% tied to integration milestones (platform migration, customer retention) rather than aggressive growth targets. Carriers understand that post-acquisition dynamics change—they won't hold you to unrealistic standalone growth rates.";
      employmentTerms = "Expect 2-3 year employment agreements for technical and product leaders. Carriers want institutional knowledge transfer and often position acquired founders as 'Head of Innovation' or similar roles with broader mandates.";
    } else if (isCrypto) {
      cashEquitySplit = "Crypto-native acquirers often offer significant token/equity components (40-60%). Traditional finance buyers entering crypto prefer higher cash (70-80%). The mix depends heavily on the acquirer's own equity/token situation and your risk tolerance.";
      earnoutNorms = "Given crypto's volatility, avoid earnouts tied to transaction volumes or token prices. Push for milestone-based earnouts (product launches, regulatory approvals, user thresholds) that you can influence regardless of market conditions.";
      employmentTerms = "Expect 2-3 year commitments focused on integration and regulatory compliance. Your licensing and compliance expertise is often as valuable as the technology—acquirers need you to maintain regulatory standing through the transition.";
    } else if (isEnergy) {
      cashEquitySplit = "Energy sector strategics typically offer 70-85% cash. The industry has long investment horizons and stable balance sheets. Equity components, when offered, can be attractive given the secular tailwinds in energy transition.";
      earnoutNorms = "Earnouts of 15-25% tied to customer retention and platform performance metrics. Energy buyers understand the long sales cycles—they won't penalize you for pipeline deals that slip post-acquisition.";
      employmentTerms = "Energy companies value domain expertise highly. Expect 2-4 year commitments with potential to lead broader initiatives within the acquirer's portfolio. The energy transition is a multi-decade trend—they want committed operators.";
    } else if (isFintech) {
      cashEquitySplit = "Fintech platform acquirers typically offer 65-80% cash, with equity in the combined platform. Given fintech consolidation, equity in a well-positioned acquirer can be valuable. Evaluate their growth trajectory and competitive position.";
      earnoutNorms = "Earnouts of 15-30% are common, often tied to customer adoption metrics (banks onboarded, users activated) rather than pure revenue. These metrics should be achievable given the acquirer's distribution advantage.";
      employmentTerms = "Expect 2-3 year commitments focused on product integration and bank relationship management. Your understanding of bank buyers is valuable—acquirers will want you involved in expanding the combined offering.";
    } else {
      cashEquitySplit = "Strategic acquirers in this space typically offer 70-85% cash at close. The remainder may be acquirer stock or structured earnout. Cash-heavy deals are more common when buyers want clean integration without ongoing contingencies.";
      earnoutNorms = "Earnouts of 15-25% are typical, usually tied to retention milestones (key employees, key customers) rather than aggressive growth targets. Strategic buyers understand that post-acquisition integration affects standalone metrics.";
      employmentTerms = "Key employees usually sign 2-3 year employment agreements. Founder roles vary from full integration leadership to advisory positions depending on the acquirer's needs and your preferences.";
    }
  } else {
    // Non-sector-specific: Generate from intake context instead of generic text
    // Reference actual metrics and constraints from intake
    const hasRevenue = traction && (traction.includes("$") || traction.toLowerCase().includes("arr") || traction.toLowerCase().includes("revenue"));
    const hasTeam = constraint && (constraint.toLowerCase().includes("team") || constraint.toLowerCase().includes("capacity"));

    if (hasRevenue) {
      cashEquitySplit = `Based on your traction profile, expect 60-75% cash at close with the remainder as earnout or equity rollover. Buyers in this category will structure deals based on your revenue quality and customer concentration.`;
    } else {
      cashEquitySplit = `Early-stage companies typically see 40-60% cash at close with significant equity retention. The structure will depend on how much the buyer values your technology vs. team vs. customer relationships.`;
    }

    earnoutNorms = `Earnouts are likely given the acquisition profile. Push for metrics you control (product milestones, integration completion) rather than revenue targets that depend on buyer execution. Typical range: 15-30% of total consideration.`;

    if (hasTeam) {
      employmentTerms = `Given team capacity was identified as a constraint, buyers will likely want 2-3 year commitments to ensure knowledge transfer and continuity. Negotiate for clear completion criteria so you know when you're done.`;
    } else {
      employmentTerms = `Expect 18-24 month minimum commitment. The specific terms depend on how central your role is to the value being acquired—product expertise commands longer retention than operational roles.`;
    }
  }

  // Incorporate founder preferences if provided
  if (dealPrefs) {
    const prefsLower = dealPrefs.toLowerCase();
    if (prefsLower.includes("cash") && prefsLower.includes("prefer")) {
      cashEquitySplit += " Given your preference for cash, this aligns well with typical structures in this category.";
    }
    if (prefsLower.includes("equity") && prefsLower.includes("prefer")) {
      cashEquitySplit += " Your openness to equity could be leveraged to negotiate a higher total valuation.";
    }
  }

  return { cashEquitySplit, earnoutNorms, employmentTerms };
}

function generatePrepRoadmap(
  categoryName: string,
  gaps: string[],
  constraint: string,
  dealBreakers: string,
  uniqueAssets: string,
  traction: string,
  isInsurance: boolean,
  isCrypto: boolean,
  isEnergy: boolean,
  isFintech: boolean
): Array<{ action: string; priority: "high" | "medium" | "low"; timeline: string; rationale: string }> {
  const roadmap: Array<{ action: string; priority: "high" | "medium" | "low"; timeline: string; rationale: string }> = [];

  const categoryLower = categoryName.toLowerCase();
  const isTPA = categoryLower.includes("tpa") || categoryLower.includes("third party");
  const isCarrier = categoryLower.includes("carrier");
  const isPlatform = categoryLower.includes("platform") || categoryLower.includes("tech");
  const isPE = categoryLower.includes("pe") || categoryLower.includes("rollup") || categoryLower.includes("private equity");

  // ==========================================================================
  // INSURANCE-SPECIFIC PREP ROADMAP (HIGHLY ACTIONABLE)
  // ==========================================================================
  if (isInsurance) {
    if (isTPA) {
      // TPA-specific prep - they care about deployment speed and employer value
      roadmap.push({
        action: "Document employer ROI metrics: claims cost reduction, engagement lift, time-to-value",
        priority: "high",
        timeline: "1-2 weeks",
        rationale: "TPAs sell to CFOs. Prepare a one-pager showing cost savings per employee (e.g., '$420/employee/year claims reduction'). Include implementation timeline data.",
      });
      roadmap.push({
        action: "Map your platform to TPA workflow: onboarding, ongoing admin, claims integration",
        priority: "high",
        timeline: "2-3 weeks",
        rationale: "Show exactly how you fit into their existing service delivery. Document API touchpoints with common TPA systems (benefits admin, HRIS connectors).",
      });
      roadmap.push({
        action: "Prepare white-label readiness documentation",
        priority: "high",
        timeline: "2-4 weeks",
        rationale: "TPAs will rebrand your platform. Document your white-labeling capabilities, customization options, and what branding changes require engineering.",
      });
    } else if (isCarrier) {
      // Carrier-specific prep - they care about loss ratio and policyholder engagement
      roadmap.push({
        action: "Build loss ratio impact model with carrier-specific assumptions",
        priority: "high",
        timeline: "1-2 weeks",
        rationale: "Carriers evaluate everything through loss ratio. Model: 'If deployed to 100K policyholders, expected claims reduction of $X based on Y% engagement and Z% behavior change.' Use your actual data.",
      });
      roadmap.push({
        action: "Document MGA licenses by state with assignment/transfer provisions",
        priority: "high",
        timeline: "1-2 weeks",
        rationale: "List each state license, expiration date, and whether it requires regulatory approval to transfer in an acquisition. Flag any licenses held personally vs. by the company.",
      });
      roadmap.push({
        action: "Prepare carrier integration playbook: policy admin, claims systems, data feeds",
        priority: "high",
        timeline: "2-4 weeks",
        rationale: "Document how you've integrated with existing carriers (Guidewire, Duck Creek, legacy systems). Include time/cost estimates for new integrations.",
      });
    } else if (isPlatform) {
      // Platform vendor prep - they want easy integration into their suite
      roadmap.push({
        action: "Document API architecture and integration patterns used with carriers",
        priority: "high",
        timeline: "1-2 weeks",
        rationale: "Platforms will embed you into their core offering. Prepare technical documentation, API specs, and integration case studies showing how carriers deployed your product.",
      });
      roadmap.push({
        action: "Build 'platform economics' model: how your capability increases platform ARPU",
        priority: "high",
        timeline: "2-3 weeks",
        rationale: "Show platform vendors the upsell opportunity: 'Add $15K/carrier/year by bundling engagement.' They think in terms of expanding wallet share with existing customers.",
      });
    }

    // Universal insurance prep items
    roadmap.push({
      action: "Identify which business lines buyers will value most (MGA vs. apps vs. services)",
      priority: "high",
      timeline: "1 week",
      rationale: "Insurance acquirers often want specific capabilities, not everything. The MGA business may be valued on premium multiple while apps may not be valued much. Know what to emphasize and what to potentially wind down.",
    });
    roadmap.push({
      action: "Prepare customer reference package: 3 carriers willing to speak with acquirer",
      priority: "medium",
      timeline: "2-4 weeks",
      rationale: "Acquirers will want to call your customers. Identify 3 carriers who love your product and would give a strong reference. Pre-brief them on potential M&A.",
    });
  }

  // ==========================================================================
  // CRYPTO-SPECIFIC PREP ROADMAP
  // ==========================================================================
  else if (isCrypto) {
    roadmap.push({
      action: "Compile license portfolio: jurisdiction, type, status, renewal dates, transfer requirements",
      priority: "high",
      timeline: "1 week",
      rationale: "Your licenses are the crown jewel. Create a matrix showing each license, what it permits, any restrictions, and what's required to transfer it in a sale.",
    });
    roadmap.push({
      action: "Document banking relationships: partner banks, volume capacity, backup options",
      priority: "high",
      timeline: "1-2 weeks",
      rationale: "Bank relationships are fragile in crypto. List each bank partner, volume limits, relationship tenure, and whether you have backup banking options. Acquirers will stress-test this.",
    });
    roadmap.push({
      action: "Prepare compliance infrastructure documentation: AML policies, KYC processes, SAR filings",
      priority: "high",
      timeline: "2-3 weeks",
      rationale: "Acquirers need to know your compliance posture. Document your AML/KYC processes, any SAR filing history, and how you'd handle a regulatory inquiry.",
    });
    roadmap.push({
      action: "Build transaction economics model: revenue per transaction, cost structure, margin by product",
      priority: "medium",
      timeline: "2-4 weeks",
      rationale: "Show acquirers the unit economics at scale. If they're processing 10x your volume, what does that mean for margins? Include bank fees, compliance costs, and infrastructure costs.",
    });
  }

  // ==========================================================================
  // ENERGY-SPECIFIC PREP ROADMAP
  // ==========================================================================
  else if (isEnergy) {
    roadmap.push({
      action: "Document battery performance dataset: MWh monitored, data points collected, prediction accuracy",
      priority: "high",
      timeline: "1-2 weeks",
      rationale: "Your data is a moat. Quantify it: 'X GWh monitored, Y billion data points, Z% prediction accuracy vs. baseline.' This is what energy buyers can't replicate without years of deployment.",
    });
    roadmap.push({
      action: "Prepare hardware compatibility matrix: which battery systems, BMS integrations, inverters",
      priority: "high",
      timeline: "2-3 weeks",
      rationale: "Energy acquirers will ask about vendor lock-in. Document which hardware you support, integration complexity by vendor, and your hardware-agnostic value proposition.",
    });
    roadmap.push({
      action: "Build customer value model: $/MWh of value delivered, ROI by customer segment",
      priority: "high",
      timeline: "2-4 weeks",
      rationale: "Quantify your value per MWh managed. Show ROI broken down by customer type (utility vs. C&I vs. developer). Acquirers need to model this across their portfolio.",
    });
    roadmap.push({
      action: "Prepare customer concentration analysis with renewal dates and contract terms",
      priority: "medium",
      timeline: "2-3 weeks",
      rationale: "Energy buyers will stress-test customer concentration. Show contract lengths, renewal rates, and revenue concentration. If top 3 customers are >50% revenue, prepare a growth plan.",
    });
  }

  // ==========================================================================
  // FINTECH-SPECIFIC PREP ROADMAP
  // ==========================================================================
  else if (isFintech) {
    roadmap.push({
      action: "Prepare bank customer references: 3 banks willing to discuss implementation and results",
      priority: "high",
      timeline: "2-3 weeks",
      rationale: "Platform acquirers will call your bank customers. Identify champions at 3 banks who'd give strong references. Coordinate with them on what metrics they can share.",
    });
    roadmap.push({
      action: "Document security and compliance posture: SOC 2 status, penetration testing, bank security reviews",
      priority: "high",
      timeline: "1-2 weeks",
      rationale: "Bank-facing tech requires rigorous security. List SOC 2 audit date, any findings, penetration test results, and security questionnaires you've completed.",
    });
    roadmap.push({
      action: "Build conversion funnel metrics by bank segment: activation rates, engagement, time-to-value",
      priority: "high",
      timeline: "2-3 weeks",
      rationale: "Platform buyers model your value by deployment results. Show activation rates, engagement metrics, and business outcomes broken down by bank segment (community, regional, enterprise).",
    });
    roadmap.push({
      action: "Map integration architecture to common core banking systems (FIS, Fiserv, Jack Henry)",
      priority: "medium",
      timeline: "2-4 weeks",
      rationale: "Platform acquirers will deploy you across their customer base. Document your existing integrations and estimate effort for new core banking system integrations.",
    });
  }

  // ==========================================================================
  // PE/ROLLUP-SPECIFIC PREP
  // ==========================================================================
  if (isPE) {
    roadmap.push({
      action: "Prepare EBITDA bridge: current margins, path to 20%+ EBITDA with scale",
      priority: "high",
      timeline: "2-3 weeks",
      rationale: "PE values you on cash flow potential. Even if you're reinvesting for growth, show the margin structure at scale. Identify which costs are investment vs. operational.",
    });
    roadmap.push({
      action: "Document operational infrastructure: what systems, processes, and team can scale 3x",
      priority: "high",
      timeline: "2-4 weeks",
      rationale: "PE platforms acquire to add revenue and operational leverage. Show what infrastructure already exists (CRM, support, onboarding) and where you'd need platform support.",
    });
    roadmap.push({
      action: "Prepare management incentive discussion points: earnout structure, equity roll, role post-acquisition",
      priority: "medium",
      timeline: "2-3 weeks",
      rationale: "PE will want you aligned with platform growth. Think through what earnout metrics you can control, how much equity you'd roll, and what role you want post-close.",
    });
  }

  // ==========================================================================
  // UNIVERSAL PREP ITEMS (only if not already at 6)
  // ==========================================================================
  if (roadmap.length < 5) {
    roadmap.push({
      action: "Identify 2-3 key employees acquirers will consider critical; understand their retention expectations",
      priority: "medium",
      timeline: "2-3 weeks",
      rationale: "Acquirers will lock up key people. Know who they'll want to retain, what those people want (comp, role, location), and any flight risks.",
    });
  }

  if (roadmap.length < 6 && dealBreakers) {
    roadmap.push({
      action: "Draft 'must-haves' document for early buyer conversations",
      priority: "medium",
      timeline: "1-2 weeks",
      rationale: "Surface deal-breakers early to avoid wasted time. Include team outcomes, geographic constraints, and any non-negotiable terms.",
    });
  }

  return roadmap.slice(0, 6);
}

function generateRecentDeals(
  categoryName: string,
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>,
  isInsurance: boolean,
  isCrypto: boolean,
  isEnergy: boolean,
  isFintech: boolean
): Array<{ acquirer: string; target: string; date: string; rationale: string }> {
  const deals: Array<{ acquirer: string; target: string; date: string; rationale: string }> = [];

  // Pull M&A activity from example buyers
  exampleBuyers.forEach(buyer => {
    if (buyer.maActivity && buyer.maActivity.length > 10) {
      deals.push({
        acquirer: buyer.name,
        target: "Various targets",
        date: "2022-2024",
        rationale: buyer.maActivity,
      });
    }
  });

  // Add sector-specific recent deals
  if (isInsurance) {
    if (!deals.find(d => d.acquirer === "Aflac")) {
      deals.push({
        acquirer: "Aflac",
        target: "Empyrean Benefit Solutions",
        date: "2023",
        rationale: "Acquired benefits technology platform to enhance employer engagement",
      });
    }
    deals.push({
      acquirer: "Swiss Re",
      target: "Multiple insurtechs",
      date: "2022-2024",
      rationale: "Built digital insurance capabilities through strategic acquisitions",
    });
    deals.push({
      acquirer: "Allianz X",
      target: "Simplesurance",
      date: "2022",
      rationale: "Acquired embedded insurance platform for digital distribution",
    });
  } else if (isCrypto) {
    deals.push({
      acquirer: "Stripe",
      target: "Bridge (stablecoin infrastructure)",
      date: "2024",
      rationale: "Acquired stablecoin orchestration to expand crypto payment capabilities",
    });
    deals.push({
      acquirer: "Coinbase",
      target: "One River Digital",
      date: "2023",
      rationale: "Acquired institutional crypto asset manager to expand institutional offerings",
    });
    deals.push({
      acquirer: "Circle",
      target: "Multiple infrastructure plays",
      date: "2022-2024",
      rationale: "Building comprehensive stablecoin infrastructure through acquisitions",
    });
  } else if (isEnergy) {
    deals.push({
      acquirer: "Stem Inc",
      target: "AlsoEnergy",
      date: "2022",
      rationale: "Acquired solar/storage monitoring to expand energy intelligence platform",
    });
    deals.push({
      acquirer: "Schneider Electric",
      target: "ETAP",
      date: "2023",
      rationale: "Acquired power systems software to strengthen grid management capabilities",
    });
    deals.push({
      acquirer: "Fluence",
      target: "Nispera",
      date: "2022",
      rationale: "Acquired AI-powered renewable analytics to enhance storage optimization",
    });
  } else if (isFintech) {
    deals.push({
      acquirer: "FIS",
      target: "Bond Financial",
      date: "2023",
      rationale: "Acquired embedded finance platform to enhance banking-as-a-service",
    });
    deals.push({
      acquirer: "Fiserv",
      target: "Finxact",
      date: "2022",
      rationale: "Acquired cloud core banking to modernize bank technology stack",
    });
    deals.push({
      acquirer: "Plaid",
      target: "Cognito",
      date: "2022",
      rationale: "Acquired identity verification to expand financial infrastructure",
    });
  }

  // Deduplicate and limit
  const seen = new Set<string>();
  return deals.filter(d => {
    const key = `${d.acquirer}-${d.target}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 4);
}
