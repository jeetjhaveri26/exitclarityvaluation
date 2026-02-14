/**
 * Regenerate WellX buyer categories using v2 prompt.
 * Calls Anthropic API directly with a 3-minute timeout (bypassing the 120s limit in ai-service).
 * Then inserts the results into the database.
 *
 * Usage: npx tsx scripts/regenerate-wellx.ts
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { prisma } from "../lib/prisma";
import { buildBuyerCategoriesPrompt } from "../lib/ai-prompts";
import { buildSystemPrompt, STAGE_2_BUYER_CATEGORIES_PROMPT } from "../lib/prompts";
import { BuyerUniverseResponseSchema } from "../lib/schemas";
import { transformAICategoriesToDB } from "../lib/ai-service";

const COMPANY_ID = "cmlkvaog80001ab8j0g7zfftf"; // WellX (step: complete)

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("No ANTHROPIC_API_KEY set");
    process.exit(1);
  }

  // Get intake responses from DB
  const responses = await prisma.intakeResponse.findMany({
    where: { companyId: COMPANY_ID },
  });

  const intakeContext = responses.reduce((acc, r) => {
    acc[r.questionId] = r.responseText;
    return acc;
  }, {} as Record<string, string>);

  const companyName = intakeContext["company-name"] || "WellX";

  console.log("=".repeat(60));
  console.log(`REGENERATING: ${companyName} (${COMPANY_ID})`);
  console.log("Intake keys:", Object.keys(intakeContext).join(", "));
  console.log("=".repeat(60));

  // Build prompts
  const baseUserPrompt = buildBuyerCategoriesPrompt(companyName, intakeContext);
  const userPrompt = baseUserPrompt + "\n\nCRITICAL: You MUST respond with ONLY a valid JSON object. No markdown, no prose, no explanation outside the JSON. The JSON must have a top-level \"categories\" array. Each category object must include: name (string), strategicLogic (string), fitScore (number 50-90), fitScoreRationale (string), strengths (string[]), gaps (string[]), exampleBuyers (array of {name, strategicSituation, recentActivity, internalChampion}), archetypeId (string like capability-unlock or revenue-bolt-on or platform-play), realisticVsAspirational (realistic or aspirational). Generate 4-6 categories. Respond with ONLY the JSON.";
  const systemPrompt = buildSystemPrompt(STAGE_2_BUYER_CATEGORIES_PROMPT, BuyerUniverseResponseSchema);

  console.log(`System prompt: ${systemPrompt.length} chars`);
  console.log(`User prompt: ${userPrompt.length} chars`);
  console.log("\nCalling Anthropic API (claude-opus-4-20250514, max 6000 tokens)...");

  const startTime = Date.now();

  // 3-minute timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 180000);

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-opus-4-20250514",
        max_tokens: 8000,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const duration = Date.now() - startTime;
    console.log(`\nAPI responded in ${(duration / 1000).toFixed(1)}s (status: ${response.status})`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("API ERROR:", errorText);
      process.exit(1);
    }

    const data = await response.json();
    const rawText = data.content?.[0]?.text || "";
    console.log(`Stop reason: ${data.stop_reason}`);
    console.log(`Input tokens: ${data.usage?.input_tokens}`);
    console.log(`Output tokens: ${data.usage?.output_tokens}`);
    console.log(`Response length: ${rawText.length} chars`);

    // Parse JSON
    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        console.error("Could not parse JSON from response");
        console.log("\nRaw response:\n", rawText.substring(0, 500));
        process.exit(1);
      }
    }

    const aiCategories = parsed.categories;
    if (!aiCategories || aiCategories.length === 0) {
      console.error("No categories in parsed response");
      process.exit(1);
    }

    console.log(`\nParsed ${aiCategories.length} categories:`);
    aiCategories.forEach((cat: any, i: number) => {
      console.log(`  ${i + 1}. ${cat.name} (fit: ${cat.fitScore}) — ${cat.realisticVsAspirational || "?"}`);
    });

    // Transform to DB format
    const dbCategories = transformAICategoriesToDB(aiCategories);

    // Delete any existing categories for this company (safety)
    await prisma.buyerCategory.deleteMany({ where: { companyId: COMPANY_ID } });

    // Insert new categories
    await prisma.buyerCategory.createMany({
      data: dbCategories.map((cat) => ({
        companyId: COMPANY_ID,
        ...cat,
      })),
    });

    console.log(`\n✅ Successfully inserted ${dbCategories.length} categories into DB`);

    // Verify
    const verify = await prisma.buyerCategory.findMany({
      where: { companyId: COMPANY_ID },
      select: { name: true, fitScore: true },
    });
    console.log("\nVerification:");
    verify.forEach((v) => console.log(`  ${v.name} — fit: ${v.fitScore}`));

  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      console.error(`Request timed out after ${(Date.now() - startTime) / 1000}s`);
    } else {
      console.error("Error:", err);
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
