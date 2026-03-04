// =============================================================================
// AI SERVICE FOR M&A INTELLIGENCE
// =============================================================================
//
// ARCHITECTURE (as of 2025-02-05):
//   API Call = MASTER_PROMPT + Stage-Specific Prompt
//
// Each AI generation function uses buildSystemPrompt() to concatenate:
//   - MASTER_PROMPT: Core identity, writing style, guardrails
//   - Stage prompt: Task-specific reasoning framework
//
// =============================================================================

import {
  buildBuyerCategoriesPrompt,
  buildPrepRoadmapPrompt,
  buildBuyerThesisPrompt,
  buildCoreValueDriversPrompt,
  buildMarketContextPrompt,
  buildDealStructureCoachingPrompt,
  buildDecisionMemoPrompt,
} from "./ai-prompts";

import {
  MASTER_PROMPT,
  buildSystemPrompt,
  STAGE_2_BUYER_CATEGORIES_PROMPT,
  STAGE_3A_PREP_PROMPT,
  STAGE_3B_DEAL_PROMPT,
  STAGE_4A_VALUE_PROMPT,
  STAGE_4B_MARKET_PROMPT,
  VALUATION_EXTRACTION_PROMPT,
  VALUATION_ASSUMPTIONS_PROMPT,
} from "./prompts";
import {
  BuyerUniverseResponseSchema,
  PrepRoadmapResponseSchema,
  DealStructureCoachingResponseSchema,
  CategoryDeepDiveResponseSchema,
  ExitDecisionMemoResponseSchema,
  ValuationExtractionSchema,
  ValuationAssumptionsSchema,
} from "./schemas";
import type { ClaudeContentBlock } from "./utils/file-to-claude";
import {
  getBuyerMAProfile,
  isCrunchbaseEnabled,
  type BuyerMAProfile,
} from "./crunchbase";

// Types
interface BuyerCategoryAI {
  name: string;
  strategicLogic: string;
  fitScore: number;
  fitScoreRationale: string;
  strengths: string[];
  gaps: string[];
  solvesFounderConstraint?: string;
  exampleBuyers: Array<{
    name: string;
    strategicSituation: string;
    recentActivity: string;
    internalChampion: string;
    dealSizeRange?: string;
    founderFitNote?: string;
  }>;
  businessLineFocus?: {
    emphasize: string[];
    deEmphasize: string[];
    rationale: string;
  };
  archetypeId: string;
  realisticVsAspirational?: string;
}

interface PrepRoadmapItemAI {
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
  deliverable: string;
  // Enhanced fields for mentor-style guidance
  whyItMatters?: string;
  whatToBuild?: string;
  mentorTip?: string;
  // Spec fields for targets and type
  buyer_category?: string;
  improve?: string;
  target_good?: string;
  target_minimum_viable?: string;
  current_state?: string | null;
  type?: "Gap" | "Strength" | "Table Stakes";
}

interface PrepRoadmapResponseAI {
  prepRoadmap: PrepRoadmapItemAI[];
  businessLineFocus: {
    emphasize: string[];
    deEmphasize: string[];
    rationale: string;
  };
  negotiationPrep: {
    expectedPushback: string[];
    responseStrategy: string[];
  };
}

interface RationaleResponseAI {
  description: string;
  highlights: string[];
  blocker: string;
  unlock: string;
}

interface CoreValueDriversResponseAI {
  coreValueDrivers: Array<{
    driver: string;
    analysis: string;
    buildVsBuy: string;
  }>;
  synthesizedSummary: string;
}

interface MarketContextResponseAI {
  marketContext: string;
  consolidationDrivers: string[];
  timingSignal: string;
}

