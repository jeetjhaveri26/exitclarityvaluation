import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId");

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
        buyerCategories: {
          orderBy: { fitScore: "desc" },
          include: {
            deepDive: true,
          },
        },
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "No company found. Please complete intake first." },
        { status: 404 }
      );
    }

    if (company.buyerCategories.length === 0) {
      return NextResponse.json(
        { error: "No buyer categories found." },
        { status: 404 }
      );
    }

    // Collect prep items across all categories
    const categories = company.buyerCategories.map((cat) => {
      const prepItems = (cat.deepDive?.prepRoadmap as Array<{
        action?: string;
        improve?: string;
        priority?: string;
        timeline?: string;
        rationale?: string;
        whyItMatters?: string;
        whatToBuild?: string;
        mentorTip?: string;
        buyerCategory?: string;
        targetGood?: string;
        targetMinimumViable?: string;
        currentState?: string | null;
        type?: string;
      }>) || [];

      return {
        id: cat.id,
        name: cat.name,
        fitScore: cat.fitScore,
        prepItems: prepItems.map((item) => ({
          buyerCategory: item.buyerCategory || cat.name,
          improve: item.improve || item.action || "",
          action: item.action || item.improve || "",
          whyItMatters: item.whyItMatters || item.rationale || "",
          targetGood: item.targetGood || null,
          targetMinimumViable: item.targetMinimumViable || null,
          currentState: item.currentState || null,
          type: item.type || "Gap",
          priority: item.priority || "medium",
          timeline: item.timeline || "",
          whatToBuild: item.whatToBuild || null,
          mentorTip: item.mentorTip || null,
        })),
      };
    });

    // Filter to only categories that have deep dives with prep data
    const categoriesWithPrep = categories.filter((c) => c.prepItems.length > 0);

    return NextResponse.json({
      data: {
        companyName: company.name,
        categories: categoriesWithPrep,
        hasData: categoriesWithPrep.length > 0,
      },
    });
  } catch (error) {
    console.error("[Prep Roadmap] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch prep roadmap" },
      { status: 500 }
    );
  }
}
