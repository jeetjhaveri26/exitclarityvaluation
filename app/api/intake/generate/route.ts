import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
  shouldUseAI,
  enrichCategoriesWithCrunchbase,
} from "@/lib/ai-service";

// =============================================================================
// PHASE 2: AI GENERATION (separate function = separate 60s timeout budget)
// =============================================================================
// This route ONLY handles:
//   - AI buyer category generation (Claude Sonnet, ~15-40s)
//   - Crunchbase enrichment (~5-15s)
//   - Save categories to DB
//
// Called AFTER /api/intake/process has completed the fast metadata work.
// Having this as a separate Vercel function gives it its own 60s budget,
// preventing the 504 timeout that occurred when everything was in one route.
// =============================================================================

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(req: Request) {
  const startTime = Date.now();

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (isDev && !useDatabase) {
      return NextResponse.json({ success: true });
    }

    // Parse companyId from request body (required for this route)
    let companyId: string | null = null;
    try {
      const body = await req.json();
      companyId = body.companyId || null;
    } catch {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    // Get the company with intake responses
    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        userId: session.user.id,
      },
      include: {
        intakeResponses: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    if (company.intakeResponses.length === 0) {
      return NextResponse.json(
        { error: "No intake responses found." },
        { status: 400 }
      );
    }

    // Build intake context from responses
    const intakeContext = company.intakeResponses.reduce((acc, response) => {
      acc[response.questionId] = response.responseText;
      return acc;
    }, {} as Record<string, string>);

    const companyName = company.name;

    console.log(`[Intake Generate] Starting AI generation for "${companyName}" (${companyId})`);

    // ==========================================================================
    // GENERATE BUYER CATEGORIES
    // ==========================================================================

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let categories: any[];

    if (shouldUseAI()) {
      console.log("[Intake Generate] Using AI generation for buyer categories...");
      const aiCategories = await generateBuyerCategoriesWithAI(
        companyName,
        intakeContext
      );

      if (aiCategories && aiCategories.length > 0) {
        console.log(`[Intake Generate] AI generated ${aiCategories.length} buyer categories in ${Date.now() - startTime}ms`);
        categories = transformAICategoriesToDB(aiCategories);
      } else {
        console.log("[Intake Generate] AI generation failed or returned 0 categories, falling back to rule-based");
        // Import rule-based fallback dynamically to keep this file clean
        const { generateFallbackCategories } = await import("./fallback-categories");
        categories = generateFallbackCategories(companyName, intakeContext);
        console.log("[Intake Generate] Rule-based generated:", categories.length, "categories");
      }
    } else {
      console.log("[Intake Generate] AI not enabled, using rule-based generation");
      const { generateFallbackCategories } = await import("./fallback-categories");
      categories = generateFallbackCategories(companyName, intakeContext);
    }

    // Sanity check
    if (categories.length === 0) {
      console.error("[Intake Generate] CRITICAL: No buyer categories generated!");
    }

    // Enrich with Crunchbase M&A verification (if API key configured)
    console.log("[Intake Generate] Enriching with Crunchbase data...");
    categories = await enrichCategoriesWithCrunchbase(categories);
    console.log(`[Intake Generate] Enrichment complete in ${Date.now() - startTime}ms`);

    // Save categories to database
    await prisma.buyerCategory.createMany({
      data: categories.map(cat => ({
        companyId: company.id,
        ...cat,
      })),
    });

    // Update company step to "universe" — generation complete
    await prisma.company.update({
      where: { id: company.id },
      data: { currentStep: "universe" },
    });

    console.log(`[Intake Generate] Complete in ${Date.now() - startTime}ms — ${categories.length} categories saved`);

    return NextResponse.json({
      success: true,
      categoriesCount: categories.length,
    });
  } catch (error) {
    console.error(`[Intake Generate] FATAL ERROR after ${Date.now() - startTime}ms:`, error);

    // Try to reset company step so user can retry
    try {
      const body = await req.clone().json().catch(() => null);
      if (body?.companyId) {
        await prisma.company.update({
          where: { id: body.companyId },
          data: { currentStep: "intake" }, // Reset so they can retry
        });
      }
    } catch {
      // Can't reset — not critical
    }

    return NextResponse.json(
      {
        error: "Failed to generate buyer categories. Please try again.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
