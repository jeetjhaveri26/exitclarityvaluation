// =============================================================================
// AI PROMPTS — User Prompt Builders
// =============================================================================
//
// ARCHITECTURE:
//   System Prompt = MASTER_PROMPT + Stage-Specific Prompt (reasoning, output schema)
//   User Prompt   = Raw intake data only (no reasoning, no schema, no extraction)
//
// All reasoning frameworks, output schemas, and analysis instructions live in
// the system prompts (lib/prompts/index.ts). User prompts pass raw data so the
// AI sees the founder's words unfiltered.
// =============================================================================

import { MASTER_PROMPT } from "./prompts";

// Re-export for backwards compatibility
export const MA_SYSTEM_PROMPT = MASTER_PROMPT;

// Re-export system prompt builders used by admin testing route and ai-service
export {
  buildSystemPrompt,
  STAGE_2_BUYER_CATEGORIES_PROMPT,
  STAGE_3A_PREP_PROMPT,
  STAGE_3B_DEAL_PROMPT,
  STAGE_4A_VALUE_PROMPT,
  STAGE_4B_MARKET_PROMPT,
} from "./prompts";

// =============================================================================
// HELPER: Format intake data as key-value pairs
// =============================================================================

function formatIntakeData(ctx: Record<string, string>): string {
  return Object.entries(ctx)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n\n");
}

// =============================================================================
// BUYER CATEGORIES PROMPT (Stage 2)
// =============================================================================

export function buildBuyerCategoriesPrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  return `Analyze this company for M&A positioning.

COMPANY: ${companyName}

INTAKE DATA:
${formatIntakeData(ctx)}`;
}

// =============================================================================
// PREP ROADMAP PROMPT (Stage 3A)
// =============================================================================

export function buildPrepRoadmapPrompt(
  companyName: string,
  categoryName: string,
  ctx: Record<string, string>,
  gaps: string[]
): string {
  return `Generate a prep roadmap for this company targeting a specific buyer category.

COMPANY: ${companyName}

BUYER CATEGORY: ${categoryName}

IDENTIFIED GAPS:
${gaps.map((g) => `- ${g}`).join("\n")}

INTAKE DATA:
${formatIntakeData(ctx)}`;
}

// =============================================================================
// DEAL STRUCTURE COACHING PROMPT (Stage 3B)
// =============================================================================

export function buildDealStructureCoachingPrompt(
  companyName: string,
  buyerCategoryName: string,
  ctx: Record<string, string>,
  founderContext: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  }
): string {
  const founderLines: string[] = [];
  if (founderContext.energyLevel) founderLines.push(`Energy Level: ${founderContext.energyLevel}`);
  if (founderContext.timeHorizon) founderLines.push(`Timeline: ${founderContext.timeHorizon}`);
  if (founderContext.dealBreakers) founderLines.push(`Deal Breakers: ${founderContext.dealBreakers}`);
  if (founderContext.dealPreferences) founderLines.push(`Deal Preferences: ${founderContext.dealPreferences}`);
  const founderSection = founderLines.length > 0 ? `\nFOUNDER CONTEXT:\n${founderLines.join("\n")}\n` : "";

  return `Generate deal structure coaching for this company targeting a specific buyer category.

COMPANY: ${companyName}

BUYER CATEGORY: ${buyerCategoryName}
${founderSection}
INTAKE DATA:
${formatIntakeData(ctx)}`;
}

// =============================================================================
// CORE VALUE DRIVERS PROMPT (Stage 4A)
// =============================================================================

export function buildCoreValueDriversPrompt(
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
): string {
  let prompt = `Analyze this company's core value drivers for M&A positioning.

COMPANY: ${companyName}

INTAKE DATA:
${formatIntakeData(ctx)}`;

  if (prepRoadmapData && prepRoadmapData.length > 0) {
    const prepSummary = prepRoadmapData
      .map(
        (item) =>
          `- [${item.priority.toUpperCase()}] ${item.improve || item.action} (${item.type}, for ${item.buyerCategory}): ${item.whyItMatters}`
      )
      .join("\n");

    prompt += `

PREPARATION ROADMAP (from Stage 3A analysis):
The following prep items have been identified across buyer categories. Use these to inform your value driver analysis — they reveal what buyers care about and where the company needs to strengthen.
${prepSummary}`;
  }

  return prompt;
}

// =============================================================================
// MARKET CONTEXT PROMPT (Stage 4B)
// =============================================================================

