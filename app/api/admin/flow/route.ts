/**
 * ADMIN FLOW API — Pipeline status for a company
 *
 * GET /api/admin/flow?companyId=x → Enriched pipeline stage status
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");

  if (!companyId) {
    return NextResponse.json({ error: "companyId required" }, { status: 400 });
  }

  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        intakeResponses: {
          select: { questionId: true, questionText: true },
        },
        founderContext: {
          select: {
            id: true,
            energyLevel: true,
            timeHorizon: true,
            financialNeeds: true,
            dealBreakers: true,
            dealPreferences: true,
          },
        },
        buyerCategories: {
          select: {
            id: true,
            name: true,
            fitScore: true,
            strengths: true,
            gaps: true,
            deepDive: {
              select: {
                id: true,
                buyerThesis: true,
                prepRoadmap: true,
                dealStructure: true,
              },
            },
          },
          orderBy: { fitScore: "desc" },
        },
        memo: {
          select: {
            id: true,
            narrativeText: true,
            guidanceText: true,
          },
        },
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    return NextResponse.json({
      companyName: company.name,
      intake: {
        count: company.intakeResponses.length,
        fields: company.intakeResponses.map((r) => ({
          id: r.questionId,
          label: r.questionText,
        })),
      },
      founderContext: {
        exists: !!company.founderContext,
        fields: company.founderContext
          ? {
              energyLevel: company.founderContext.energyLevel,
              timeHorizon: company.founderContext.timeHorizon,
              financialNeeds: company.founderContext.financialNeeds,
              hasDealBreakers: !!company.founderContext.dealBreakers,
              hasDealPreferences: !!company.founderContext.dealPreferences,
            }
          : null,
      },
      buyerCategories: company.buyerCategories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        fitScore: cat.fitScore,
        strengths: (cat.strengths as string[] | null) || [],
        gaps: (cat.gaps as string[] | null) || [],
        hasDeepDive: !!cat.deepDive && cat.deepDive.buyerThesis.length > 0,
        hasPrepRoadmap: !!cat.deepDive?.prepRoadmap,
        hasDealStructure: !!cat.deepDive?.dealStructure,
      })),
      memo: {
        exists: !!company.memo,
        hasNarrative: !!company.memo?.narrativeText,
        hasGuidance: !!company.memo?.guidanceText,
      },
    });
  } catch (error) {
    console.error("[Admin Flow API] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch pipeline status", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 },
    );
  }
}