interface DealStructureCoachingResponseAI {
  likelyStructure: {
    cashEquitySplit: string;
    earnoutLikelihood: "high" | "medium" | "low";
    earnoutNorms?: string;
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
}

// Decision Memo response (Stage 4B)
interface DecisionMemoResponseAI {
  executiveSummary: string;
  categories: Array<{
    name: string;
    fitScore: number;
    expectedStructure: string;
    timeline: string;
    keyStrength: string;
    keyRisk: string;
    fitAndLikelihood: string;
    speedAndStructure: string;
    whatYouGiveUp: string;
  }>;
  tradeoffMatrix: Array<{
    priority: string;
    bestPath: string;
    why: string;
  }>;
  tensionsToResolve: Array<{
    tension: string;
    affectsCategories: string[];
    whyItMatters: string;
  }>;
  recommendation: string;
  nextSteps: string[];
}

// =============================================================================
// DEBUG LOGGING
// =============================================================================

import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { join } from "path";

// Fix: Claude Code sets ANTHROPIC_API_KEY="" in the shell environment,
// which prevents Next.js/dotenv from loading the real value from .env.local.
// Dotenv doesn't override existing env vars, so we manually read it.
if (!process.env.ANTHROPIC_API_KEY) {
  try {
    const envLocalPath = join(process.cwd(), ".env.local");
    if (existsSync(envLocalPath)) {
      const envContent = readFileSync(envLocalPath, "utf-8");
      const match = envContent.match(/^ANTHROPIC_API_KEY=["']?([^"'\n]+)["']?$/m);
      if (match) {
        process.env.ANTHROPIC_API_KEY = match[1];
        console.log(`[AI Service] Loaded ANTHROPIC_API_KEY from .env.local (${match[1].length} chars)`);
      }
    }
  } catch {
    // Silent — will be caught by the !apiKey check in callAnthropicAPI
  }
}

const DEBUG_AI = process.env.DEBUG_AI_CALLS === "true";
let debugCallCounter = 0;

function debugLog(label: string, data: string) {
  if (!DEBUG_AI) return;

  const dir = join(process.cwd(), ".debug");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  debugCallCounter++;
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `${debugCallCounter}_${ts}_${safeLabel}.txt`;
  const filepath = join(dir, filename);

  writeFileSync(filepath, data, "utf-8");
  console.log(`[DEBUG AI] Wrote ${data.length} chars → .debug/${filename}`);
}

// =============================================================================
// MODEL CONFIGURATION
// =============================================================================

// Sonnet is the default — fast enough (15-40s) to fit in Vercel's 60s function limit.
// Opus (60-150s) caused 504 timeouts in production.
const DEFAULT_MODEL = "claude-sonnet-4-20250514";
const SONNET_MODEL = "claude-sonnet-4-20250514";

// Model override for admin testing — allows switching to Sonnet for fast iteration
let _modelOverride: string | null = null;

export function setModelOverride(model: string) {
  _modelOverride = model;
}

export function clearModelOverride() {
  _modelOverride = null;
}

// =============================================================================
// MAIN AI CALL FUNCTION
// =============================================================================

async function callAnthropicAPI(
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number = 4000
): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    console.error("[AI Service] CRITICAL: ANTHROPIC_API_KEY not set - all AI generation will fail and use template fallbacks!");
    return null;
  }

  const model = _modelOverride || DEFAULT_MODEL;
  console.log("[AI Service] Starting API call...");
  console.log(`[AI Service] Model: ${model} | System prompt: ${systemPrompt.length} chars, User prompt: ${userPrompt.length} chars, max_tokens: ${maxTokens}`);
  const startTime = Date.now();

  // Debug: log full prompts
  if (DEBUG_AI) {
    debugLog("system_prompt", systemPrompt);
    debugLog("user_prompt", userPrompt);
    console.log("[DEBUG AI] === SYSTEM PROMPT (first 500 chars) ===");
    console.log(systemPrompt.substring(0, 500));
    console.log("[DEBUG AI] === USER PROMPT (first 500 chars) ===");
    console.log(userPrompt.substring(0, 500));
    console.log("[DEBUG AI] ====================================");
  }

  try {
    // Add timeout using AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 110000); // 110s timeout — must finish before Vercel's 120s function limit for deep dive route

    const requestBody = JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: userPrompt,
        },
      ],
    });

    // Use Node.js https module instead of fetch to bypass Next.js fetch
    // patching, which adds caching/revalidation that causes 60s timeouts
    // on long-running AI calls.
    const responseText = await new Promise<string>((resolve, reject) => {
      const https = require("https");
      const url = new URL("https://api.anthropic.com/v1/messages");

      const req = https.request(
        {
          hostname: url.hostname,
          path: url.pathname,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "Content-Length": Buffer.byteLength(requestBody),
          },
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (res: any) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf-8");
            if (res.statusCode !== 200) {
              reject(new Error(`API ${res.statusCode}: ${body.substring(0, 200)}`));
            } else {
              resolve(body);
            }
          });
        }
      );

      req.on("error", reject);

      // Wire up abort controller
      const onAbort = () => {
        req.destroy();
        reject(new Error("Request aborted (timeout)"));
      };
      controller.signal.addEventListener("abort", onAbort, { once: true });

      req.write(requestBody);
      req.end();
    });

    clearTimeout(timeoutId);

    const data = JSON.parse(responseText);
    const duration = Date.now() - startTime;
    const rawText = data.content?.[0]?.text || "";

    console.log(`[AI Service] API call completed in ${duration}ms`);
    console.log(`[AI Service] stop_reason: ${data.stop_reason}, input_tokens: ${data.usage?.input_tokens}, output_tokens: ${data.usage?.output_tokens}`);
    console.log(`[AI Service] Response: ${rawText.length} chars`);

    // Debug: log full response
    if (DEBUG_AI) {
      debugLog("api_response", JSON.stringify({
        stop_reason: data.stop_reason,
        usage: data.usage,
        duration_ms: duration,
        response_length: rawText.length,
        response_text: rawText,
      }, null, 2));
      console.log("[DEBUG AI] === RESPONSE (first 500 chars) ===");
      console.log(rawText.substring(0, 500));
      console.log("[DEBUG AI] ====================================");
    }

    return rawText || null;
  } catch (error) {
    const duration = Date.now() - startTime;
    if (error instanceof Error && error.name === 'AbortError') {
      console.error(`[AI Service] Request timed out after ${duration}ms`);
    } else {
      console.error(`[AI Service] Error after ${duration}ms:`, error);
    }
    if (DEBUG_AI) debugLog("api_exception", `Error after ${duration}ms: ${error}`);
    return null;
  }
}

