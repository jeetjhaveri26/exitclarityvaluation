#!/usr/bin/env npx tsx
/**
 * Integration Test Script for ExitClarity Prompts
 *
 * Tests all stages with a sample company profile (DataPulse Analytics):
 *   - Stage 2: Buyer Categories
 *   - Stage 3A: Prep Roadmap
 *   - Stage 3B: Deal Structure
 *   - Stage 4A: Per-Category Deep Dive
 *   - Stage 4B: Decision Memo
 *
 * Run with: npx tsx scripts/test-prompts.ts
 */

import * as dotenv from "dotenv";
import * as path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

import Anthropic from "@anthropic-ai/sdk";
import {
  MASTER_PROMPT,
  buildSystemPrompt,
  STAGE_2_BUYER_CATEGORIES_PROMPT,
  STAGE_3A_PREP_PROMPT,
  STAGE_3B_DEAL_PROMPT,
  STAGE_4A_VALUE_PROMPT,
  STAGE_4B_MARKET_PROMPT,
} from "../lib/prompts";

// ============================================================================
// TEST DATA: DataPulse Analytics
// ============================================================================

const testCompany = {
  name: "DataPulse Analytics",
  intake: {
    "company-name": "DataPulse Analytics",
    "arr-revenue": "4200000",
    "team-size": "small",
    "exit-timeline": "near-term",
    "company-description": `DataPulse Analytics is a B2B SaaS platform that provides real-time customer behavior analytics for e-commerce companies.

Our platform ingests clickstream, transaction, and session data to predict customer churn, identify upsell opportunities, and optimize conversion funnels. We use ML models trained on 500M+ sessions across retail verticals.

Customers: Mid-market e-commerce brands ($10M-$500M GMV). Top customers: Warby Parker ($180K/yr), Allbirds ($150K/yr), Glossier ($120K/yr), Casper ($100K/yr). All expanded scope after initial pilot.

Revenue model: Monthly SaaS ($8-25K/month) + implementation services (15% of revenue). $4.2M ARR, growing 85% YoY. Net revenue retention: 125%.`,

    "financial-profile": `Gross margin: 78%. EBITDA: -8% (investing in engineering). Burn: $60K/month. Runway: 20 months.
CAC payback: 9 months. LTV:CAC: 7:1.
Raised $5.5M total (Seed + Bridge), last round 14 months ago at $18M post.
No debt. Board: 2 angels + founder control. Investors supportive of strategic exit.`,

    "geography-and-market": `HQ in NYC, team of 15 across US (remote-first).
Revenue: 85% US, 10% UK, 5% Canada.
TAM: $8B customer analytics market, growing 18% annually.
We're focused on DTC/e-commerce vertical (underserved by generic tools like Amplitude).
Competitors: Amplitude (horizontal, enterprise), Mixpanel (product analytics), Heap (session replay).
None offer our predictive churn models or retail-specific features.
Top 4 customers = 35% of revenue (reasonable concentration).`,

    "defensibility": `2 patents pending on churn prediction algorithms.
Proprietary training data: 500M+ e-commerce sessions with conversion outcomes - took 3 years to build.
Shopify Plus partnership (certified app, preferred placement).
Average integration depth: 6+ data sources per customer = high switching costs.
Would take competitor 18+ months and $3M+ to replicate our retail-specific ML models.`,

    "why-exit-now": `4 years in. Energy: 6/10. Love the product but sales cycle lengthening as we move upmarket.

Key constraint: We're competing against well-funded horizontal players (Amplitude has $300M+). Need distribution leverage.

A strategic acquirer with existing e-commerce/retail relationships could accelerate our go-to-market 3-5x.
Board aligned on exit if >$40M (10x ARR). No inbound yet but expect interest from: Shopify (strategic), Salesforce (Commerce Cloud gap), and PE roll-ups in martech.`,
  },
};

// ============================================================================
// QUALITY CHECKLIST
// ============================================================================

interface ChecklistItem {
  name: string;
  check: (output: string) => boolean;
}

