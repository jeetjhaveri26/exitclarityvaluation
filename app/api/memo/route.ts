import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // In dev mode without database, return mock data
    if (isDev && !useDatabase) {
      return NextResponse.json({
        memo: generateMockMemo("Test Company"),
      });
    }

    // Get the company and memo for this user
    const company = await prisma.company.findUnique({
      where: { userId: session.user.id },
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

    if (!company.memo) {
      return NextResponse.json(
        { needsGeneration: true, error: "Memo not yet generated" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      memo: {
        companyName: company.name,
        generatedAt: company.memo.generatedAt.toISOString(),
        narrativeText: company.memo.narrativeText,
        buyerSummary: company.buyerCategories.map(cat => ({
          name: cat.name,
          fitScore: cat.fitScore,
          keyStrengths: cat.strengths || [],
        })),
        guidanceText: company.memo.guidanceText || "",
      },
    });
  } catch (error) {
    
    return NextResponse.json(
      { error: "Failed to fetch memo" },
      { status: 500 }
    );
  }
}

function generateMockMemo(companyName: string) {
  return {
    companyName,
    generatedAt: new Date().toISOString(),
    narrativeText: `## Executive Summary

${companyName} is a technology company positioned for strategic acquisition by buyers seeking to accelerate their market capabilities through M&A rather than organic development.

## Why ${companyName} Matters to Acquirers

The company offers a compelling "build vs. buy" proposition for potential acquirers:

**Time-to-Market Advantage**
An acquirer attempting to replicate these capabilities internally would face 18-24 months of development time plus significant execution risk. Acquisition provides immediate market access.

**Proven Product-Market Fit**
Unlike speculative R&D investments, ${companyName} has demonstrated customer traction and revenue. This de-risks the acquisition from a commercial standpoint.

**Team & Expertise**
The founding team's domain expertise represents a capability that cannot be easily recruited in competitive talent markets.

## The Acquisition Thesis

Buyers considering ${companyName} are solving one or more of these strategic challenges:
1. Capability gaps that impede their roadmap
2. Competitive pressure requiring faster market response
3. Customer demand they cannot currently serve
4. Geographic or segment expansion requirements

## Positioning for Different Buyers

Each buyer category will evaluate ${companyName} through a different lens. The core value proposition remains consistent, but emphasis should shift based on the buyer's strategic priorities.

For strategic acquirers, lead with technology and team integration potential. For financial sponsors, emphasize unit economics and growth trajectory.`,
    buyerSummary: [
      {
        name: "Strategic Acquirers",
        fitScore: 85,
        keyStrengths: ["Technology", "Team", "Market Position"],
      },
      {
        name: "PE-Backed Platforms",
        fitScore: 70,
        keyStrengths: ["Recurring Revenue", "Operational Efficiency"],
      },
    ],
    guidanceText: `Based on your intake responses and buyer analysis, here are prioritized recommendations:

1. **Document technical IP clearly** - Strategic buyers will want to understand exactly what they're acquiring
2. **Formalize key customer relationships** - Transferable contracts reduce buyer risk
3. **Prepare financial materials** - Clean financials accelerate diligence
4. **Identify key employee retention strategies** - Critical team members need compelling reasons to stay post-acquisition

Consider engaging M&A advisors to help position the company and manage the process professionally.`,
  };
}
