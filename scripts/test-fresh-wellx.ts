/**
 * END-TO-END TEST: Fresh WellX intake → processing → verify DB state
 *
 * This script:
 * 1. Finds the first user in the DB (dev user)
 * 2. Creates a Company for that user (or uses existing)
 * 3. Upserts WellX intake responses
 * 4. Calls generateBuyerCategoriesWithAI directly (with debug logging)
 * 5. Inserts results into DB
 * 6. Dumps the final DB state
 *
 * Usage: npx tsx scripts/test-fresh-wellx.ts
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { prisma } from "../lib/prisma";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
} from "../lib/ai-service";

// ============================================================================
// WellX Test Fixture
// ============================================================================
const WELLX_INTAKE = {
  "company-name": "WellX",
  "company-description": `WellX operates a dual business model in insurtech:

1) Insurance MGA: We partner with carriers (Aflac, Cigna) to underwrite and distribute wellness-linked insurance products. Licensed in 12 US states with 6 more pending.

2) SaaS Platform: White-label wellness engagement platform deployed to employer groups through carrier partners. Gamified health challenges, biometric tracking, claims-linked rewards.

Revenue model: MGA commissions (40%) + platform fees per employee per month (60%). Currently serving 3 carrier partners, 45 employer groups, ~15,000 covered lives.`,
  "arr-revenue": "2800000",
  "team-size": "medium",
  "exit-timeline": "near-term",
  "financial-profile": `Gross margin: 65% blended (MGA lower, SaaS 80%+). EBITDA: 12% - profitable, self-sustaining. Burn: positive cash flow since Q3 2024. No debt. 18 months runway at current spend.`,
  "geography-and-market": `HQ Dubai, team of 28 across Dubai and Riyadh. US operations via MGA structure. Primary market: US group insurance through carrier partnerships. Secondary: GCC wellness market. Competitors: Virgin Pulse (acquired by Personify Health), Vitality, Limeade. We differentiate through insurance-native model vs bolt-on wellness.`,
  "defensibility": `Proprietary dataset: 3 years of behavioral data from 50K+ users linked to claims outcomes. 15-22% claims reduction in active wellness participants (validated by 2 carrier partners). MGA licenses in 12 states. Carrier integration certifications. Patent pending on wellness-claims correlation scoring.`,
  "why-exit-now": `5 years in. Energy: 6/10 - MGA works but carrier-by-carrier BD is exhausting. Every new carrier = 6-9 month sales cycle, compliance review, state licensing expansion. We can close 3-4 carriers per year max. A TPA or platform with 50+ carrier relationships could deploy us across their entire book in months. The math doesn't work selling one carrier at a time. Want to find a buyer who already has the distribution we need.`,
};

async function main() {
  console.log("=".repeat(60));
  console.log("FRESH WELLX END-TO-END TEST");
  console.log("=".repeat(60));

  // Step 1: Find a user
  const user = await prisma.user.findFirst();
  if (!user) {
    console.error("No users in database. Sign in to the app first.");
    process.exit(1);
  }
  console.log(`\nUsing user: ${user.email || user.id}`);

  // Step 2: Find existing WellX company for this user, or create new
  let company = await prisma.company.findFirst({
    where: { userId: user.id, name: "WellX" },
  });

  if (company) {
    console.log(`Found existing company: ${company.name} (${company.id})`);
    // Clear all old data
    const d1 = await prisma.categoryDeepDive.deleteMany({ where: { category: { companyId: company.id } } });
    const d2 = await prisma.buyerCategory.deleteMany({ where: { companyId: company.id } });
    const d3 = await prisma.memo.deleteMany({ where: { companyId: company.id } });
    const d4 = await prisma.intakeResponse.deleteMany({ where: { companyId: company.id } });
    console.log(`Cleared: ${d1.count} dives, ${d2.count} categories, ${d3.count} memos, ${d4.count} responses`);

    await prisma.company.update({
      where: { id: company.id },
      data: { name: "WellX", currentStep: "intake" },
    });
  } else {
    company = await prisma.company.create({
      data: {
        userId: user.id,
        name: "WellX",
        currentStep: "intake",
      },
    });
    console.log(`Created company: WellX (${company.id})`);
  }

  // Step 3: Insert intake responses
  console.log("\nInserting intake responses...");
  for (const [questionId, responseText] of Object.entries(WELLX_INTAKE)) {
    await prisma.intakeResponse.upsert({
      where: {
        companyId_questionId: {
          companyId: company.id,
          questionId,
        },
      },
      update: { responseText, questionText: questionId },
      create: {
        companyId: company.id,
        questionId,
        questionText: questionId,
        responseText,
      },
    });
  }
  console.log(`Inserted ${Object.keys(WELLX_INTAKE).length} intake responses`);

  // Step 4: Generate buyer categories with AI
  console.log("\n" + "=".repeat(60));
  console.log("GENERATING BUYER CATEGORIES (Stage 2 — v2 prompt)");
  console.log("=".repeat(60));

  const startTime = Date.now();
  const aiCategories = await generateBuyerCategoriesWithAI("WellX", WELLX_INTAKE);
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);

  if (!aiCategories || aiCategories.length === 0) {
    console.error(`\n❌ AI generation FAILED after ${duration}s — returned null/empty`);
    console.log("Check .debug/ folder for full prompts and responses");
    process.exit(1);
  }

  console.log(`\n✅ AI generated ${aiCategories.length} categories in ${duration}s:`);
  aiCategories.forEach((cat, i) => {
    console.log(`  ${i + 1}. ${cat.name}`);
    console.log(`     Fit: ${cat.fitScore} | ${cat.realisticVsAspirational || "?"}`);
    console.log(`     Logic: ${cat.strategicLogic.substring(0, 100)}...`);
    console.log(`     Buyers: ${cat.exampleBuyers.map((b) => b.name).join(", ")}`);
  });

  // Step 5: Transform and insert into DB
  console.log("\nTransforming and inserting into DB...");
  const dbCategories = transformAICategoriesToDB(aiCategories);

  await prisma.buyerCategory.createMany({
    data: dbCategories.map((cat) => ({
      companyId: company!.id,
      ...cat,
    })),
  });

  // Update company step
  await prisma.company.update({
    where: { id: company.id },
    data: { currentStep: "universe" },
  });

  // Step 6: Verify DB state
  console.log("\n" + "=".repeat(60));
  console.log("DATABASE STATE AFTER GENERATION");
  console.log("=".repeat(60));

  const finalCompany = await prisma.company.findUnique({
    where: { id: company.id },
    include: {
      intakeResponses: { select: { questionId: true } },
      buyerCategories: {
        select: {
          id: true,
          name: true,
          fitScore: true,
          description: true,
          strengths: true,
          gaps: true,
          exampleBuyers: true,
          metadata: true,
        },
        orderBy: { fitScore: "desc" },
      },
    },
  });

  console.log(`\nCompany: ${finalCompany!.name} (${finalCompany!.id})`);
  console.log(`Step: ${finalCompany!.currentStep}`);
  console.log(`Intake responses: ${finalCompany!.intakeResponses.length}`);
  console.log(`Buyer categories: ${finalCompany!.buyerCategories.length}`);

  console.log("\nCategories detail:");
  finalCompany!.buyerCategories.forEach((cat, i) => {
    const meta = cat.metadata as any;
    console.log(`\n  ${i + 1}. ${cat.name} — fit: ${cat.fitScore}`);
    console.log(`     ${cat.description.substring(0, 120)}...`);
    console.log(`     Strengths: ${(cat.strengths as string[]).length}`);
    console.log(`     Gaps: ${(cat.gaps as string[]).length}`);
    console.log(`     Example buyers: ${((cat.exampleBuyers as any[]) || []).map((b: any) => b.name).join(", ")}`);
    console.log(`     Realistic vs Aspirational: ${meta?.realisticVsAspirational || "n/a"}`);
    console.log(`     Solves constraint: ${(meta?.solvesFounderConstraint || "n/a").substring(0, 100)}`);
  });

  // Check debug files
  console.log("\n" + "=".repeat(60));
  console.log("DEBUG FILES");
  console.log("=".repeat(60));

  const { readdirSync } = await import("fs");
  const { join } = await import("path");
  const debugDir = join(process.cwd(), ".debug");
  try {
    const files = readdirSync(debugDir);
    files.forEach((f) => console.log(`  .debug/${f}`));
  } catch {
    console.log("  No .debug/ folder found (DEBUG_AI_CALLS may not be enabled)");
  }

  console.log("\n✅ Test complete.");
}

main()
  .catch((e) => {
    console.error("Test failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
