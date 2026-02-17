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

    // Get the company and buyer categories for the specified company
    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        userId: session.user.id,
      },
      include: {
        buyerCategories: {
          orderBy: { fitScore: "desc" },
          include: { deepDive: { select: { id: true } } },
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
        { error: "No buyer categories found. Please confirm rationale first." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      data: {
        companyName: company.name,
        categories: company.buyerCategories.map(cat => ({
          id: cat.id,
          name: cat.name,
          description: cat.description,
          fitScore: cat.fitScore,
          fitReasoning: cat.fitReasoning,
          strengths: cat.strengths || [],
          gaps: cat.gaps || [],
          exampleBuyers: cat.exampleBuyers || [],
          hasDeepDive: !!cat.deepDive,
        })),
      },
    });
  } catch (error) {
    console.error("[Universe] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch buyer universe", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
