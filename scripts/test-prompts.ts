/**
 * SYSTEMATIC PROMPT TEST HARNESS
 *
 * Runs all AI prompt stages for test companies and validates output quality.
 * Uses the same AI service functions as the app (not raw API calls).
 *
 * Usage:
 *   npx tsx scripts/test-prompts.ts                  # Test all companies, Stage 2 only
 *   npx tsx scripts/test-prompts.ts wellx             # Test single company
 *   npx tsx scripts/test-prompts.ts --all-stages      # Run all stages (slow, ~5min/company)
 *   npx tsx scripts/test-prompts.ts wellx --all-stages
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { TEST_COMPANIES, getTestCompanyKeys, type TestCompany } from "../lib/test-fixtures";
import {
  generateBuyerCategoriesWithAI,
  generatePrepRoadmapWithAI,
  generateDealStructureCoachingWithAI,
  generateCoreValueDriversWithAI,
  generateMarketContextWithAI,
} from "../lib/ai-service";

// =============================================================================
// Validation checks
// =============================================================================

interface Check {
  name: string;
  passed: boolean;
  detail?: string;
}

function validateStage2(result: any[]): Check[] {
  const checks: Check[] = [];

  // 1. Category count: 3-5
  checks.push({
    name: "Category count (3-5)",
    passed: result.length >= 3 && result.length <= 5,
    detail: `Got ${result.length}`,
  });

  // 2. Score spread ≥ 15 points
  const scores = result.map((c) => c.fitScore);
  const spread = Math.max(...scores) - Math.min(...scores);
  checks.push({
    name: "Score spread ≥ 15 points",
    passed: spread >= 15,
    detail: `Spread: ${spread} (${Math.min(...scores)}-${Math.max(...scores)})`,
  });

  // 3. All scores in 50-90 range
  const validScores = scores.every((s: number) => s >= 50 && s <= 90);
  checks.push({
    name: "Scores in 50-90 range",
    passed: validScores,
    detail: `Scores: ${scores.join(", ")}`,
  });

  // 4. No generic category names
  const genericNames = ["Strategic Acquirers", "Financial Buyers", "PE Firms", "Technology Companies"];
  const hasGeneric = result.some((c: any) =>
    genericNames.some((g) => c.name.toLowerCase().includes(g.toLowerCase()))
  );
  checks.push({
    name: "No generic category names",
    passed: !hasGeneric,
    detail: `Names: ${result.map((c: any) => c.name).join(", ")}`,
  });

  // 5. Each category has ≥ 2 example buyers
  const allHaveBuyers = result.every((c: any) => c.exampleBuyers && c.exampleBuyers.length >= 2);
  checks.push({
    name: "Each category has ≥ 2 example buyers",
    passed: allHaveBuyers,
    detail: result.map((c: any) => `${c.name}: ${c.exampleBuyers?.length || 0} buyers`).join("; "),
  });

  // 6. Each category has strengths and gaps
  const allHaveStrengthsGaps = result.every(
    (c: any) => c.strengths && c.strengths.length >= 2 && c.gaps && c.gaps.length >= 1
  );
  checks.push({
    name: "Each category has strengths (≥2) and gaps (≥1)",
    passed: allHaveStrengthsGaps,
  });

  // 7. Strategic logic is substantive (>50 chars)
  const allHaveLogic = result.every((c: any) => c.strategicLogic && c.strategicLogic.length > 50);
  checks.push({
    name: "Strategic logic is substantive (>50 chars)",
    passed: allHaveLogic,
    detail: result.map((c: any) => `${c.name}: ${c.strategicLogic?.length || 0} chars`).join("; "),
  });

  // 8. Has archetypeId
  const allHaveArchetype = result.every((c: any) =>
    ["distribution-play", "capability-unlock", "merge-to-scale"].includes(c.archetypeId)
  );
  checks.push({
    name: "Valid archetypeId on each category",
    passed: allHaveArchetype,
  });

  // 9. Has realisticVsAspirational
  const allHaveRVA = result.every((c: any) =>
    ["realistic", "stretch", "aspirational"].includes(c.realisticVsAspirational)
  );
  checks.push({
    name: "Valid realisticVsAspirational on each",
    passed: allHaveRVA,
  });

  // 10. No suspicious buyer names (too short or too long)
  const buyerNames = result.flatMap((c: any) => c.exampleBuyers.map((b: any) => b.name));
  const suspiciousNames = buyerNames.filter((n: string) => n.length < 3 || n.split(" ").length > 6);
  checks.push({
    name: "No suspicious buyer names",
    passed: suspiciousNames.length === 0,
    detail: suspiciousNames.length > 0 ? `Suspicious: ${suspiciousNames.join(", ")}` : undefined,
  });

  return checks;
}

function validateStage3A(result: any): Check[] {
  const checks: Check[] = [];
  const items = result?.prepRoadmap || [];

  checks.push({
    name: "Has 4-7 prep items",
    passed: items.length >= 4 && items.length <= 7,
    detail: `Got ${items.length}`,
  });

  const allHaveAction = items.every((i: any) => i.action && i.action.length > 5);
  checks.push({
    name: "Each item has action (>5 chars)",
    passed: allHaveAction,
  });

  const allHavePriority = items.every((i: any) => ["high", "medium", "low"].includes(i.priority));
  checks.push({
    name: "Each item has valid priority",
    passed: allHavePriority,
  });

  const hasWhyItMatters = items.some((i: any) => i.whyItMatters && i.whyItMatters.length > 20);
  checks.push({
    name: "At least some items have whyItMatters",
    passed: hasWhyItMatters,
  });

  return checks;
}

function validateStage3B(result: any): Check[] {
  const checks: Check[] = [];

  checks.push({
    name: "Has likelyStructure",
    passed: !!result?.likelyStructure,
  });

  checks.push({
    name: "Has cashEquitySplit",
    passed: !!result?.likelyStructure?.cashEquitySplit,
  });

  checks.push({
    name: "Has tensionsWithPreferences",
    passed: Array.isArray(result?.tensionsWithPreferences) && result.tensionsWithPreferences.length > 0,
    detail: `Got ${result?.tensionsWithPreferences?.length || 0} tensions`,
  });

  checks.push({
    name: "Has negotiationLeverage",
    passed: !!result?.negotiationLeverage,
  });

  checks.push({
    name: "Has mentorAdvice (>20 chars)",
    passed: result?.mentorAdvice && result.mentorAdvice.length > 20,
  });

  return checks;
}

function validateStage4A(result: any): Check[] {
  const checks: Check[] = [];
  const drivers = result?.coreValueDrivers || [];

  checks.push({
    name: "Has 3-4 value drivers",
    passed: drivers.length >= 3 && drivers.length <= 4,
    detail: `Got ${drivers.length}`,
  });

  const allHaveAnalysis = drivers.every((d: any) => d.analysis && d.analysis.length > 30);
  checks.push({
    name: "Each driver has analysis (>30 chars)",
    passed: allHaveAnalysis,
  });

  checks.push({
    name: "Has synthesizedSummary",
    passed: !!result?.synthesizedSummary && result.synthesizedSummary.length > 20,
  });

  return checks;
}

function validateStage4B(result: any): Check[] {
  const checks: Check[] = [];

  checks.push({
    name: "Has marketContext",
    passed: !!result?.marketContext && result.marketContext.length > 30,
  });

  checks.push({
    name: "Has consolidationDrivers",
    passed: Array.isArray(result?.consolidationDrivers) && result.consolidationDrivers.length > 0,
  });

  checks.push({
    name: "Has timingSignal",
    passed: !!result?.timingSignal && result.timingSignal.length > 10,
  });

  return checks;
}

// =============================================================================
// Test runner
// =============================================================================

async function testCompany(key: string, company: TestCompany, allStages: boolean) {
  console.log("\n" + "=".repeat(60));
  console.log(`TESTING: ${company.name} (${key})`);
  console.log("=".repeat(60));

  const results: Record<string, { checks: Check[]; duration: string; error?: string }> = {};

  // Stage 2: Buyer Categories (always run)
  {
    console.log("\n  ▶ Stage 2: Buyer Categories...");
    const start = Date.now();
    try {
      const result = await generateBuyerCategoriesWithAI(company.name, company.intake);
      const duration = ((Date.now() - start) / 1000).toFixed(1);

      if (!result) {
        results["stage-2"] = { checks: [{ name: "AI returned result", passed: false }], duration: `${duration}s`, error: "null response" };
      } else {
        const checks = validateStage2(result);
        results["stage-2"] = { checks, duration: `${duration}s` };
        console.log(`    ✅ ${result.length} categories in ${duration}s`);
        result.forEach((c: any, i: number) => console.log(`       ${i + 1}. ${c.name} (${c.fitScore})`));
      }
    } catch (err) {
      const duration = ((Date.now() - start) / 1000).toFixed(1);
      results["stage-2"] = {
        checks: [{ name: "No error thrown", passed: false }],
        duration: `${duration}s`,
        error: err instanceof Error ? err.message : "Unknown error",
      };
      console.log(`    ❌ Error: ${err instanceof Error ? err.message : err}`);
    }
  }

  // Additional stages (if --all-stages)
  if (allStages) {
    // Stage 3A: Prep Roadmap
    {
      console.log("\n  ▶ Stage 3A: Prep Roadmap...");
      const start = Date.now();
      try {
        const result = await generatePrepRoadmapWithAI(
          company.name,
          "Test Category",
          company.intake,
          ["Gap 1: Customer concentration", "Gap 2: Small team"]
        );
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        if (!result) {
          results["stage-3a"] = { checks: [{ name: "AI returned result", passed: false }], duration: `${duration}s` };
        } else {
          results["stage-3a"] = { checks: validateStage3A(result), duration: `${duration}s` };
          console.log(`    ✅ ${result.prepRoadmap?.length || 0} items in ${duration}s`);
        }
      } catch (err) {
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        results["stage-3a"] = { checks: [{ name: "No error", passed: false }], duration: `${duration}s`, error: String(err) };
      }
    }

    // Stage 3B: Deal Structure
    {
      console.log("\n  ▶ Stage 3B: Deal Structure...");
      const start = Date.now();
      try {
        const result = await generateDealStructureCoachingWithAI(
          company.name,
          "Test Category",
          company.intake,
          { energyLevel: null, timeHorizon: null, dealBreakers: null, dealPreferences: null }
        );
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        if (!result) {
          results["stage-3b"] = { checks: [{ name: "AI returned result", passed: false }], duration: `${duration}s` };
        } else {
          results["stage-3b"] = { checks: validateStage3B(result), duration: `${duration}s` };
          console.log(`    ✅ Structure received in ${duration}s`);
        }
      } catch (err) {
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        results["stage-3b"] = { checks: [{ name: "No error", passed: false }], duration: `${duration}s`, error: String(err) };
      }
    }

    // Stage 4A: Value Drivers
    {
      console.log("\n  ▶ Stage 4A: Value Drivers...");
      const start = Date.now();
      try {
        const result = await generateCoreValueDriversWithAI(company.name, company.intake);
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        if (!result) {
          results["stage-4a"] = { checks: [{ name: "AI returned result", passed: false }], duration: `${duration}s` };
        } else {
          results["stage-4a"] = { checks: validateStage4A(result), duration: `${duration}s` };
          console.log(`    ✅ ${result.coreValueDrivers?.length || 0} drivers in ${duration}s`);
        }
      } catch (err) {
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        results["stage-4a"] = { checks: [{ name: "No error", passed: false }], duration: `${duration}s`, error: String(err) };
      }
    }

    // Stage 4B: Market Context
    {
      console.log("\n  ▶ Stage 4B: Market Context...");
      const start = Date.now();
      try {
        const result = await generateMarketContextWithAI(company.name, company.intake);
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        if (!result) {
          results["stage-4b"] = { checks: [{ name: "AI returned result", passed: false }], duration: `${duration}s` };
        } else {
          results["stage-4b"] = { checks: validateStage4B(result), duration: `${duration}s` };
          console.log(`    ✅ Context received in ${duration}s`);
        }
      } catch (err) {
        const duration = ((Date.now() - start) / 1000).toFixed(1);
        results["stage-4b"] = { checks: [{ name: "No error", passed: false }], duration: `${duration}s`, error: String(err) };
      }
    }
  }

  return results;
}

// =============================================================================
// Main
// =============================================================================

async function main() {
  const args = process.argv.slice(2);
  const allStages = args.includes("--all-stages");
  const companyKey = args.find((a) => !a.startsWith("--"));

  // Determine which companies to test
  let keysToTest: string[];
  if (companyKey) {
    if (!TEST_COMPANIES[companyKey]) {
      console.error(`Unknown company: "${companyKey}". Available: ${getTestCompanyKeys().join(", ")}`);
      process.exit(1);
    }
    keysToTest = [companyKey];
  } else {
    keysToTest = getTestCompanyKeys();
  }

  console.log("╔" + "═".repeat(58) + "╗");
  console.log("║  EXIT CLARITY — PROMPT TEST HARNESS" + " ".repeat(21) + "║");
  console.log("╠" + "═".repeat(58) + "╣");
  console.log(`║  Companies: ${keysToTest.join(", ").padEnd(45)}║`);
  console.log(`║  Stages: ${allStages ? "ALL (2, 3A, 3B, 4A, 4B)" : "Stage 2 only"}`.padEnd(59) + "║");
  console.log("╚" + "═".repeat(58) + "╝");

  const allResults: Record<string, Record<string, { checks: Check[]; duration: string; error?: string }>> = {};

  for (const key of keysToTest) {
    allResults[key] = await testCompany(key, TEST_COMPANIES[key], allStages);
  }

  // ==========================================================================
  // Summary report
  // ==========================================================================
  console.log("\n\n" + "=".repeat(60));
  console.log("SUMMARY REPORT");
  console.log("=".repeat(60));

  let totalChecks = 0;
  let passedChecks = 0;

  for (const [ck, stages] of Object.entries(allResults)) {
    console.log(`\n  ${TEST_COMPANIES[ck].name}:`);
    for (const [stage, data] of Object.entries(stages)) {
      const passed = data.checks.filter((c) => c.passed).length;
      const total = data.checks.length;
      totalChecks += total;
      passedChecks += passed;

      const status = passed === total ? "✅" : "⚠️";
      console.log(`    ${status} ${stage}: ${passed}/${total} checks passed (${data.duration})`);

      // Show failures
      data.checks
        .filter((c) => !c.passed)
        .forEach((c) => {
          console.log(`       ❌ ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
        });

      if (data.error) {
        console.log(`       💥 Error: ${data.error}`);
      }
    }
  }

  console.log("\n" + "-".repeat(60));
  console.log(`TOTAL: ${passedChecks}/${totalChecks} checks passed`);

  if (passedChecks === totalChecks) {
    console.log("🎉 ALL CHECKS PASSED");
  } else {
    console.log(`⚠️  ${totalChecks - passedChecks} checks failed`);
  }

  console.log("");
}

main().catch((e) => {
  console.error("Test harness failed:", e);
  process.exit(1);
});
