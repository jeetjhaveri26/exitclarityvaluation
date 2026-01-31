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
    console.error("[Memo] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch memo", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

function generateMockMemo(companyName: string) {
  // Note: This is dev-only mock data. In production, real AI-generated content is used.
  return {
    companyName,
    generatedAt: new Date().toISOString(),
    narrativeText: `## Executive Summary

${companyName} memo generation requires intake data. Complete the intake process to generate your personalized M&A narrative.

## The Acquisition Thesis

*Your company-specific acquisition thesis will be generated based on intake responses.*

## Why Acquirers Would Pay a Premium

*Core value drivers will be analyzed from your intake data, including:*
- Technology and IP assets
- Customer traction and retention
- Team expertise
- Market position

## Buyer Universe Analysis

*Buyer categories and fit scores will be generated based on your specific company profile.*

## Process Considerations

*Personalized guidance will be provided after intake completion.*`,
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
    guidanceText: `**Next Step:** Complete the intake process to generate your personalized preparation roadmap and M&A narrative.`,
  };
}
