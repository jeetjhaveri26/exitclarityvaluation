/**
 * Diagnostic script: Run Stage 2 (Buyer Categories) for WellX
 * Logs the FULL user prompt and raw API response
 *
 * Usage: npx tsx scripts/test-stage2-wellx.ts
 */

import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });

import { TEST_COMPANIES } from "../lib/test-fixtures";
import { buildBuyerCategoriesPrompt } from "../lib/ai-prompts";
import { buildSystemPrompt, STAGE_2_BUYER_CATEGORIES_PROMPT } from "../lib/prompts";
import { BuyerUniverseResponseSchema } from "../lib/schemas";

const WELLX = TEST_COMPANIES.wellx;
if (!WELLX) {
  console.error("WellX test profile not found");
  process.exit(1);
}

const companyName = WELLX.name;
const ctx = WELLX.intake;

// Build the prompt
const userPrompt = buildBuyerCategoriesPrompt(companyName, ctx);
const systemPrompt = buildSystemPrompt(STAGE_2_BUYER_CATEGORIES_PROMPT, BuyerUniverseResponseSchema);

console.log("=".repeat(80));
console.log("STAGE 2 DIAGNOSTIC: WellX");
console.log("=".repeat(80));

console.log("\n--- INTAKE CONTEXT KEYS ---");
console.log(Object.keys(ctx).join(", "));

console.log("\n--- SYSTEM PROMPT (first 200 chars) ---");
console.log(systemPrompt.substring(0, 200) + "...");
console.log(`[Total system prompt length: ${systemPrompt.length} chars]`);

console.log("\n--- FULL USER PROMPT ---");
console.log(userPrompt);
console.log(`\n[Total user prompt length: ${userPrompt.length} chars]`);

// Check for "Not provided" occurrences
const notProvidedCount = (userPrompt.match(/Not provided/g) || []).length;
console.log(`\n--- "Not provided" count in user prompt: ${notProvidedCount} ---`);

// Now call the API
const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.log("\n⚠️  No ANTHROPIC_API_KEY set. Skipping API call.");
  process.exit(0);
}

console.log("\n--- CALLING ANTHROPIC API ---");
console.log("Model: claude-opus-4-20250514");
console.log("Max tokens: 6000");

const startTime = Date.now();

fetch("https://api.anthropic.com/v1/messages", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
  },
  body: JSON.stringify({
    model: "claude-opus-4-20250514",
    max_tokens: 6000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  }),
})
  .then(async (response) => {
    const duration = Date.now() - startTime;
    console.log(`\nAPI responded in ${duration}ms (status: ${response.status})`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("API ERROR:", errorText);
      process.exit(1);
    }

    const data = await response.json();
    const rawText = data.content?.[0]?.text || "NO TEXT IN RESPONSE";

    console.log("\n--- RAW API RESPONSE ---");
    console.log(rawText);
    console.log(`\n[Response length: ${rawText.length} chars]`);
    console.log(`[Stop reason: ${data.stop_reason}]`);
    console.log(`[Input tokens: ${data.usage?.input_tokens}]`);
    console.log(`[Output tokens: ${data.usage?.output_tokens}]`);

    // Try to parse as JSON
    try {
      const parsed = JSON.parse(rawText);
      console.log("\n--- PARSED JSON (category names + fit scores) ---");
      if (parsed.categories) {
        parsed.categories.forEach((cat: any, i: number) => {
          console.log(`  ${i + 1}. ${cat.name} (fit: ${cat.fitScore}) - ${cat.realisticVsAspirational || "?"}`);
        });
      }
    } catch {
      // Try regex extraction
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          console.log("\n--- PARSED JSON (extracted from response) ---");
          if (parsed.categories) {
            parsed.categories.forEach((cat: any, i: number) => {
              console.log(`  ${i + 1}. ${cat.name} (fit: ${cat.fitScore})`);
            });
          }
        } catch {
          console.log("\n⚠️  Could not parse JSON from response");
        }
      }
    }
  })
  .catch((err) => {
    console.error("Fetch error:", err);
    process.exit(1);
  });
