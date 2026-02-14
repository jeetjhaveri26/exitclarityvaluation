/**
 * ADMIN API — Database state view, regeneration, prompt testing
 *
 * GET  /api/admin          → List all companies + counts
 * POST /api/admin          → Actions: delete, regenerate, test-prompt
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
  generatePrepRoadmapWithAI,
  generateDealStructureCoachingWithAI,
  generateCoreValueDriversWithAI,
  generateMarketContextWithAI,
} from "@/lib/ai-service";
import { TEST_COMPANIES, getTestCompanyKeys } from "@/lib/test-fixtures";

// =============================================================================
// GET: Database state view
// =============================================================================

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const companies = await prisma.company.findMany({
      include: {
        user: { select: { email: true } },
        intakeResponses: { select: { questionId: true } },
        buyerCategories: {
          select: {
            id: true,
            name: true,
            fitScore: true,
            metadata: true,
            deepDive: { select: { id: true } },
          },
          orderBy: { fitScore: "desc" },
        },
        memo: { select: { id: true, generatedAt: true } },
        founderContext: { select: { id: true } },
        acquisitionRationale: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const summary = companies.map((c) => ({
      id: c.id,
      name: c.name,
      userEmail: c.user.email,
      currentStep: c.currentStep,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      counts: {
        intakeResponses: c.intakeResponses.length,
        buyerCategories: c.buyerCategories.length,
        deepDives: c.buyerCategories.filter((cat) => cat.deepDive).length,
        hasMemo: !!c.memo,
        hasFounderContext: !!c.founderContext,
        hasRationale: !!c.acquisitionRationale,
      },
      categories: c.buyerCategories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        fitScore: cat.fitScore,
        hasDeepDive: !!cat.deepDive,
        realisticVsAspirational: (cat.metadata as any)?.realisticVsAspirational || "n/a",
      })),
    }));

    // Global counts
    const globalCounts = {
      users: await prisma.user.count(),
      companies: await prisma.company.count(),
      intakeResponses: await prisma.intakeResponse.count(),
      buyerCategories: await prisma.buyerCategory.count(),
      deepDives: await prisma.categoryDeepDive.count(),
      memos: await prisma.memo.count(),
    };

    return NextResponse.json({ companies: summary, globalCounts });
  } catch (error) {
    console.error("[Admin API] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch admin data", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST: Actions (delete, regenerate, test-prompt)
// =============================================================================

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { action } = body;

    switch (action) {
      // ----- DELETE COMPANY -----
      case "delete-company": {
        const { companyId } = body;
        if (!companyId) {
          return NextResponse.json({ error: "companyId required" }, { status: 400 });
        }

        // Delete in FK order
        await prisma.categoryDeepDive.deleteMany({ where: { category: { companyId } } });
        await prisma.buyerCategory.deleteMany({ where: { companyId } });
        await prisma.memo.deleteMany({ where: { companyId } });
        await prisma.acquisitionRationale.deleteMany({ where: { companyId } });
        await prisma.founderContext.deleteMany({ where: { companyId } });
        await prisma.intakeResponse.deleteMany({ where: { companyId } });
        await prisma.company.delete({ where: { id: companyId } });

        return NextResponse.json({ success: true, message: `Deleted company ${companyId} and all related data` });
      }

      // ----- REGENERATE BUYER CATEGORIES -----
      case "regenerate": {
        const { companyId } = body;
        if (!companyId) {
          return NextResponse.json({ error: "companyId required" }, { status: 400 });
        }

        const company = await prisma.company.findUnique({
          where: { id: companyId },
          include: { intakeResponses: true },
        });

        if (!company) {
          return NextResponse.json({ error: "Company not found" }, { status: 404 });
        }

        // Build context from intake
        const ctx: Record<string, string> = {};
        company.intakeResponses.forEach((r) => {
          ctx[r.questionId] = r.responseText;
        });

        // Delete old categories + deep dives
        await prisma.categoryDeepDive.deleteMany({ where: { category: { companyId } } });
        await prisma.buyerCategory.deleteMany({ where: { companyId } });

        // Regenerate
        const startTime = Date.now();
        const aiCategories = await generateBuyerCategoriesWithAI(company.name, ctx);
        const duration = ((Date.now() - startTime) / 1000).toFixed(1);

        if (!aiCategories || aiCategories.length === 0) {
          return NextResponse.json({
            success: false,
            error: "AI generation returned null/empty",
            duration: `${duration}s`,
          });
        }

        // Transform and insert
        const dbCategories = transformAICategoriesToDB(aiCategories);
        await prisma.buyerCategory.createMany({
          data: dbCategories.map((cat) => ({
            companyId,
            ...cat,
          })),
        });

        // Update step
        await prisma.company.update({
          where: { id: companyId },
          data: { currentStep: "universe" },
        });

        return NextResponse.json({
          success: true,
          duration: `${duration}s`,
          categoryCount: aiCategories.length,
          categories: aiCategories.map((c) => ({
            name: c.name,
            fitScore: c.fitScore,
            realisticVsAspirational: c.realisticVsAspirational,
          })),
        });
      }

      // ----- TEST PROMPT -----
      case "test-prompt": {
        const { stage, companyName, context } = body;
        if (!stage || !companyName || !context) {
          return NextResponse.json(
            { error: "stage, companyName, and context are required" },
            { status: 400 }
          );
        }

        const ctx = typeof context === "string" ? JSON.parse(context) : context;
        const startTime = Date.now();
        let result: unknown = null;

        switch (stage) {
          case "stage-2": {
            result = await generateBuyerCategoriesWithAI(companyName, ctx);
            break;
          }
          case "stage-3a": {
            const { categoryName, gaps } = body;
            result = await generatePrepRoadmapWithAI(
              companyName,
              categoryName || "Test Category",
              ctx,
              gaps || ["Gap 1", "Gap 2"]
            );
            break;
          }
          case "stage-3b": {
            const { categoryName: catName } = body;
            result = await generateDealStructureCoachingWithAI(
              companyName,
              catName || "Test Category",
              ctx,
              { energyLevel: null, timeHorizon: null, dealBreakers: null, dealPreferences: null }
            );
            break;
          }
          case "stage-4a": {
            result = await generateCoreValueDriversWithAI(companyName, ctx);
            break;
          }
          case "stage-4b": {
            result = await generateMarketContextWithAI(companyName, ctx);
            break;
          }
          default:
            return NextResponse.json({ error: `Unknown stage: ${stage}` }, { status: 400 });
        }

        const duration = ((Date.now() - startTime) / 1000).toFixed(1);

        return NextResponse.json({
          success: true,
          stage,
          duration: `${duration}s`,
          result,
        });
      }

      // ----- SEED TEST COMPANY -----
      case "seed-company": {
        const { companyKey } = body;

        // If no key provided, return available test companies
        if (!companyKey) {
          const available = getTestCompanyKeys().map((key) => {
            const tc = TEST_COMPANIES[key];
            const revenue = tc.intake["arr-revenue"];
            const num = parseFloat(revenue?.replace(/,/g, "") || "0");
            const formatted =
              num >= 1_000_000
                ? `$${(num / 1_000_000).toFixed(1)}M`
                : `$${(num / 1_000).toFixed(0)}K`;
            return { key, name: tc.name, revenue: formatted };
          });
          return NextResponse.json({ available });
        }

        const testCompany = TEST_COMPANIES[companyKey];
        if (!testCompany) {
          return NextResponse.json(
            { error: `Unknown company key: "${companyKey}". Available: ${getTestCompanyKeys().join(", ")}` },
            { status: 400 }
          );
        }

        const userId = session.user.id;

        // Check if this user already has a company with this name
        let company = await prisma.company.findFirst({
          where: { userId, name: testCompany.name },
        });

        if (company) {
          // Clear all old data
          await prisma.categoryDeepDive.deleteMany({ where: { category: { companyId: company.id } } });
          await prisma.buyerCategory.deleteMany({ where: { companyId: company.id } });
          await prisma.memo.deleteMany({ where: { companyId: company.id } });
          await prisma.acquisitionRationale.deleteMany({ where: { companyId: company.id } });
          await prisma.founderContext.deleteMany({ where: { companyId: company.id } });
          await prisma.intakeResponse.deleteMany({ where: { companyId: company.id } });

          await prisma.company.update({
            where: { id: company.id },
            data: { name: testCompany.name, currentStep: "intake" },
          });
        } else {
          company = await prisma.company.create({
            data: {
              userId,
              name: testCompany.name,
              currentStep: "intake",
            },
          });
        }

        // Insert intake responses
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

        return NextResponse.json({
          success: true,
          message: `Seeded "${testCompany.name}" with ${Object.keys(testCompany.intake).length} intake responses`,
          companyId: company.id,
          companyName: testCompany.name,
          intakeCount: Object.keys(testCompany.intake).length,
        });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (error) {
    console.error("[Admin API] POST error:", error);
    return NextResponse.json(
      { error: "Admin action failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
