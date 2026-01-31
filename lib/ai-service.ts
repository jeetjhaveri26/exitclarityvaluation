// =============================================================================
// AI SERVICE FOR M&A INTELLIGENCE
// =============================================================================

import {
  MA_SYSTEM_PROMPT,
  buildBuyerCategoriesPrompt,
  buildPrepRoadmapPrompt,
  buildRationalePrompt,
  buildCoreValueDriversPrompt,
  buildMarketContextPrompt,
  buildDealStructureCoachingPrompt,
} from "./ai-prompts";

// Types
interface BuyerCategoryAI {
  name: string;
  strategicLogic: string;
  fitScore: number;
  fitScoreRationale: string;
  strengths: string[];
  gaps: string[];
  exampleBuyers: Array<{
    name: string;
    strategicSituation: string;
    recentActivity: string;
    internalChampion: string;
  }>;
  businessLineFocus: {
    emphasize: string[];
    deEmphasize: string[];
    rationale: string;
  };
  archetypeId: string;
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

  console.log("[AI Service] Starting API call...");
  const startTime = Date.now();

  try {
    // Add timeout using AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 55000); // 55 second timeout

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: userPrompt,
          },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const error = await response.text();
      console.error("[AI Service] Anthropic API error:", error);
      return null;
    }

    const data = await response.json();
    const duration = Date.now() - startTime;
    console.log(`[AI Service] API call completed in ${duration}ms`);

    return data.content?.[0]?.text || null;
  } catch (error) {
    const duration = Date.now() - startTime;
    if (error instanceof Error && error.name === 'AbortError') {
      console.error(`[AI Service] Request timed out after ${duration}ms`);
    } else {
      console.error(`[AI Service] Error after ${duration}ms:`, error);
    }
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
  const prompt = buildBuyerCategoriesPrompt(companyName, ctx);
  const response = await callAnthropicAPI(MA_SYSTEM_PROMPT, prompt);

  if (!response) return null;

  const parsed = parseAIResponse<{ categories: BuyerCategoryAI[] }>(response);
  return parsed?.categories || null;
}

// Transform AI response to database format
export function transformAICategoriesToDB(
  aiCategories: BuyerCategoryAI[]
): Array<{
  name: string;
  description: string;
  fitScore: number;
  fitReasoning: string;
  strengths: string[];
  gaps: string[];
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>;
  archetypeId: string;
  qualifierIds: string[];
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
    })),
    archetypeId: cat.archetypeId || "capability-unlock",
    qualifierIds: [],
  }));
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
  const prompt = buildPrepRoadmapPrompt(companyName, categoryName, ctx, gaps);
  const response = await callAnthropicAPI(MA_SYSTEM_PROMPT, prompt);

  if (!response) return null;

  return parseAIResponse<PrepRoadmapResponseAI>(response);
}

// Transform AI response to database format
export function transformAIPrepRoadmapToDB(
  aiRoadmap: PrepRoadmapResponseAI
): Array<{
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
  whyItMatters?: string;
  whatToBuild?: string;
  mentorTip?: string;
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
  }));
}

// =============================================================================
// RATIONALE GENERATION
// =============================================================================

export async function generateRationaleWithAI(
  companyName: string,
  ctx: Record<string, string>
): Promise<RationaleResponseAI | null> {
  const prompt = buildRationalePrompt(companyName, ctx);
  const response = await callAnthropicAPI(MA_SYSTEM_PROMPT, prompt);

  if (!response) return null;

  return parseAIResponse<RationaleResponseAI>(response);
}

// =============================================================================
// CORE VALUE DRIVERS GENERATION
// =============================================================================

export async function generateCoreValueDriversWithAI(
  companyName: string,
  ctx: Record<string, string>
): Promise<CoreValueDriversResponseAI | null> {
  const prompt = buildCoreValueDriversPrompt(companyName, ctx);
  const response = await callAnthropicAPI(MA_SYSTEM_PROMPT, prompt);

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
  const prompt = buildMarketContextPrompt(companyName, ctx);
  const response = await callAnthropicAPI(MA_SYSTEM_PROMPT, prompt);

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
  const prompt = buildDealStructureCoachingPrompt(
    companyName,
    buyerCategoryName,
    ctx,
    founderContext
  );
  const response = await callAnthropicAPI(MA_SYSTEM_PROMPT, prompt);

  if (!response) return null;

  return parseAIResponse<DealStructureCoachingResponseAI>(response);
}

// =============================================================================
// FEATURE FLAG
// =============================================================================

export function shouldUseAI(): boolean {
  // Use AI if:
  // 1. ANTHROPIC_API_KEY is set AND
  // 2. USE_MOCK_AI is not explicitly set to "true"
  // This allows AI generation by default when API key is present
  return !!process.env.ANTHROPIC_API_KEY && process.env.USE_MOCK_AI !== "true";
}
