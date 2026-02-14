/**
 * ADMIN TESTING API — Preview prompts, generate outputs, retrieve stored data
 *
 * GET  /api/admin/testing?companyId=x&stage=y  → Retrieve stored output
 * POST /api/admin/testing                       → preview-prompt | generate | clear-output
 */

// Allow long-running AI calls (Opus can take 60-150s)
export const maxDuration = 120;

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildSystemPrompt,
  STAGE_2_BUYER_CATEGORIES_PROMPT,
  STAGE_3A_PREP_PROMPT,
  STAGE_3B_DEAL_PROMPT,
  STAGE_4A_VALUE_PROMPT,
  STAGE_4B_MARKET_PROMPT,
} from "@/lib/prompts";
import {
  buildBuyerCategoriesPrompt,
  buildPrepRoadmapPrompt,
  buildDealStructureCoachingPrompt,
  buildCoreValueDriversPrompt,
  buildMarketContextPrompt,
} from "@/lib/ai-prompts";
import {
  BuyerUniverseResponseSchema,
  PrepRoadmapResponseSchema,
  DealStructureCoachingResponseSchema,
  CategoryDeepDiveResponseSchema,
  ExitDecisionMemoResponseSchema,
} from "@/lib/schemas";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
  generatePrepRoadmapWithAI,
  transformAIPrepRoadmapToDB,
  generateDealStructureCoachingWithAI,
  generateCoreValueDriversWithAI,
  generateMarketContextWithAI,
  setModelOverride,
  clearModelOverride,
} from "@/lib/ai-service";

// =============================================================================
// Helpers
// =============================================================================

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function jsonToString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "string") return val;
  return JSON.stringify(val);
}

async function loadCompanyContext(companyId: string) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      intakeResponses: true,
      founderContext: true,
      buyerCategories: {
        select: {
          id: true,
          name: true,
          fitScore: true,
          gaps: true,
          strengths: true,
        },
        orderBy: { fitScore: "desc" },
      },
    },
  });

  if (!company) return null;

  const ctx: Record<string, string> = {};
  company.intakeResponses.forEach((r) => {
    ctx[r.questionId] = r.responseText;
  });

  return {
    company,
    ctx,
    founderContext: company.founderContext,
    buyerCategories: company.buyerCategories,
  };
}

// =============================================================================
// Stage Input Metadata — describes upstream dependencies for each stage
// =============================================================================

interface StageInput {
  label: string;
  source: string;        // "intake" | "stage-2" | "stage-3a" | "founder-context"
  status: "found" | "missing";
  summary: string;
  items?: string[];
}

