import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");

    // If companyId provided, fetch that specific company; otherwise first company
    const company = companyId
      ? await prisma.company.findFirst({
          where: { id: companyId, userId: session.user.id },
          include: {
            buyerCategories: {
              select: {
                id: true,
                name: true,
                fitScore: true,
                deepDive: { select: { id: true } },
              },
              orderBy: { fitScore: "desc" },
            },
            memo: { select: { id: true } },
          },
        })
      : await prisma.company.findFirst({
          where: { userId: session.user.id },
          include: {
            buyerCategories: {
              select: {
                id: true,
                name: true,
                fitScore: true,
                deepDive: { select: { id: true } },
              },
              orderBy: { fitScore: "desc" },
            },
            memo: { select: { id: true } },
          },
        });

    if (!company) {
      return NextResponse.json({ error: "No company found" }, { status: 404 });
    }

    const deepDiveCount = company.buyerCategories.filter(
      (c) => c.deepDive !== null
    ).length;

    return NextResponse.json({
      companyName: company.name,
      sector: company.sector,
      stage: company.stage,
      categories: company.buyerCategories.map((c) => ({
        id: c.id,
        name: c.name,
        fitScore: c.fitScore,
        hasDeepDive: c.deepDive !== null,
      })),
      hasMemo: company.memo !== null,
      hasPrep: deepDiveCount > 0,
      hasDealStructure: deepDiveCount > 0,
    });
  } catch (error) {
    console.error("[Dashboard API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}
