import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Allow up to 120s for AI generation (default is 60s)
export const maxDuration = 120;
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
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

export async function POST(req: Request) {
  const startTime = Date.now();

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    console.log(`[Intake Generate] Intake context keys: ${Object.keys(intakeContext).join(", ")}`);
    console.log(`[Intake Generate] ANTHROPIC_API_KEY set: ${!!process.env.ANTHROPIC_API_KEY} (${process.env.ANTHROPIC_API_KEY?.length || 0} chars)`);

    // ==========================================================================
    // GENERATE BUYER CATEGORIES
    // ==========================================================================

    // Generate buyer categories via AI (required — no fallback)
    console.log("[Intake Generate] Generating buyer categories with AI...");
    let aiCategories;
    try {
      aiCategories = await generateBuyerCategoriesWithAI(
        companyName,
        intakeContext
      );
      console.log(`[Intake Generate] AI call returned: ${aiCategories ? `${aiCategories.length} categories` : "null"} after ${Date.now() - startTime}ms`);
    } catch (aiError) {
      console.error(`[Intake Generate] AI call threw exception after ${Date.now() - startTime}ms:`, aiError);
      await prisma.company.update({
        where: { id: company.id },
        data: { currentStep: "intake" },
      });
      return NextResponse.json(
        { error: "AI generation threw an error. Please try again.", details: aiError instanceof Error ? aiError.message : "Unknown" },
        { status: 500 }
      );
    }

    if (!aiCategories || aiCategories.length === 0) {
      console.error(`[Intake Generate] AI returned 0 categories after ${Date.now() - startTime}ms`);
      // Reset company step so user can retry
      await prisma.company.update({
        where: { id: company.id },
        data: { currentStep: "intake" },
      });
      return NextResponse.json(
        { error: "AI generation failed to produce buyer categories. Please try again." },
        { status: 500 }
      );
    }

    console.log(`[Intake Generate] AI generated ${aiCategories.length} buyer categories in ${Date.now() - startTime}ms`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let categories: any[] = transformAICategoriesToDB(aiCategories);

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
