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

    // Collect deal structure data across all categories
    const categories = company.buyerCategories
      .filter((cat) => cat.deepDive)
      .map((cat) => {
        const ds = cat.deepDive?.dealStructure as Record<string, unknown> || {};

        // Extract structures array or build from flat fields
        const structures = (ds.structures as Array<{
          buyerType: string;
          upfrontCashRange: string;
          earnoutLikelihood: string;
          retentionExpectation: string;
          rationale: string;
        }>) || [{
          buyerType: cat.name,
          upfrontCashRange: (ds.cashEquitySplit as string) || "",
          earnoutLikelihood: "",
          retentionExpectation: "",
          rationale: "",
        }];

        // Extract tensions
        const tensions = (ds.tensions as Array<{
          statement: string;
          whyItMatters: string;
          options: string[];
          rank: number;
          severity?: string;
        }>) || ((ds.tensionsWithPreferences as Array<{
          founderPreference: string;
          realityCheck: string;
          alternativeApproach: string;
          severity: string;
        }>) || []).map((t, i) => ({
          statement: t.founderPreference,
          whyItMatters: t.realityCheck,
          options: [t.alternativeApproach],
          rank: i + 1,
          severity: t.severity,
        }));

        // Extract leverage
        const leverage = (ds.leverage as {
          have: string[];
          against: string[];
          canBuild: string[];
        }) || (() => {
          const nl = ds.negotiationLeverage as { strengths?: string[]; weaknesses?: string[]; tacticalAdvice?: string } | undefined;
          return {
            have: nl?.strengths || [],
            against: nl?.weaknesses || [],
            canBuild: [],
          };
        })();

        // Extract tacticalAdvice for earnout explanation
        const nl = ds.negotiationLeverage as { tacticalAdvice?: string } | undefined;
        const lev = ds.leverage as { tacticalAdvice?: string } | undefined;
        const tacticalAdvice = lev?.tacticalAdvice || nl?.tacticalAdvice || null;

        return {
          id: cat.id,
          name: cat.name,
          fitScore: cat.fitScore,
          structures,
          tensions,
          leverage,
          mentorAdvice: (ds.mentorAdvice as string) || null,
          tacticalAdvice,
          dealStructure: {
            cashEquitySplit: (ds.cashEquitySplit as string) || "",
            earnoutNorms: (ds.earnoutNorms as string) || "",
            employmentTerms: (ds.employmentTerms as string) || "",
          },
        };
      });

    // Merge all tensions across categories, deduplicated by statement
    const allTensions = categories.flatMap((c) =>
      c.tensions.map((t) => ({ ...t, categoryName: c.name }))
    );

    // Merge leverage across categories
    const allHave = [...new Set(categories.flatMap((c) => c.leverage.have))];
    const allAgainst = [...new Set(categories.flatMap((c) => c.leverage.against))];
    const allCanBuild = [...new Set(categories.flatMap((c) => c.leverage.canBuild))];

    return NextResponse.json({
      data: {
        companyName: company.name,
        categories,
        // Aggregated view
        allTensions: allTensions.sort((a, b) => a.rank - b.rank),
        aggregatedLeverage: {
          have: allHave,
          against: allAgainst,
          canBuild: allCanBuild,
        },
        hasData: categories.length > 0,
      },
    });
  } catch (error) {
    console.error("[Deal Structure] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch deal structure" },
      { status: 500 }
    );
  }
}
