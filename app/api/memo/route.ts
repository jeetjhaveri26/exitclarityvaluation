import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId");

    // In dev mode without database, return mock data
    if (isDev && !useDatabase) {
      return NextResponse.json({
        needsGeneration: true,
        categories: [
          { id: "mock-1", name: "Strategic Acquirers", fitScore: 85, description: "Companies seeking technology capabilities" },
          { id: "mock-2", name: "PE-Backed Platforms", fitScore: 72, description: "Roll-up platforms in adjacent space" },
          { id: "mock-3", name: "Vertical SaaS Players", fitScore: 68, description: "Vertical software consolidators" },
        ],
      });
    }

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        userId: session.user.id,
      },
      include: {
        memo: true,
        buyerCategories: {
          orderBy: { fitScore: "desc" },
          take: 5,
        },
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "No company found. Please complete intake first." },
        { status: 404 }
      );
    }

    // Always return categories for the selection UI
    const categories = company.buyerCategories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      fitScore: cat.fitScore,
      description: cat.description,
    }));

    if (!company.memo) {
      return NextResponse.json(
        {
          needsGeneration: true,
          categories,
        },
        { status: 404 }
      );
    }

    // Try to parse narrativeText as Decision Memo JSON
    let decisionMemo = null;
    try {
      decisionMemo = JSON.parse(company.memo.narrativeText);
    } catch {
      // Legacy format — narrativeText is markdown, not JSON
      // Return in legacy format for backwards compat
      return NextResponse.json({
        memo: {
          companyName: company.name,
          generatedAt: company.memo.generatedAt.toISOString(),
          narrativeText: company.memo.narrativeText,
          buyerSummary: company.buyerCategories.map((cat) => ({
            name: cat.name,
            fitScore: cat.fitScore,
            keyStrengths: cat.strengths || [],
          })),
          guidanceText: company.memo.guidanceText || "",
          isLegacy: true,
        },
        categories,
      });
    }

    return NextResponse.json({
      memo: {
        companyName: company.name,
        generatedAt: company.memo.generatedAt.toISOString(),
        decisionMemo,
      },
      categories,
    });
  } catch (error) {
    console.error("[Memo] Error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch memo",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