function buildStageInputs(
  stage: string,
  ctx: Record<string, string>,
  opts: {
    categoryName?: string;
    gaps?: string[];
    founderCtx?: {
      energyLevel?: string | null;
      timeHorizon?: string | null;
      dealBreakers?: string | null;
      dealPreferences?: string | null;
    };
    prepRoadmapItems?: Array<{
      improve: string;
      action: string;
      priority: string;
      type: string;
      buyerCategory: string;
    }>;
    totalCategories?: number;
  }
): StageInput[] {
  const inputs: StageInput[] = [];

  // Every stage uses intake data
  const intakeCount = Object.keys(ctx).length;
  inputs.push({
    label: "Intake Data",
    source: "intake",
    status: intakeCount > 0 ? "found" : "missing",
    summary: intakeCount > 0 ? `${intakeCount} responses` : "No intake data",
  });

  // Stage 3A/3B need a buyer category from Stage 2
  if (stage === "stage-3a" || stage === "stage-3b") {
    const hasCategory = !!opts.categoryName;
    inputs.push({
      label: "Buyer Category",
      source: "stage-2",
      status: hasCategory ? "found" : "missing",
      summary: hasCategory
        ? opts.categoryName!
        : "No buyer categories — run Stage 2 first",
    });

    if (stage === "stage-3a") {
      const gapCount = opts.gaps?.length || 0;
      inputs.push({
        label: "Identified Gaps",
        source: "stage-2",
        status: gapCount > 0 ? "found" : "missing",
        summary: gapCount > 0 ? `${gapCount} gaps` : "No gaps found for this category",
        items: opts.gaps?.slice(0, 5),
      });
    }

    if (stage === "stage-3b") {
      const fc = opts.founderCtx;
      const hasFounder = !!(fc?.energyLevel || fc?.timeHorizon || fc?.dealBreakers || fc?.dealPreferences);
      inputs.push({
        label: "Founder Context",
        source: "founder-context",
        status: hasFounder ? "found" : "missing",
        summary: hasFounder
          ? [
              fc?.energyLevel && `Energy: ${fc.energyLevel}`,
              fc?.timeHorizon && `Timeline: ${fc.timeHorizon}`,
            ].filter(Boolean).join(", ") || "Partial data"
          : "Not provided — using defaults",
      });
    }
  }

  // Stage 4A uses prep roadmap from Stage 3A
  if (stage === "stage-4a") {
    const itemCount = opts.prepRoadmapItems?.length || 0;
    const catCount = itemCount > 0
      ? new Set(opts.prepRoadmapItems!.map((i) => i.buyerCategory)).size
      : 0;
    inputs.push({
      label: "Prep Roadmap",
      source: "stage-3a",
      status: itemCount > 0 ? "found" : "missing",
      summary: itemCount > 0
        ? `${itemCount} items across ${catCount} ${catCount === 1 ? "category" : "categories"}`
        : "No prep roadmap data — run Stage 3A first",
      items: itemCount > 0
        ? opts.prepRoadmapItems!.slice(0, 4).map((i) => `[${i.priority}] ${i.improve || i.action}`)
        : undefined,
    });
  }

  return inputs;
}

function assemblePrompts(
  stage: string,
  companyName: string,
  ctx: Record<string, string>,
  categoryName?: string,
  gaps?: string[],
  founderCtx?: {
    energyLevel?: string | null;
    timeHorizon?: string | null;
    dealBreakers?: string | null;
    dealPreferences?: string | null;
  },
  prepRoadmapItems?: Array<{
    improve: string;
    action: string;
    whyItMatters: string;
    priority: string;
    type: string;
    buyerCategory: string;
  }>
): { systemPrompt: string; userPrompt: string } {
  switch (stage) {
    case "stage-2":
      return {
        systemPrompt: buildSystemPrompt(STAGE_2_BUYER_CATEGORIES_PROMPT, BuyerUniverseResponseSchema),
        userPrompt: buildBuyerCategoriesPrompt(companyName, ctx),
      };
    case "stage-3a":
      return {
        systemPrompt: buildSystemPrompt(STAGE_3A_PREP_PROMPT, PrepRoadmapResponseSchema),
        userPrompt: buildPrepRoadmapPrompt(
          companyName,
          categoryName || "Default Category",
          ctx,
          gaps || ["Gap 1", "Gap 2"]
        ),
      };
    case "stage-3b":
      return {
        systemPrompt: buildSystemPrompt(STAGE_3B_DEAL_PROMPT, DealStructureCoachingResponseSchema),
        userPrompt: buildDealStructureCoachingPrompt(
          companyName,
          categoryName || "Default Category",
          ctx,
          founderCtx || {
            energyLevel: null,
            timeHorizon: null,
            dealBreakers: null,
            dealPreferences: null,
          }
        ),
      };
    case "stage-4a":
      return {
        systemPrompt: buildSystemPrompt(STAGE_4A_VALUE_PROMPT, CategoryDeepDiveResponseSchema),
        userPrompt: buildCoreValueDriversPrompt(companyName, ctx, prepRoadmapItems),
      };
    case "stage-4b":
      return {
        systemPrompt: buildSystemPrompt(STAGE_4B_MARKET_PROMPT, ExitDecisionMemoResponseSchema),
        userPrompt: buildMarketContextPrompt(companyName, ctx),
      };
    default:
      throw new Error(`Unknown stage: ${stage}`);
  }
}

