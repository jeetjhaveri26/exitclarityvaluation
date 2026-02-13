/**
 * SEED TEST COMPANY: Insert a test company with intake data and optionally generate categories.
 *
 * Usage:
 *   npx tsx scripts/seed-test-company.ts wellx
 *   npx tsx scripts/seed-test-company.ts transak --generate
 *   npx tsx scripts/seed-test-company.ts --list
 *
 * Flags:
 *   --generate    Also run Stage 2 (buyer categories) after seeding
 *   --list        List available test companies
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { prisma } from "../lib/prisma";
import { TEST_COMPANIES, getTestCompanyKeys } from "../lib/test-fixtures";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
} from "../lib/ai-service";

async function main() {
  const args = process.argv.slice(2);

  // --list flag
  if (args.includes("--list")) {
    console.log("Available test companies:");
    getTestCompanyKeys().forEach((key) => {
      const company = TEST_COMPANIES[key];
      const revenue = company.intake["arr-revenue"];
      const num = parseFloat(revenue?.replace(/,/g, "") || "0");
      const formatted = num >= 1000000 ? `$${(num / 1000000).toFixed(1)}M` : `$${(num / 1000).toFixed(0)}K`;
      console.log(`  ${key.padEnd(15)} — ${company.name} (${formatted} ARR)`);
    });
    return;
  }

  const companyKey = args.find((a) => !a.startsWith("--"));
  const shouldGenerate = args.includes("--generate");

  if (!companyKey) {
    console.error("Usage: npx tsx scripts/seed-test-company.ts <company-key> [--generate]");
    console.error("       npx tsx scripts/seed-test-company.ts --list");
    process.exit(1);
  }

  const testCompany = TEST_COMPANIES[companyKey];
  if (!testCompany) {
    console.error(`Unknown company key: "${companyKey}"`);
    console.error(`Available: ${getTestCompanyKeys().join(", ")}`);
    process.exit(1);
  }

  console.log("=".repeat(60));
  console.log(`SEEDING: ${testCompany.name}`);
  console.log("=".repeat(60));

  // Step 1: Find a user
  const user = await prisma.user.findFirst();
  if (!user) {
    console.error("No users in database. Sign in to the app first.");
    process.exit(1);
  }
  console.log(`Using user: ${user.email || user.id}`);

  // Step 2: Find existing company by name for this user, or create new
  let company = await prisma.company.findFirst({
    where: { userId: user.id, name: testCompany.name },
  });

  if (company) {
    console.log(`Found existing company: ${company.name} (${company.id})`);
    // Clear all old data
    const d1 = await prisma.categoryDeepDive.deleteMany({ where: { category: { companyId: company.id } } });
    const d2 = await prisma.buyerCategory.deleteMany({ where: { companyId: company.id } });
    const d3 = await prisma.memo.deleteMany({ where: { companyId: company.id } });
    const d4 = await prisma.intakeResponse.deleteMany({ where: { companyId: company.id } });
    const d5 = await prisma.acquisitionRationale.deleteMany({ where: { companyId: company.id } });
    const d6 = await prisma.founderContext.deleteMany({ where: { companyId: company.id } });
    console.log(`Cleared: ${d1.count} dives, ${d2.count} categories, ${d3.count} memos, ${d4.count} responses, ${d5.count} rationales, ${d6.count} contexts`);

    await prisma.company.update({
      where: { id: company.id },
      data: { name: testCompany.name, currentStep: "intake" },
    });
  } else {
    company = await prisma.company.create({
      data: {
        userId: user.id,
        name: testCompany.name,
        currentStep: "intake",
      },
    });
    console.log(`Created company: ${testCompany.name} (${company.id})`);
  }

  // Step 3: Insert intake responses
  console.log("\nInserting intake responses...");
  for (const [questionId, responseText] of Object.entries(testCompany.intake)) {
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
  console.log(`Inserted ${Object.keys(testCompany.intake).length} intake responses`);

  // Step 4: Optionally generate buyer categories
  if (shouldGenerate) {
    console.log("\n" + "=".repeat(60));
    console.log("GENERATING BUYER CATEGORIES (Stage 2)");
    console.log("=".repeat(60));

    const startTime = Date.now();
    const aiCategories = await generateBuyerCategoriesWithAI(testCompany.name, testCompany.intake);
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);

    if (!aiCategories || aiCategories.length === 0) {
      console.error(`\n❌ AI generation FAILED after ${duration}s`);
      console.log("Check .debug/ folder for full prompts and responses");
    } else {
      console.log(`\n✅ Generated ${aiCategories.length} categories in ${duration}s:`);
      aiCategories.forEach((cat, i) => {
        console.log(`  ${i + 1}. ${cat.name} — fit: ${cat.fitScore} (${cat.realisticVsAspirational || "?"})`);
      });

      // Insert into DB
      const dbCategories = transformAICategoriesToDB(aiCategories);
      await prisma.buyerCategory.createMany({
        data: dbCategories.map((cat) => ({
          companyId: company!.id,
          ...cat,
        })),
      });

      await prisma.company.update({
        where: { id: company.id },
        data: { currentStep: "universe" },
      });
      console.log("Inserted into database.");
    }
  }

  // Final state
  console.log("\n" + "=".repeat(60));
  console.log("FINAL STATE");
  console.log("=".repeat(60));

  const finalCompany = await prisma.company.findUnique({
    where: { id: company.id },
    include: {
      intakeResponses: { select: { questionId: true } },
      buyerCategories: {
        select: { name: true, fitScore: true },
        orderBy: { fitScore: "desc" },
      },
    },
  });

  console.log(`Company: ${finalCompany!.name} (${finalCompany!.id})`);
  console.log(`Step: ${finalCompany!.currentStep}`);
  console.log(`Intake responses: ${finalCompany!.intakeResponses.length}`);
  console.log(`Buyer categories: ${finalCompany!.buyerCategories.length}`);
  if (finalCompany!.buyerCategories.length > 0) {
    finalCompany!.buyerCategories.forEach((cat, i) => {
      console.log(`  ${i + 1}. ${cat.name} — fit: ${cat.fitScore}`);
    });
  }

  console.log("\n✅ Seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