// =============================================================================
// PARSE JSON FROM AI RESPONSE
// =============================================================================

function parseAIResponse<T>(response: string | null): T | null {
  if (!response) return null;

  try {
    // Try to find JSON in the response
    // First try: direct parse
    try {
      return JSON.parse(response) as T;
    } catch {
      // Continue to regex extraction
    }

    // Second try: find JSON object in response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as T;
    }

    // Third try: find JSON array in response
    const arrayMatch = response.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      return JSON.parse(arrayMatch[0]) as T;
    }

    console.error("Could not find JSON in AI response");
    return null;
  } catch (error) {
    console.error("Error parsing AI response:", error);
    return null;
  }
}

// =============================================================================
// BUYER CATEGORIES GENERATION
// =============================================================================

export async function generateBuyerCategoriesWithAI(
  companyName: string,
  ctx: Record<string, string>
): Promise<BuyerCategoryAI[] | null> {
  const userPrompt = buildBuyerCategoriesPrompt(companyName, ctx);
  // Stage 2: Buyer Categories - concatenate master + stage prompt + schema
  const systemPrompt = buildSystemPrompt(STAGE_2_BUYER_CATEGORIES_PROMPT, BuyerUniverseResponseSchema);
  // Buyer categories need more tokens — Opus generates verbose JSON with 4-5 categories + example buyers
  const response = await callAnthropicAPI(systemPrompt, userPrompt, 8000);

  if (!response) return null;

  const parsed = parseAIResponse<{ categories: BuyerCategoryAI[] }>(response);
  return parsed?.categories || null;
}