// =============================================================================
// GET: Retrieve stored output for company + stage
// =============================================================================

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");
  const stage = searchParams.get("stage");

  if (!companyId || !stage) {
    return NextResponse.json(
      { error: "companyId and stage are required" },
      { status: 400 }
    );
  }

  try {
    let storedOutput: unknown = null;

    switch (stage) {
      case "stage-2": {
        const categories = await prisma.buyerCategory.findMany({
          where: { companyId },
          orderBy: { fitScore: "desc" },
        });
        storedOutput = categories.length > 0 ? categories : null;
        break;
      }
      case "stage-3a":
      case "stage-3b": {
        const categoryId = searchParams.get("categoryId");
        if (categoryId) {
          const deepDive = await prisma.categoryDeepDive.findUnique({
            where: { categoryId },
          });
          if (stage === "stage-3a") {
            storedOutput = deepDive?.prepRoadmap || null;
          } else {
            storedOutput = deepDive?.dealStructure || null;
          }
        } else {
          // Return first category's deep dive
          const firstCat = await prisma.buyerCategory.findFirst({
            where: { companyId },
            orderBy: { fitScore: "desc" },
            include: { deepDive: true },
          });
          if (firstCat?.deepDive) {
            storedOutput =
              stage === "stage-3a"
                ? firstCat.deepDive.prepRoadmap
                : firstCat.deepDive.dealStructure;
          }
        }
        break;
      }
      case "stage-4a": {
        const categoryId4a = searchParams.get("categoryId");
        if (categoryId4a) {
          const deepDive = await prisma.categoryDeepDive.findUnique({
            where: { categoryId: categoryId4a },
          });
          storedOutput = deepDive || null;
        } else {
          const firstCat = await prisma.buyerCategory.findFirst({
            where: { companyId },
            orderBy: { fitScore: "desc" },
            include: { deepDive: true },
          });
          storedOutput = firstCat?.deepDive || null;
        }
        break;
      }
      case "stage-4b": {
        const memo = await prisma.memo.findFirst({
          where: { companyId },
        });
        storedOutput = memo || null;
        break;
      }
      default:
        return NextResponse.json(
          { error: `Unknown stage: ${stage}` },
          { status: 400 }
        );
    }

    // Also load company context for the category list
    const companyData = await loadCompanyContext(companyId);

    return NextResponse.json({
      storedOutput,
      hasOutput: storedOutput !== null,
      companyName: companyData?.company.name || null,
      buyerCategories: companyData?.buyerCategories || [],
    });
  } catch (error) {
    console.error("[Admin Testing API] GET error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch stored output",
        details: error instanceof Error ? error.message : "Unknown",
      },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST: preview-prompt | generate | clear-output
// =============================================================================

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { action, companyId, stage, categoryId, model } = body;

    if (!action) {
      return NextResponse.json({ error: "action required" }, { status: 400 });
    }

    switch (action) {
      // ----- PREVIEW PROMPT (no AI call) -----
      case "preview-prompt": {
        if (!companyId || !stage) {
          return NextResponse.json(
            { error: "companyId and stage required" },
            { status: 400 }
          );
        }

        const companyData = await loadCompanyContext(companyId);
        if (!companyData) {
          return NextResponse.json(
            { error: "Company not found" },
            { status: 404 }
          );
        }

        // Get category info for stages 3a/3b
        let categoryName: string | undefined;
        let gaps: string[] | undefined;
        let founderCtx:
          | {
              energyLevel?: string | null;
              timeHorizon?: string | null;
              dealBreakers?: string | null;
              dealPreferences?: string | null;
            }
          | undefined;

        if (stage === "stage-3a" || stage === "stage-3b") {
          const targetCategoryId =
            categoryId || companyData.buyerCategories[0]?.id;
          if (targetCategoryId) {
            const cat = companyData.buyerCategories.find(
              (c) => c.id === targetCategoryId
            );
            if (cat) {
              categoryName = cat.name;
              gaps = cat.gaps as string[];
            }
          }
          if (companyData.founderContext) {
            founderCtx = {
              energyLevel: companyData.founderContext.energyLevel,
              timeHorizon: companyData.founderContext.timeHorizon,
              dealBreakers: companyData.founderContext.dealBreakers,
              dealPreferences: jsonToString(companyData.founderContext.dealPreferences),
            };
          }
        }

        // For stage-4a, fetch existing Stage 3A prep roadmap data
        let prepRoadmapItems: Array<{
          improve: string;
          action: string;
          whyItMatters: string;
          priority: string;
          type: string;
          buyerCategory: string;
        }> | undefined;

        if (stage === "stage-4a") {
          const deepDives = await prisma.categoryDeepDive.findMany({
            where: { category: { companyId } },
            include: { category: { select: { name: true } } },
          });
          const items: typeof prepRoadmapItems = [];
          for (const dd of deepDives) {
            const roadmap = dd.prepRoadmap as Array<{
              improve?: string;
              action?: string;
              whyItMatters?: string;
              rationale?: string;
              priority?: string;
              type?: string;
              buyerCategory?: string;
            }> | null;
            if (roadmap) {
              for (const item of roadmap) {
                items.push({
                  improve: item.improve || item.action || "",
                  action: item.action || item.improve || "",
                  whyItMatters: item.whyItMatters || item.rationale || "",
                  priority: item.priority || "medium",
                  type: item.type || "Gap",
                  buyerCategory: item.buyerCategory || dd.category.name,
                });
              }
            }
          }
          if (items.length > 0) prepRoadmapItems = items;
        }

        const { systemPrompt, userPrompt } = assemblePrompts(
          stage,
          companyData.company.name,
          companyData.ctx,
          categoryName,
          gaps,
          founderCtx,
          prepRoadmapItems
        );

        const stageInputs = buildStageInputs(stage, companyData.ctx, {
          categoryName,
          gaps,
          founderCtx,
          prepRoadmapItems,
          totalCategories: companyData.buyerCategories.length,
        });

        return NextResponse.json({
          systemPrompt,
          userPrompt,
          systemPromptTokenEstimate: estimateTokens(systemPrompt),
          userPromptTokenEstimate: estimateTokens(userPrompt),
          totalTokenEstimate:
            estimateTokens(systemPrompt) + estimateTokens(userPrompt),
          companyName: companyData.company.name,
          categoryName: categoryName || null,
          stageInputs,
        });
      }

      // ----- GENERATE (calls AI) -----
      case "generate": {
        if (!companyId || !stage) {
          return NextResponse.json(
            { error: "companyId and stage required" },
            { status: 400 }
          );
        }

        const companyData = await loadCompanyContext(companyId);
        if (!companyData) {
          return NextResponse.json(
            { error: "Company not found" },
            { status: 404 }
          );
        }

        // Get category info for stages 3a/3b
        let catName: string | undefined;
        let catGaps: string[] | undefined;
        let fCtx:
          | {
              energyLevel?: string | null;
              timeHorizon?: string | null;
              dealBreakers?: string | null;
              dealPreferences?: string | null;
            }
          | undefined;

        if (stage === "stage-3a" || stage === "stage-3b") {
          const targetCategoryId =
            categoryId || companyData.buyerCategories[0]?.id;
          if (targetCategoryId) {
            const cat = companyData.buyerCategories.find(
              (c) => c.id === targetCategoryId
            );
            if (cat) {
              catName = cat.name;
              catGaps = cat.gaps as string[];
            }
          }
          if (companyData.founderContext) {
            fCtx = {
              energyLevel: companyData.founderContext.energyLevel,
              timeHorizon: companyData.founderContext.timeHorizon,
              dealBreakers: companyData.founderContext.dealBreakers,
              dealPreferences: jsonToString(companyData.founderContext.dealPreferences),
            };
          }
        }

        // For stage-4a, fetch existing Stage 3A prep roadmap data
        let genPrepItems: Array<{
          improve: string;
          action: string;
          whyItMatters: string;
          priority: string;
          type: string;
          buyerCategory: string;
        }> | undefined;

        if (stage === "stage-4a") {
          const deepDives = await prisma.categoryDeepDive.findMany({
            where: { category: { companyId } },
            include: { category: { select: { name: true } } },
          });
          const items: typeof genPrepItems = [];
          for (const dd of deepDives) {
            const roadmap = dd.prepRoadmap as Array<{
              improve?: string;
              action?: string;
              whyItMatters?: string;
              rationale?: string;
              priority?: string;
              type?: string;
              buyerCategory?: string;
            }> | null;
            if (roadmap) {
              for (const item of roadmap) {
                items.push({
                  improve: item.improve || item.action || "",
                  action: item.action || item.improve || "",
                  whyItMatters: item.whyItMatters || item.rationale || "",
                  priority: item.priority || "medium",
                  type: item.type || "Gap",
                  buyerCategory: item.buyerCategory || dd.category.name,
                });
              }
            }
          }
          if (items.length > 0) genPrepItems = items;
        }

        // Build the prompts for the preview
        const { systemPrompt, userPrompt } = assemblePrompts(
          stage,
          companyData.company.name,
          companyData.ctx,
          catName,
          catGaps,
          fCtx,
          genPrepItems
        );

        const stageInputs = buildStageInputs(stage, companyData.ctx, {
          categoryName: catName,
          gaps: catGaps,
          founderCtx: fCtx,
          prepRoadmapItems: genPrepItems,
          totalCategories: companyData.buyerCategories.length,
        });

        // Run the AI call — apply model override if specified
        const useModel = model || "opus";
        if (useModel === "sonnet") {
          setModelOverride("claude-sonnet-4-20250514");
        } else {
          clearModelOverride(); // Use default (Opus)
        }

        const startTime = Date.now();
        let result: unknown = null;

        console.log(`[Admin Testing] Generate ${stage} for "${companyData.company.name}" (model: ${useModel}, ctx keys: ${Object.keys(companyData.ctx).length})`);
        console.log(`[Admin Testing] ANTHROPIC_API_KEY present: ${!!process.env.ANTHROPIC_API_KEY} (length: ${process.env.ANTHROPIC_API_KEY?.length || 0})`);

        try {
        switch (stage) {
          case "stage-2":
            result = await generateBuyerCategoriesWithAI(
              companyData.company.name,
              companyData.ctx
            );
            break;
          case "stage-3a":
            result = await generatePrepRoadmapWithAI(
              companyData.company.name,
              catName || "Default Category",
              companyData.ctx,
              catGaps || ["Gap 1", "Gap 2"]
            );
            break;
          case "stage-3b":
            result = await generateDealStructureCoachingWithAI(
              companyData.company.name,
              catName || "Default Category",
              companyData.ctx,
              fCtx || {
                energyLevel: null,
                timeHorizon: null,
                dealBreakers: null,
                dealPreferences: null,
              }
            );
            break;
          case "stage-4a":
            result = await generateCoreValueDriversWithAI(
              companyData.company.name,
              companyData.ctx,
              genPrepItems
            );
            break;
          case "stage-4b":
            result = await generateMarketContextWithAI(
              companyData.company.name,
              companyData.ctx
            );
            break;
          default:
            clearModelOverride();
            return NextResponse.json(
              { error: `Unknown stage: ${stage}` },
              { status: 400 }
            );
        }
        } finally {
          clearModelOverride();
        }

        const duration = ((Date.now() - startTime) / 1000).toFixed(1);

        if (result === null) {
          const hasKey = !!process.env.ANTHROPIC_API_KEY;
          const hint = !hasKey
            ? "ANTHROPIC_API_KEY is not set in the server environment."
            : `API key is set (${process.env.ANTHROPIC_API_KEY!.length} chars). Check server terminal for Anthropic API error details.`;
          return NextResponse.json(
            {
              error: `AI generation failed for ${stage} after ${duration}s (model: ${useModel}). ${hint}`,
              stage,
              duration: `${duration}s`,
              model: useModel,
              systemPrompt,
              userPrompt,
              systemPromptTokenEstimate: estimateTokens(systemPrompt),
              userPromptTokenEstimate: estimateTokens(userPrompt),
              totalTokenEstimate:
                estimateTokens(systemPrompt) + estimateTokens(userPrompt),
              stageInputs,
            },
            { status: 502 }
          );
        }

        // =====================================================================
        // PERSIST: Save AI result to database so "View Page" shows it
        // =====================================================================
        try {
          switch (stage) {
            case "stage-2": {
              // Clear old categories + deep dives, then save new ones
              const aiCategories = result as Array<{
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
                businessLineFocus?: { emphasize: string[]; deEmphasize: string[]; rationale: string };
                archetypeId: string;
                realisticVsAspirational?: string;
              }>;
              const dbCategories = transformAICategoriesToDB(aiCategories);
              await prisma.categoryDeepDive.deleteMany({
                where: { category: { companyId } },
              });
              await prisma.buyerCategory.deleteMany({ where: { companyId } });
              await prisma.buyerCategory.createMany({
                data: dbCategories.map((cat) => ({
                  companyId,
                  name: cat.name,
                  description: cat.description,
                  fitScore: cat.fitScore,
                  fitReasoning: cat.fitReasoning,
                  strengths: cat.strengths,
                  gaps: cat.gaps,
                  exampleBuyers: cat.exampleBuyers,
                  archetypeId: cat.archetypeId,
                  qualifierIds: cat.qualifierIds,
                  metadata: cat.metadata,
                })),
              });
              console.log(`[Admin Testing] Saved ${dbCategories.length} buyer categories to DB`);
              break;
            }

            case "stage-3a": {
              // Persist prep roadmap to CategoryDeepDive for selected category
              const targetCatId3a = categoryId || companyData.buyerCategories[0]?.id;
              if (targetCatId3a && result) {
                const dbRoadmap = transformAIPrepRoadmapToDB(
                  result as Parameters<typeof transformAIPrepRoadmapToDB>[0],
                  catName
                );
                await prisma.categoryDeepDive.upsert({
                  where: { categoryId: targetCatId3a },
                  update: { prepRoadmap: dbRoadmap },
                  create: {
                    categoryId: targetCatId3a,
                    buyerThesis: "",
                    prepRoadmap: dbRoadmap,
                  },
                });
                console.log(`[Admin Testing] Saved prep roadmap (${dbRoadmap.length} items) to deep dive for category ${targetCatId3a}`);
              }
              break;
            }

            case "stage-3b": {
              // Persist deal structure coaching to CategoryDeepDive for selected category
              const targetCatId3b = categoryId || companyData.buyerCategories[0]?.id;
              if (targetCatId3b && result) {
                const aiCoaching = result as {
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
                };

                // Transform to DB format (same logic as universe/[categoryId]/route.ts)
                const cashEquitySplit = `**Likely Structure:** ${aiCoaching.likelyStructure.cashEquitySplit}\n\n${aiCoaching.likelyStructure.rationale}`;
                const earnoutLikelihood = aiCoaching.likelyStructure.earnoutLikelihood;
                const earnoutEmoji = earnoutLikelihood === "high" ? "⚠️" : earnoutLikelihood === "medium" ? "📊" : "✅";
                const earnoutNorms = `${earnoutEmoji} **Earnout Likelihood:** ${earnoutLikelihood.charAt(0).toUpperCase() + earnoutLikelihood.slice(1)}\n\n${aiCoaching.negotiationLeverage.tacticalAdvice}`;
                const employmentTerms = `**Typical Retention:** ${aiCoaching.likelyStructure.retentionExpectation}\n\n**Mentor Advice:** ${aiCoaching.mentorAdvice}`;

                const tensions = aiCoaching.tensionsWithPreferences.map((t, i) => ({
                  statement: t.founderPreference,
                  whyItMatters: t.realityCheck,
                  options: [t.alternativeApproach],
                  rank: i + 1,
                  founderPreference: t.founderPreference,
                  realityCheck: t.realityCheck,
                  alternativeApproach: t.alternativeApproach,
                  severity: t.severity,
                }));

                const leverage = {
                  have: aiCoaching.negotiationLeverage.strengths,
                  against: aiCoaching.negotiationLeverage.weaknesses,
                  canBuild: [] as string[],
                  strengths: aiCoaching.negotiationLeverage.strengths,
                  weaknesses: aiCoaching.negotiationLeverage.weaknesses,
                  tacticalAdvice: aiCoaching.negotiationLeverage.tacticalAdvice,
                };

                const dbDealStructure = {
                  cashEquitySplit,
                  earnoutNorms,
                  employmentTerms,
                  tensionsWithPreferences: aiCoaching.tensionsWithPreferences,
                  tensions,
                  negotiationLeverage: aiCoaching.negotiationLeverage,
                  leverage,
                  mentorAdvice: aiCoaching.mentorAdvice,
                  structures: [{
                    buyerType: catName || "This Buyer Type",
                    upfrontCashRange: aiCoaching.likelyStructure.cashEquitySplit,
                    earnoutLikelihood: aiCoaching.likelyStructure.earnoutLikelihood,
                    retentionExpectation: aiCoaching.likelyStructure.retentionExpectation,
                    rationale: aiCoaching.likelyStructure.rationale,
                  }],
                };

                await prisma.categoryDeepDive.upsert({
                  where: { categoryId: targetCatId3b },
                  update: { dealStructure: dbDealStructure },
                  create: {
                    categoryId: targetCatId3b,
                    buyerThesis: "",
                    dealStructure: dbDealStructure,
                  },
                });
                console.log(`[Admin Testing] Saved deal structure coaching to deep dive for category ${targetCatId3b}`);
              }
              break;
            }

            case "stage-4a": {
              // Core value drivers — no dedicated DB column in the current schema.
              // Result is returned to the UI but not persisted.
              console.log(`[Admin Testing] Stage 4A result returned but not persisted (no dedicated DB column)`);
              break;
            }

            case "stage-4b": {
              // Market context — the testing panel generates marketContext,
              // which is a sub-component of the full Decision Memo.
              // The full memo is generated via /api/memo/generate.
              // Persist as narrativeText in Memo for visibility.
              if (result) {
                const marketCtx = result as {
                  marketContext: string;
                  consolidationDrivers: string[];
                  timingSignal: string;
                };
                await prisma.memo.upsert({
                  where: { companyId },
                  update: {
                    narrativeText: JSON.stringify(marketCtx),
                    generatedAt: new Date(),
                  },
                  create: {
                    companyId,
                    narrativeText: JSON.stringify(marketCtx),
                    guidanceText: marketCtx.timingSignal,
                  },
                });
                console.log(`[Admin Testing] Saved market context to Memo for company ${companyId}`);
              }
              break;
            }
          }
        } catch (persistError) {
          console.error("[Admin Testing] PERSIST FAILED:", persistError instanceof Error ? persistError.message : persistError);
          console.error("[Admin Testing] Persist stack:", persistError instanceof Error ? persistError.stack : "no stack");
          // Don't fail the request — the result is still returned to the UI
        }

        return NextResponse.json({
          success: true,
          stage,
          model: useModel,
          duration: `${duration}s`,
          systemPrompt,
          userPrompt,
          systemPromptTokenEstimate: estimateTokens(systemPrompt),
          userPromptTokenEstimate: estimateTokens(userPrompt),
          totalTokenEstimate:
            estimateTokens(systemPrompt) + estimateTokens(userPrompt),
          stageInputs,
          result,
        });
      }

      // ----- CLEAR OUTPUT -----
      case "clear-output": {
        if (!companyId || !stage) {
          return NextResponse.json(
            { error: "companyId and stage required" },
            { status: 400 }
          );
        }

        switch (stage) {
          case "stage-2":
            await prisma.categoryDeepDive.deleteMany({
              where: { category: { companyId } },
            });
            await prisma.buyerCategory.deleteMany({ where: { companyId } });
            break;
          case "stage-3a":
          case "stage-3b":
          case "stage-4a": {
            const targetCatId =
              categoryId ||
              (
                await prisma.buyerCategory.findFirst({
                  where: { companyId },
                  orderBy: { fitScore: "desc" },
                })
              )?.id;
            if (targetCatId) {
              await prisma.categoryDeepDive.deleteMany({
                where: { categoryId: targetCatId },
              });
            }
            break;
          }
          case "stage-4b":
            await prisma.memo.deleteMany({ where: { companyId } });
            break;
          default:
            return NextResponse.json(
              { error: `Unknown stage: ${stage}` },
              { status: 400 }
            );
        }

        return NextResponse.json({
          success: true,
          message: `Cleared output for ${stage}`,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("[Admin Testing API] POST error:", error);
    return NextResponse.json(
      {
        error: "Admin testing action failed",
        details: error instanceof Error ? error.message : "Unknown",
      },
      { status: 500 }
    );
  }
}