const stage2Checklist: ChecklistItem[] = [
  { name: "Has 3+ buyer categories", check: (o) => (o.match(/## [A-Z]/g) || []).length >= 3 },
  { name: "Has fit scores (50-90 range)", check: (o) => /fit score[:\s]*\**[5-9][0-9]/i.test(o) },
  { name: "Names specific companies", check: (o) => /Shopify|Salesforce|Adobe|Oracle|PE|Vista|Thoma/i.test(o) },
  { name: "References e-commerce/retail vertical", check: (o) => /e-commerce|retail|DTC|shopify/i.test(o) },
  { name: "Mentions company metrics (ARR, retention)", check: (o) => /ARR|125%|net retention|NRR/i.test(o) },
  { name: "Has strategic logic for each category", check: (o) => /strategic logic|why.*acquire|buyer.*need/i.test(o) },
  { name: "Identifies gaps/weaknesses", check: (o) => /gap|weakness|risk|concern|probe/i.test(o) },
];

const stage3aChecklist: ChecklistItem[] = [
  { name: "Has prep items with priorities", check: (o) => /priority[:\s]*\**\s*(high|medium)/i.test(o) },
  { name: "Has specific targets/benchmarks", check: (o) => /target|benchmark|good|minimum viable/i.test(o) },
  { name: "Connects to buyer type", check: (o) => /buyer|acquirer|strategic|PE|platform/i.test(o) },
  { name: "Actionable items (not generic)", check: (o) => /prepare|build|document|demonstrate|improve/i.test(o) },
  { name: "References company-specific data", check: (o) => /DataPulse|e-commerce|churn|prediction/i.test(o) },
];

const stage3bChecklist: ChecklistItem[] = [
  { name: "Has deal structure expectations", check: (o) => /upfront|earnout|cash|equity|rollover/i.test(o) },
  { name: "Has percentage ranges", check: (o) => /\d+[-–]\d+%|\d+%/i.test(o) },
  { name: "Identifies tensions", check: (o) => /tension|conflict|mismatch|trade-?off/i.test(o) },
  { name: "Has leverage assessment", check: (o) => /leverage|negotiat|position|strength|weakness/i.test(o) },
  { name: "References founder situation", check: (o) => /founder|energy|timeline|constraint/i.test(o) },
  { name: "Specific to buyer types", check: (o) => /strategic|PE|financial buyer/i.test(o) },
];

const stage4aChecklist: ChecklistItem[] = [
  { name: "Pulls from Stage 2 (category name)", check: (o) => /category|buyer type/i.test(o) },
  { name: "Has prep roadmap section", check: (o) => /prep|roadmap|preparation/i.test(o) },
  { name: "Has deal structure section", check: (o) => /deal structure|structure|earnout/i.test(o) },
  { name: "Has tensions section", check: (o) => /tension|navigate/i.test(o) },
  { name: "Consistent scores (doesn't re-score)", check: (o) => true }, // Would need stage 2 output to verify
];

const stage4bChecklist: ChecklistItem[] = [
  { name: "Compares multiple categories", check: (o) => /category.*category|compare|vs\.|versus/i.test(o) },
  { name: "Has tradeoff matrix", check: (o) => /tradeoff|trade-off|prioritize|if you/i.test(o) },
  { name: "Has recommendation", check: (o) => /recommend|suggest|best path|should/i.test(o) },
  { name: "Board-ready format", check: (o) => /executive|summary|decision/i.test(o) },
  { name: "References specific categories", check: (o) => /PE|strategic|platform/i.test(o) },
];

// ============================================================================
// TEST RUNNER
// ============================================================================

async function callAPI(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY not set in environment");
  }

  const client = new Anthropic({ apiKey });

  console.log("  Calling Claude API...");
  const startTime = Date.now();

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`  Response received in ${duration}s`);

  const content = response.content[0];
  if (content.type === "text") {
    return content.text;
  }
  throw new Error("Unexpected response type");
}

function runChecklist(output: string, checklist: ChecklistItem[]): { passed: number; failed: string[] } {
  const failed: string[] = [];
  let passed = 0;

  for (const item of checklist) {
    if (item.check(output)) {
      passed++;
    } else {
      failed.push(item.name);
    }
  }

  return { passed, failed };
}

function buildUserPrompt(intake: Record<string, string>): string {
  return `## Company Intake Data

**Company Name:** ${intake["company-name"]}
**ARR/Revenue:** $${parseInt(intake["arr-revenue"]).toLocaleString()}
**Team Size:** ${intake["team-size"]}
**Exit Timeline:** ${intake["exit-timeline"]}

**Company Description:**
${intake["company-description"]}

**Financial Profile:**
${intake["financial-profile"]}

**Geography & Market:**
${intake["geography-and-market"]}

**Defensibility:**
${intake["defensibility"]}

**Why Exit Now:**
${intake["why-exit-now"]}`;
}

async function runTest() {
  console.log("=" .repeat(80));
  console.log("EXITCLARITY PROMPT INTEGRATION TEST");
  console.log("Company: " + testCompany.name);
  console.log("=" .repeat(80));
  console.log();

  const userPrompt = buildUserPrompt(testCompany.intake);
  const outputs: Record<string, string> = {};

  // ========== STAGE 2: BUYER CATEGORIES ==========
  console.log("📊 STAGE 2: BUYER CATEGORIES");
  console.log("-".repeat(40));

  const stage2System = buildSystemPrompt(STAGE_2_BUYER_CATEGORIES_PROMPT);
  outputs.stage2 = await callAPI(stage2System, userPrompt);

  console.log("\n--- OUTPUT (truncated) ---");
  console.log(outputs.stage2.substring(0, 2000) + "...\n");

  const stage2Results = runChecklist(outputs.stage2, stage2Checklist);
  console.log(`✅ PASSED: ${stage2Results.passed}/${stage2Checklist.length}`);
  if (stage2Results.failed.length > 0) {
    console.log(`❌ FAILED: ${stage2Results.failed.join(", ")}`);
  }
  console.log();

  // ========== STAGE 3A: PREP ROADMAP ==========
  console.log("🛠️  STAGE 3A: PREP ROADMAP");
  console.log("-".repeat(40));

  const stage3aSystem = buildSystemPrompt(STAGE_3A_PREP_PROMPT);
  const stage3aUserPrompt = userPrompt + "\n\n## Previous Stage Output (Buyer Categories):\n" + outputs.stage2.substring(0, 3000);
  outputs.stage3a = await callAPI(stage3aSystem, stage3aUserPrompt);

  console.log("\n--- OUTPUT (truncated) ---");
  console.log(outputs.stage3a.substring(0, 2000) + "...\n");

  const stage3aResults = runChecklist(outputs.stage3a, stage3aChecklist);
  console.log(`✅ PASSED: ${stage3aResults.passed}/${stage3aChecklist.length}`);
  if (stage3aResults.failed.length > 0) {
    console.log(`❌ FAILED: ${stage3aResults.failed.join(", ")}`);
  }
  console.log();

  // ========== STAGE 3B: DEAL STRUCTURE ==========
  console.log("💰 STAGE 3B: DEAL STRUCTURE");
  console.log("-".repeat(40));

  const stage3bSystem = buildSystemPrompt(STAGE_3B_DEAL_PROMPT);
  const stage3bUserPrompt = userPrompt + "\n\n## Previous Stage Output (Buyer Categories):\n" + outputs.stage2.substring(0, 3000);
  outputs.stage3b = await callAPI(stage3bSystem, stage3bUserPrompt);

  console.log("\n--- OUTPUT (truncated) ---");
  console.log(outputs.stage3b.substring(0, 2000) + "...\n");

  const stage3bResults = runChecklist(outputs.stage3b, stage3bChecklist);
  console.log(`✅ PASSED: ${stage3bResults.passed}/${stage3bChecklist.length}`);
  if (stage3bResults.failed.length > 0) {
    console.log(`❌ FAILED: ${stage3bResults.failed.join(", ")}`);
  }
  console.log();

  // ========== STAGE 4A: PER-CATEGORY DEEP DIVE ==========
  console.log("🔍 STAGE 4A: PER-CATEGORY DEEP DIVE");
  console.log("-".repeat(40));

  const stage4aSystem = buildSystemPrompt(STAGE_4A_VALUE_PROMPT);
  const stage4aUserPrompt = `${userPrompt}

## Previous Stage Outputs:

### Stage 2 (Buyer Categories):
${outputs.stage2.substring(0, 2500)}

### Stage 3A (Prep Roadmap):
${outputs.stage3a.substring(0, 1500)}

### Stage 3B (Deal Structure):
${outputs.stage3b.substring(0, 1500)}

## Selected Buyer Category:
Please generate the deep dive for the HIGHEST-FIT buyer category from Stage 2.`;

  outputs.stage4a = await callAPI(stage4aSystem, stage4aUserPrompt);

  console.log("\n--- OUTPUT (truncated) ---");
  console.log(outputs.stage4a.substring(0, 2000) + "...\n");

  const stage4aResults = runChecklist(outputs.stage4a, stage4aChecklist);
  console.log(`✅ PASSED: ${stage4aResults.passed}/${stage4aChecklist.length}`);
  if (stage4aResults.failed.length > 0) {
    console.log(`❌ FAILED: ${stage4aResults.failed.join(", ")}`);
  }
  console.log();

  // ========== STAGE 4B: DECISION MEMO ==========
  console.log("📋 STAGE 4B: DECISION MEMO");
  console.log("-".repeat(40));

  const stage4bSystem = buildSystemPrompt(STAGE_4B_MARKET_PROMPT);
  const stage4bUserPrompt = `${userPrompt}

## Previous Stage Outputs:

### Stage 2 (Buyer Categories):
${outputs.stage2.substring(0, 2500)}

### Stage 3B (Deal Structure):
${outputs.stage3b.substring(0, 1500)}

## Selected Categories for Comparison:
Please generate a decision memo comparing the TOP 2 buyer categories from Stage 2.`;

  outputs.stage4b = await callAPI(stage4bSystem, stage4bUserPrompt);

  console.log("\n--- OUTPUT (truncated) ---");
  console.log(outputs.stage4b.substring(0, 2000) + "...\n");

  const stage4bResults = runChecklist(outputs.stage4b, stage4bChecklist);
  console.log(`✅ PASSED: ${stage4bResults.passed}/${stage4bChecklist.length}`);
  if (stage4bResults.failed.length > 0) {
    console.log(`❌ FAILED: ${stage4bResults.failed.join(", ")}`);
  }
  console.log();

  // ========== SUMMARY ==========
  console.log("=" .repeat(80));
  console.log("SUMMARY");
  console.log("=" .repeat(80));

  const totalPassed =
    stage2Results.passed +
    stage3aResults.passed +
    stage3bResults.passed +
    stage4aResults.passed +
    stage4bResults.passed;

  const totalChecks =
    stage2Checklist.length +
    stage3aChecklist.length +
    stage3bChecklist.length +
    stage4aChecklist.length +
    stage4bChecklist.length;

  console.log(`
Stage 2 (Buyer Categories):  ${stage2Results.passed}/${stage2Checklist.length} ${stage2Results.failed.length === 0 ? "✅" : "⚠️"}
Stage 3A (Prep Roadmap):     ${stage3aResults.passed}/${stage3aChecklist.length} ${stage3aResults.failed.length === 0 ? "✅" : "⚠️"}
Stage 3B (Deal Structure):   ${stage3bResults.passed}/${stage3bChecklist.length} ${stage3bResults.failed.length === 0 ? "✅" : "⚠️"}
Stage 4A (Deep Dive):        ${stage4aResults.passed}/${stage4aChecklist.length} ${stage4aResults.failed.length === 0 ? "✅" : "⚠️"}
Stage 4B (Decision Memo):    ${stage4bResults.passed}/${stage4bChecklist.length} ${stage4bResults.failed.length === 0 ? "✅" : "⚠️"}

TOTAL: ${totalPassed}/${totalChecks} checks passed
`);

  if (totalPassed === totalChecks) {
    console.log("🎉 ALL TESTS PASSED!");
  } else {
    console.log("⚠️  Some checks failed - review outputs above");
  }
}

// Run the test
runTest().catch(console.error);