export function buildMarketContextPrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  return `Analyze the market context for this company from an M&A perspective.

COMPANY: ${companyName}

INTAKE DATA:
${formatIntakeData(ctx)}`;
}

// =============================================================================
// DECISION MEMO PROMPT (Stage 4B - Memo)
// =============================================================================

export function buildDecisionMemoPrompt(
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
): string {
  const categorySummaries = selectedCategories
    .map((cat) => {
      const tensionsSummary = (cat.tensions || [])
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 3)
        .map(
          (t) =>
            `  - #${t.rank} [${t.severity || "medium"}]: ${t.statement} → ${t.whyItMatters}`
        )
        .join("\n");

      const leverageSummary = cat.leverage
        ? `  Have: ${cat.leverage.have.join("; ")}\n  Against: ${cat.leverage.against.join("; ")}`
        : "  No leverage data";

      const dealLines: string[] = [];
      if (cat.dealStructure?.cashEquitySplit) dealLines.push(`  Cash/Equity: ${cat.dealStructure.cashEquitySplit}`);
      if (cat.dealStructure?.earnoutNorms) dealLines.push(`  Earnout: ${cat.dealStructure.earnoutNorms}`);
      if (cat.dealStructure?.employmentTerms) dealLines.push(`  Employment: ${cat.dealStructure.employmentTerms}`);
      const dealSection = dealLines.length > 0 ? `Deal Structure:\n${dealLines.join("\n")}` : "";

      return `
--- CATEGORY: ${cat.name} (Fit: ${cat.fitScore}/100) ---
Description: ${cat.description}
Strengths: ${cat.strengths.join("; ")}
Gaps: ${cat.gaps.join("; ")}
${dealSection}
Top Tensions:
${tensionsSummary || "  None identified"}
Leverage:
${leverageSummary}`;
    })
    .join("\n");

  const memoFounderLines: string[] = [];
  if (founderContext.energyLevel) memoFounderLines.push(`Energy: ${founderContext.energyLevel}`);
  if (founderContext.timeHorizon) memoFounderLines.push(`Timeline: ${founderContext.timeHorizon}`);
  if (founderContext.dealPreferences) memoFounderLines.push(`Deal Preferences: ${founderContext.dealPreferences}`);
  if (founderContext.dealBreakers) memoFounderLines.push(`Deal Breakers: ${founderContext.dealBreakers}`);
  const memoFounderSection = memoFounderLines.length > 0 ? `\nFOUNDER CONTEXT:\n${memoFounderLines.join("\n")}\n` : "";

  return `Generate a Decision Memo comparing buyer categories for this company.

COMPANY: ${companyName}
${memoFounderSection}
CATEGORIES TO COMPARE:
${categorySummaries}`;
}

// =============================================================================
// COMPANY SUMMARY / RATIONALE PROMPT (legacy, still exported)
// =============================================================================

export function buildRationalePrompt(
  companyName: string,
  ctx: Record<string, string>
): string {
  return `Write a company summary for M&A positioning.

COMPANY: ${companyName}

INTAKE DATA:
${formatIntakeData(ctx)}`;
}

// =============================================================================
// BUYER THESIS PROMPT (per-category deep dive)
// =============================================================================

export function buildBuyerThesisPrompt(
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
): string {
  let prompt = `Generate a buyer thesis for why this buyer category would acquire this company.

COMPANY: ${companyName}

BUYER CATEGORY: ${categoryName}
Strategic Logic: ${categoryDescription}
Fit Score: ${fitScore}
Example Buyers: ${exampleBuyers.slice(0, 2).map((b) => b.name).join(", ")}
Strengths:
${strengths.map((s) => `- ${s}`).join("\n")}
Gaps:
${gaps.map((g) => `- ${g}`).join("\n")}

INTAKE DATA:
${formatIntakeData(ctx)}`;

  if (prepRoadmapData && prepRoadmapData.length > 0) {
    const prepSummary = prepRoadmapData
      .map(
        (item) =>
          `- [${item.priority.toUpperCase()}] ${item.improve || item.action} (${item.type || "General"}, ${item.timeline}): ${item.whyItMatters || item.rationale}`
      )
      .join("\n");

    prompt += `

PREP ROADMAP FOR THIS CATEGORY (from Stage 3A analysis):
The following preparation actions have been identified for this buyer category. Reference these when discussing what the company needs to build, fix, or demonstrate. The prep roadmap reveals specific buyer expectations and gaps.
${prepSummary}`;
  }

  return prompt;
}
