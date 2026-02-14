/**
 * GENERATE DEEP DIVES: Pre-generate AI deep dives for all buyer categories of a company.
 *
 * Usage:
 *   npx tsx scripts/generate-deep-dives.ts WellX
 *
 * This calls the same AI functions the API route uses, but runs them
 * sequentially to avoid overwhelming the API with parallel Opus calls.
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { PrismaClient } from "@prisma/client";
import {
  generateBuyerThesisWithAI,
  generatePrepRoadmapWithAI,
  generateDealStructureCoachingWithAI,
  transformAIPrepRoadmapToDB,
  shouldUseAI,
} from "../lib/ai-service";

const prisma = new PrismaClient();

async function main() {
  const companyName = process.argv[2];
  if (!companyName) {
    console.error("Usage: npx tsx scripts/generate-deep-dives.ts <company-name>");
    process.exit(1);
  }

  if (!shouldUseAI()) {
    console.error("❌ AI not enabled (check ANTHROPIC_API_KEY and USE_MOCK_AI)");
    process.exit(1);
  }

  // Find company
  const company = await prisma.company.findFirst({
    where: { name: { contains: companyName, mode: "insensitive" } },
    include: {
      buyerCategories: { orderBy: { fitScore: "desc" }, include: { deepDive: true } },
      intakeResponses: true,
      founderContext: true,
    },
  });

  if (!company) {
    console.error(`❌ Company "${companyName}" not found`);
    process.exit(1);
  }

  // Build intake context
  const intakeContext = company.intakeResponses.reduce((acc, r) => {
    acc[r.questionId] = r.responseText;
    return acc;
  }, {} as Record<string, string>);

  console.log(`\n🏢 ${company.name} — ${company.buyerCategories.length} categories\n`);

  for (const category of company.buyerCategories) {
    console.log(`\n━━━ ${category.name} (fit: ${category.fitScore}) ━━━`);

    if (category.deepDive) {
      const thesis = category.deepDive.buyerThesis as string;
      // Check if existing deep dive is garbage (rule-based fallback)
      const isGarbage = thesis?.includes("has built something buyers need") ||
                        thesis?.includes("is exactly what makes you attractive. The right acquirer");
      if (!isGarbage) {
        console.log("  ✅ Deep dive exists and looks AI-generated, skipping");
        continue;
      }
      console.log("  ⚠️  Deep dive exists but is rule-based garbage — regenerating");
      await prisma.categoryDeepDive.delete({ where: { id: category.deepDive.id } });
    }

    const categoryStrengths = category.strengths as string[] || [];
    const categoryGaps = category.gaps as string[] || [];
    const categoryBuyers = category.exampleBuyers as Array<{ name: string; rationale: string; maActivity?: string }> || [];

    const founderContextForAI = {
      energyLevel: company.founderContext?.energyLevel || null,
      timeHorizon: company.founderContext?.timeHorizon || null,
      dealBreakers: company.founderContext?.dealBreakers || intakeContext["deal-breakers"] || null,
      dealPreferences: intakeContext["deal-preferences"] || null,
    };

    // Generate sequentially to avoid overwhelming the API
    // Stage 3A: Prep roadmap runs FIRST (its output feeds into buyer thesis)
    console.log("  📋 Generating prep roadmap (Stage 3A)...");
    const startRoadmap = Date.now();
    const aiRoadmap = await generatePrepRoadmapWithAI(
      company.name,
      category.name,
      intakeContext,
      categoryGaps
    );
    console.log(`     ${aiRoadmap ? `✅ OK (${((Date.now() - startRoadmap) / 1000).toFixed(1)}s)` : "❌ FAILED"}`);

    console.log("  💰 Generating deal structure (Stage 3B)...");
    const startDeal = Date.now();
    const aiDealStructure = await generateDealStructureCoachingWithAI(
      company.name,
      category.name,
      intakeContext,
      founderContextForAI
    );
    console.log(`     ${aiDealStructure ? `✅ OK (${((Date.now() - startDeal) / 1000).toFixed(1)}s)` : "❌ FAILED"}`);

    // Stage 4A: Buyer thesis — now receives 3A prep roadmap as context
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

    console.log("  📝 Generating buyer thesis (Stage 4A, with 3A context)...");
    const startThesis = Date.now();
    const aiBuyerThesis = await generateBuyerThesisWithAI(
      company.name,
      category.name,
      intakeContext,
      category.fitScore,
      categoryStrengths,
      categoryGaps,
      categoryBuyers,
      category.description,
      prepDataForThesis
    );
    console.log(`     ${aiBuyerThesis ? `✅ ${aiBuyerThesis.length} chars (${((Date.now() - startThesis) / 1000).toFixed(1)}s)` : "❌ FAILED"}`);

    // Build the deep dive content
    const buyerThesis = aiBuyerThesis || `## Analysis\n\nDeep dive generation for ${category.name} is pending. Please try again.`;
    const prepRoadmap = aiRoadmap ? transformAIPrepRoadmapToDB(aiRoadmap, category.name) : [];

    // Transform deal structure if available
    let dealStructure: any = {};
    if (aiDealStructure) {
      try {
        const ds = aiDealStructure as any;
        dealStructure = {
          cashEquitySplit: `**Likely Structure:** ${ds.likelyStructure?.cashEquitySplit || "TBD"}\n\n${ds.likelyStructure?.rationale || ""}`,
          earnoutNorms: `**Earnout Likelihood:** ${ds.likelyStructure?.earnoutLikelihood || "TBD"}`,
          employmentTerms: `**Typical Retention:** ${ds.likelyStructure?.retentionExpectation || "TBD"}\n\n**Mentor Advice:** ${ds.mentorAdvice || ""}`,
          tensionsWithPreferences: ds.tensionsWithPreferences || [],
          tensions: (ds.tensionsWithPreferences || []).map((t: any, i: number) => ({
            statement: t.founderPreference,
            whyItMatters: t.realityCheck,
            options: [t.alternativeApproach],
            rank: i + 1,
            severity: t.severity,
          })),
          leverage: {
            have: ds.negotiationLeverage?.strengths || [],
            against: ds.negotiationLeverage?.weaknesses || [],
            canBuild: [],
          },
          mentorAdvice: ds.mentorAdvice || "",
          structures: [{
            buyerType: category.name,
            upfrontCashRange: ds.likelyStructure?.cashEquitySplit || "",
            earnoutLikelihood: ds.likelyStructure?.earnoutLikelihood || "",
            retentionExpectation: ds.likelyStructure?.retentionExpectation || "",
            rationale: ds.likelyStructure?.rationale || "",
          }],
        };
      } catch (e) {
        console.log(`     ⚠️  Deal structure transform failed: ${e}`);
      }
    }

    // Save to DB
    await prisma.categoryDeepDive.create({
      data: {
        categoryId: category.id,
        buyerThesis,
        dealStructure,
        prepRoadmap,
        recentDeals: [],
      },
    });

    console.log("  💾 Saved to DB");
  }

  console.log("\n✅ All deep dives generated!\n");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