// Transform AI response to database format
// Preserves all rich AI fields including solvesFounderConstraint, businessLineFocus,
// realisticVsAspirational, dealSizeRange, and founderFitNote
export function transformAICategoriesToDB(
  aiCategories: BuyerCategoryAI[]
): Array<{
  name: string;
  description: string;
  fitScore: number;
  fitReasoning: string;
  strengths: string[];
  gaps: string[];
  exampleBuyers: Array<{
    name: string;
    rationale: string;
    maActivity?: string;
    verified?: boolean;
    dealSizeRange?: string;
    founderFitNote?: string;
  }>;
  archetypeId: string;
  qualifierIds: string[];
  metadata: {
    solvesFounderConstraint?: string;
    businessLineFocus?: { emphasize: string[]; deEmphasize: string[]; rationale: string };
    realisticVsAspirational?: string;
  };
}> {
  return aiCategories.map((cat) => ({
    name: cat.name,
    description: cat.strategicLogic,
    fitScore: cat.fitScore,
    fitReasoning: cat.fitScoreRationale,
    strengths: cat.strengths,
    gaps: cat.gaps,
    exampleBuyers: cat.exampleBuyers.map((buyer) => ({
      name: buyer.name,
      rationale: `${buyer.strategicSituation}. Champion: ${buyer.internalChampion}`,
      maActivity: buyer.recentActivity,
      dealSizeRange: buyer.dealSizeRange,
      founderFitNote: buyer.founderFitNote,
    })),
    archetypeId: cat.archetypeId || "capability-unlock",
    qualifierIds: [],
    metadata: {
      solvesFounderConstraint: cat.solvesFounderConstraint,
      businessLineFocus: cat.businessLineFocus,
      realisticVsAspirational: cat.realisticVsAspirational,
    },
  }));
}

// =============================================================================
// BUYER THESIS GENERATION (AI-powered deep dive)
// =============================================================================

export async function generateBuyerThesisWithAI(
  companyName: string,
  categoryName: string,
  ctx: Record<string, string>,
  fitScore: number,
  strengths: string[],
  gaps: string[],
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>,
  categoryDescription: string,
  prepRoadmapData?: Array<{
    action: string;
    improve?: string;
    priority: string;
    timeline: string;
    rationale: string;
    whyItMatters?: string;
    type?: string;
  }>
): Promise<string | null> {
  const userPrompt = buildBuyerThesisPrompt(
    companyName, categoryName, ctx, fitScore,
    strengths, gaps, exampleBuyers, categoryDescription,
    prepRoadmapData
  );
  // Use MASTER_PROMPT + Stage 4A for deep dive context + schema
  const systemPrompt = buildSystemPrompt(STAGE_4A_VALUE_PROMPT, CategoryDeepDiveResponseSchema);
  // Lower max_tokens since thesis is ~500 words
  const response = await callAnthropicAPI(systemPrompt, userPrompt, 2000);

  if (!response) return null;

  // Response is raw markdown, not JSON — return as-is
  // Strip any accidental code fences
  return response.replace(/^```(?:markdown)?\n?/g, "").replace(/\n?```$/g, "").trim();
}

// =============================================================================
// CRUNCHBASE ENRICHMENT
// =============================================================================

interface EnrichedBuyer {
  name: string;
  rationale: string;
  maActivity?: string;
  verified: boolean;
  crunchbaseData?: {
    acquisitionCount: number;
    activeAcquirer: boolean;
    recentDeals: Array<{ target: string; date: string; price?: string }>;
  };
}

/**
 * Enrich AI-generated buyer categories with Crunchbase M&A verification.
 * This runs AFTER AI generation to validate and enhance the data.
 */
