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

    // In dev mode without database, return mock data
    if (isDev && !useDatabase) {
      return NextResponse.json({
        data: {
          companyName: "Test Company",
          categories: [
            {
              id: "mock-strategic",
              name: "Strategic Acquirers",
              description: "Large companies in adjacent or same market looking to acquire technology, talent, or market position.",
              fitScore: 85,
              fitReasoning: "Test Company's technology makes it attractive for strategic buyers seeking faster time-to-market.",
              strengths: [
                "Technology that fills a gap",
                "Customer relationships",
                "Team expertise",
              ],
              gaps: [
                "Integration complexity",
                "Customer overlap concerns",
              ],
              exampleBuyers: [
                { name: "Industry Leader", rationale: "Expand product capabilities", maActivity: "Active acquirer" },
                { name: "Adjacent Player", rationale: "Enter market segment" },
              ],
            },
            {
              id: "mock-pe",
              name: "PE-Backed Rollup Platforms",
              description: "Private equity portfolio companies executing buy-and-build strategies.",
              fitScore: 70,
              fitReasoning: "Recurring revenue model makes it an attractive tuck-in for PE-backed platforms.",
              strengths: [
                "Market position",
                "Operational efficiency",
                "Customer base",
              ],
              gaps: [
                "May face earnout structure",
                "Culture integration",
              ],
              exampleBuyers: [
                { name: "Growth Equity Platform", rationale: "Building industry platform", maActivity: "3-5 acquisitions/year" },
              ],
            },
          ],
        },
      });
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
