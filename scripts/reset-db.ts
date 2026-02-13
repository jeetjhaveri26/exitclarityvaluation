/**
 * RESET DATABASE: Wipe all application data.
 * Preserves User/Account/Session tables (auth) but deletes:
 *   - CategoryDeepDive (cascade from BuyerCategory)
 *   - BuyerCategory
 *   - Memo
 *   - AcquisitionRationale
 *   - FounderContext
 *   - IntakeResponse
 *   - Company
 *
 * Usage: npx tsx scripts/reset-db.ts
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { prisma } from "../lib/prisma";

async function main() {
  console.log("=".repeat(60));
  console.log("DATABASE RESET — wiping all application data");
  console.log("=".repeat(60));

  // Count before
  const beforeCounts = {
    companies: await prisma.company.count(),
    intakeResponses: await prisma.intakeResponse.count(),
    founderContexts: await prisma.founderContext.count(),
    rationales: await prisma.acquisitionRationale.count(),
    buyerCategories: await prisma.buyerCategory.count(),
    deepDives: await prisma.categoryDeepDive.count(),
    memos: await prisma.memo.count(),
  };

  console.log("\nBEFORE:");
  Object.entries(beforeCounts).forEach(([table, count]) => {
    console.log(`  ${table}: ${count}`);
  });

  // Delete in dependency order (children first)
  console.log("\nDeleting...");

  const d1 = await prisma.categoryDeepDive.deleteMany();
  console.log(`  CategoryDeepDive: ${d1.count} deleted`);

  const d2 = await prisma.buyerCategory.deleteMany();
  console.log(`  BuyerCategory: ${d2.count} deleted`);

  const d3 = await prisma.memo.deleteMany();
  console.log(`  Memo: ${d3.count} deleted`);

  const d4 = await prisma.acquisitionRationale.deleteMany();
  console.log(`  AcquisitionRationale: ${d4.count} deleted`);

  const d5 = await prisma.founderContext.deleteMany();
  console.log(`  FounderContext: ${d5.count} deleted`);

  const d6 = await prisma.intakeResponse.deleteMany();
  console.log(`  IntakeResponse: ${d6.count} deleted`);

  const d7 = await prisma.company.deleteMany();
  console.log(`  Company: ${d7.count} deleted`);

  // Verify
  const afterCompanies = await prisma.company.count();
  const afterCategories = await prisma.buyerCategory.count();
  const afterUsers = await prisma.user.count();

  console.log("\nAFTER:");
  console.log(`  Companies: ${afterCompanies}`);
  console.log(`  BuyerCategories: ${afterCategories}`);
  console.log(`  Users (preserved): ${afterUsers}`);

  console.log("\n✅ Database reset complete. Auth users preserved.");
}

main()
  .catch((e) => {
    console.error("Reset failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