export async function enrichCategoriesWithCrunchbase(
  categories: Array<{
    name: string;
    description: string;
    fitScore: number;
    fitReasoning: string;
    strengths: string[];
    gaps: string[];
    exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>;
    archetypeId: string;
    qualifierIds: string[];
  }>
): Promise<typeof categories> {
  if (!isCrunchbaseEnabled()) {
    console.log("[AI Service] Crunchbase not configured, skipping enrichment");
    return categories;
  }

  console.log("[AI Service] Enriching buyer categories with Crunchbase data...");
  const startTime = Date.now();

  // Collect all unique buyer names across categories
  const allBuyerNames = new Set<string>();
  categories.forEach((cat) => {
    cat.exampleBuyers.forEach((buyer) => {
      allBuyerNames.add(buyer.name);
    });
  });

  console.log(`[AI Service] Verifying ${allBuyerNames.size} unique buyers...`);

  // Fetch Crunchbase profiles for all buyers (with rate limiting built in)
  const buyerProfiles = new Map<string, BuyerMAProfile>();

  // Process in batches of 3 to respect rate limits
  const buyerArray = Array.from(allBuyerNames);
  const batchSize = 3;

  for (let i = 0; i < buyerArray.length; i += batchSize) {
    const batch = buyerArray.slice(i, i + batchSize);
    const profiles = await Promise.all(
      batch.map((name) => getBuyerMAProfile(name))
    );

    batch.forEach((name, idx) => {
      buyerProfiles.set(name, profiles[idx]);
    });

    // Small delay between batches
    if (i + batchSize < buyerArray.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  // Enrich categories with Crunchbase data
  const enrichedCategories = categories.map((cat) => {
    const enrichedBuyers = cat.exampleBuyers.map((buyer) => {
      const profile = buyerProfiles.get(buyer.name);

      if (!profile || !profile.verified) {
        // Buyer not found in Crunchbase - mark as unverified
        return {
          ...buyer,
          maActivity: buyer.maActivity
            ? `${buyer.maActivity} [⚠️ Not verified via Crunchbase]`
            : "[⚠️ M&A activity not verified]",
        };
      }

      // Format enriched M&A activity
      let maActivity: string;

      if (profile.activeAcquirer && profile.recentAcquisitions.length > 0) {
        // Active acquirer with recent deals
        const recentDeal = profile.recentAcquisitions[0];
        maActivity = `✓ VERIFIED: ${profile.acquisitionCount} acquisitions total. Recent: ${recentDeal.target} (${recentDeal.date})${recentDeal.price ? ` - ${recentDeal.price}` : ""}`;
      } else if (profile.acquisitionCount > 0) {
        // Has acquisitions but not recently active
        maActivity = `✓ VERIFIED: ${profile.acquisitionCount} past acquisitions (not active in last 2 years)`;
      } else {
        // No acquisition history
        maActivity = `✓ VERIFIED: No public acquisition history found`;
      }

      return {
        ...buyer,
        maActivity,
      };
    });

    return {
      ...cat,
      exampleBuyers: enrichedBuyers,
    };
  });

  const duration = Date.now() - startTime;
  console.log(`[AI Service] Crunchbase enrichment completed in ${duration}ms`);

  // Log summary
  let verified = 0;
  let activeAcquirers = 0;
  buyerProfiles.forEach((profile) => {
    if (profile.verified) verified++;
    if (profile.activeAcquirer) activeAcquirers++;
  });
  console.log(`[AI Service] Verified: ${verified}/${allBuyerNames.size}, Active Acquirers: ${activeAcquirers}`);

  return enrichedCategories;
}

// =============================================================================
// PREP ROADMAP GENERATION
// =============================================================================

export async function generatePrepRoadmapWithAI(
  companyName: string,
  categoryName: string,
  ctx: Record<string, string>,
  gaps: string[]
): Promise<PrepRoadmapResponseAI | null> {
  const userPrompt = buildPrepRoadmapPrompt(companyName, categoryName, ctx, gaps);
  // Stage 3A: Prep Roadmap - concatenate master + stage prompt + schema
  const systemPrompt = buildSystemPrompt(STAGE_3A_PREP_PROMPT, PrepRoadmapResponseSchema);
  const response = await callAnthropicAPI(systemPrompt, userPrompt);

  if (!response) return null;

  return parseAIResponse<PrepRoadmapResponseAI>(response);
}

// Transform AI response to database format
export function transformAIPrepRoadmapToDB(
  aiRoadmap: PrepRoadmapResponseAI,
  buyerCategoryName?: string
): Array<{
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
  whyItMatters?: string;
  whatToBuild?: string;
  mentorTip?: string;
  buyerCategory?: string;
  improve?: string;
  targetGood?: string;
  targetMinimumViable?: string;
  currentState?: string | null;
  type?: string;
}> {
  return aiRoadmap.prepRoadmap.map((item) => ({
    action: item.action,
    priority: item.priority,
    timeline: item.timeline,
    // Combine rationale with deliverable for backwards compatibility
    rationale: `${item.rationale} Deliverable: ${item.deliverable}`,
    // Include enhanced fields if available
    whyItMatters: item.whyItMatters,
    whatToBuild: item.whatToBuild,
    mentorTip: item.mentorTip,
    // Spec fields: targets, type, buyer category
    buyerCategory: item.buyer_category || buyerCategoryName,
    improve: item.improve || item.action,
    targetGood: item.target_good,
    targetMinimumViable: item.target_minimum_viable,
    currentState: item.current_state,
    type: item.type,
  }));
}

// =============================================================================
// RATIONALE GENERATION - REMOVED
// =============================================================================
// Stage 1 (Rationale) has been removed from the architecture.
// The rationale functionality was absorbed into Stage 3B (Deal Structure).
// Stage 2 (Buyer Categories) is now the first output after intake.
// =============================================================================

// =============================================================================
// CORE VALUE DRIVERS GENERATION
// =============================================================================

export async function generateCoreValueDriversWithAI(
  companyName: string,
  ctx: Record<string, string>,
  prepRoadmapData?: Array<{
    improve: string;
    action: string;
    whyItMatters: string;
    priority: string;
    type: string;
    buyerCategory: string;
  }>
): Promise<CoreValueDriversResponseAI | null> {
  const userPrompt = buildCoreValueDriversPrompt(companyName, ctx, prepRoadmapData);
  // Stage 4A: Value Drivers - concatenate master + stage prompt + schema
  const systemPrompt = buildSystemPrompt(STAGE_4A_VALUE_PROMPT, CategoryDeepDiveResponseSchema);
  const response = await callAnthropicAPI(systemPrompt, userPrompt);

  if (!response) return null;

  return parseAIResponse<CoreValueDriversResponseAI>(response);
}

// =============================================================================
// MARKET CONTEXT GENERATION
// =============================================================================

export async function generateMarketContextWithAI(
  companyName: string,
  ctx: Record<string, string>
): Promise<MarketContextResponseAI | null> {
  const userPrompt = buildMarketContextPrompt(companyName, ctx);
  // Stage 4B: Market Context - concatenate master + stage prompt + schema
  const systemPrompt = buildSystemPrompt(STAGE_4B_MARKET_PROMPT, ExitDecisionMemoResponseSchema);
  const response = await callAnthropicAPI(systemPrompt, userPrompt);

  if (!response) return null;

  return parseAIResponse<MarketContextResponseAI>(response);
}

// =============================================================================
// DEAL STRUCTURE COACHING GENERATION
// =============================================================================

export async function generateDealStructureCoachingWithAI(
  companyName: string,
  buyerCategoryName: string,
  ctx: Record<string, string>,
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  }
): Promise<DealStructureCoachingResponseAI | null> {
  const userPrompt = buildDealStructureCoachingPrompt(
    companyName,
    buyerCategoryName,
    ctx,
    founderContext
  );
  // Stage 3B: Deal Structure Coaching - concatenate master + stage prompt + schema
  const systemPrompt = buildSystemPrompt(STAGE_3B_DEAL_PROMPT, DealStructureCoachingResponseSchema);
  const response = await callAnthropicAPI(systemPrompt, userPrompt);

  if (!response) return null;

  return parseAIResponse<DealStructureCoachingResponseAI>(response);
}

// =============================================================================
// DECISION MEMO GENERATION (Stage 4B)
// =============================================================================

// =============================================================================
// VALUATION: DOCUMENT EXTRACTION + PROJECTION GENERATION
// =============================================================================

// Types for valuation
export interface ValuationHistoricalYear {
  label: string;
  revenue: number | null;
  cogs: number | null;
  rd: number | null;
  sm: number | null;
  ga: number | null;
  da: number | null;
  interestExpense: number | null;
  taxRate: number | null;
  capex: number | null;
  cash: number | null;
  accountsReceivable: number | null;
  accountsPayable: number | null;
  longTermDebt: number | null;
}

export interface ValuationExtractionResult {
  years: ValuationHistoricalYear[];
  extractionSummary: string;
}

export interface ValuationAssumptionYear {
  year: number;
  revenueGrowthRate: number;
  grossMarginPct: number;
  rdPct: number;
  smPct: number;
  gaPct: number;
  daPct: number;
  capexPct: number;
  taxRate: number;
  dso: number;
  dpo: number;
  rationale: string;
}

export interface ValuationAssumptionsResult {
  years: ValuationAssumptionYear[];
  overallRationale: string;
}

/**
 * Calls the Anthropic API with a content block array as the user message.
 * Used for document extraction where the user turn contains PDF/text blocks.
 */
async function callAnthropicAPIWithBlocks(
  systemPrompt: string,
  contentBlocks: ClaudeContentBlock[],
  maxTokens: number = 4000
): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    console.error("[AI Service] CRITICAL: ANTHROPIC_API_KEY not set");
    return null;
  }

  const model = _modelOverride || DEFAULT_MODEL;
  console.log(`[AI Service] Starting document extraction API call with ${contentBlocks.length} content blocks...`);
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 110000);

    const requestBody = JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: contentBlocks,
        },
      ],
    });

    const responseText = await new Promise<string>((resolve, reject) => {
      const https = require("https");
      const url = new URL("https://api.anthropic.com/v1/messages");

      const req = https.request(
        {
          hostname: url.hostname,
          path: url.pathname,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "Content-Length": Buffer.byteLength(requestBody),
          },
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (res: any) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf-8");
            if (res.statusCode !== 200) {
              reject(new Error(`API ${res.statusCode}: ${body.substring(0, 200)}`));
            } else {
              resolve(body);
            }
          });
        }
      );

      req.on("error", reject);

      const onAbort = () => {
        req.destroy();
        reject(new Error("Request aborted (timeout)"));
      };
      controller.signal.addEventListener("abort", onAbort, { once: true });

      req.write(requestBody);
      req.end();
    });

    clearTimeout(timeoutId);

    const data = JSON.parse(responseText);
    const duration = Date.now() - startTime;
    const rawText = data.content?.[0]?.text || "";

    console.log(`[AI Service] Document extraction completed in ${duration}ms`);
    console.log(`[AI Service] stop_reason: ${data.stop_reason}, input_tokens: ${data.usage?.input_tokens}, output_tokens: ${data.usage?.output_tokens}`);

    return rawText || null;
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`[AI Service] Document extraction error after ${duration}ms:`, error);
    return null;
  }
}

/**
 * Phase A: Extract historical financials from uploaded document content blocks.
 * Sends PDFs and parsed Excel/CSV text to Claude for structured extraction.
 */
export async function extractFinancialsFromDocuments(
  contentBlocks: ClaudeContentBlock[],
  currency: string
): Promise<ValuationExtractionResult | null> {
  if (contentBlocks.length === 0) {
    console.error("[AI Service] No content blocks to extract from");
    return null;
  }

  const systemPrompt = buildSystemPrompt(
    VALUATION_EXTRACTION_PROMPT,
    ValuationExtractionSchema
  );

  // Prepend a brief instruction text block to guide the extraction
  const instructionBlock: ClaudeContentBlock = {
    type: "text",
    text: `Currency: ${currency}\n\nPlease extract historical financial data from the following documents:`,
  };

  const allBlocks: ClaudeContentBlock[] = [instructionBlock, ...contentBlocks];

  const response = await callAnthropicAPIWithBlocks(systemPrompt, allBlocks, 4000);
  if (!response) return null;

  return parseAIResponse<ValuationExtractionResult>(response);
}

/**
 * Phase B: Generate 5-year projection assumptions from extracted historical data
 * and company intake context.
 */
export async function generateValuationAssumptionsWithAI(
  companyName: string,
  intakeCtx: Record<string, string>,
  historicalData: ValuationExtractionResult,
  currency: string,
  businessModel: string
): Promise<ValuationAssumptionsResult | null> {
  // Format historical data as readable text for the AI
  const histLines: string[] = [];
  histLines.push(`Company: ${companyName}`);
  histLines.push(`Business Model: ${businessModel}`);
  histLines.push(`Reporting Currency: ${currency}`);
  histLines.push("");
  histLines.push("HISTORICAL FINANCIALS (most recent first):");

  for (const yr of historicalData.years) {
    histLines.push(`\n--- ${yr.label} ---`);
    const fmt = (v: number | null) =>
      v !== null ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "N/A";
    const pct = (v: number | null) => (v !== null ? `${v.toFixed(1)}%` : "N/A");
    const gross = yr.revenue !== null && yr.cogs !== null ? yr.revenue - yr.cogs : null;
    const grossPct =
      gross !== null && yr.revenue !== null && yr.revenue > 0
        ? ((gross / yr.revenue) * 100).toFixed(1)
        : null;

    histLines.push(`  Revenue: ${fmt(yr.revenue)}`);
    histLines.push(`  COGS: ${fmt(yr.cogs)}`);
    histLines.push(
      `  Gross Profit: ${fmt(gross)}${grossPct ? ` (${grossPct}% margin)` : ""}`
    );
    histLines.push(`  R&D: ${fmt(yr.rd)}`);
    histLines.push(`  Sales & Marketing: ${fmt(yr.sm)}`);
    histLines.push(`  G&A: ${fmt(yr.ga)}`);
    histLines.push(`  D&A: ${fmt(yr.da)}`);
    histLines.push(`  Interest Expense: ${fmt(yr.interestExpense)}`);
    histLines.push(`  Tax Rate: ${pct(yr.taxRate)}`);
    histLines.push(`  CapEx: ${fmt(yr.capex)}`);
    histLines.push(`  Cash: ${fmt(yr.cash)}`);
    histLines.push(`  Accounts Receivable: ${fmt(yr.accountsReceivable)}`);
    histLines.push(`  Accounts Payable: ${fmt(yr.accountsPayable)}`);
    histLines.push(`  Long-term Debt: ${fmt(yr.longTermDebt)}`);
  }

  // Calculate and show CAGR if multiple years available
  if (historicalData.years.length >= 2) {
    const first = historicalData.years[historicalData.years.length - 1];
    const last = historicalData.years[0];
    if (first.revenue && last.revenue && first.revenue > 0) {
      const n = historicalData.years.length - 1;
      const cagr = ((Math.pow(last.revenue / first.revenue, 1 / n) - 1) * 100).toFixed(1);
      histLines.push(`\nCalculated Revenue CAGR (${first.label} → ${last.label}): ${cagr}%`);
    }
  }

  histLines.push("\nEXTRACTION NOTES:");
  histLines.push(historicalData.extractionSummary);

  // Include key intake context
  histLines.push("\nCOMPANY CONTEXT (from founder intake):");
  for (const [key, value] of Object.entries(intakeCtx)) {
    if (value?.trim()) {
      histLines.push(`  ${key}: ${value.substring(0, 300)}`);
    }
  }

  const userPrompt = histLines.join("\n");
  const systemPrompt = buildSystemPrompt(
    VALUATION_ASSUMPTIONS_PROMPT,
    ValuationAssumptionsSchema
  );

  const response = await callAnthropicAPI(systemPrompt, userPrompt, 3000);
  if (!response) return null;

  return parseAIResponse<ValuationAssumptionsResult>(response);
}

export async function generateDecisionMemoWithAI(
  companyName: string,
  selectedCategories: Array<{
    name: string;
    fitScore: number;
    description: string;
    strengths: string[];
    gaps: string[];
    dealStructure?: {
      cashEquitySplit?: string;
      earnoutNorms?: string;
      employmentTerms?: string;
    };
    tensions?: Array<{
      statement: string;
      whyItMatters: string;
      options: string[];
      rank: number;
      severity?: string;
    }>;
    leverage?: {
      have: string[];
      against: string[];
      canBuild: string[];
    };
  }>,
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  }
): Promise<DecisionMemoResponseAI | null> {
  const userPrompt = buildDecisionMemoPrompt(companyName, selectedCategories, founderContext);
  const systemPrompt = buildSystemPrompt(STAGE_4B_MARKET_PROMPT, ExitDecisionMemoResponseSchema);
  const response = await callAnthropicAPI(systemPrompt, userPrompt, 6000);

  if (!response) return null;

  return parseAIResponse<DecisionMemoResponseAI>(response);
}

