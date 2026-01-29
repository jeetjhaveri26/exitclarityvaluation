import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWithClaude } from "@/lib/anthropic";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock memo for dev mode
const mockMemo = {
  id: "mock-memo-1",
  narrativeText: `# Acme Startup Inc. - M&A Narrative

## Executive Summary

Acme Startup Inc. is a Series A SaaS company positioned for strategic acquisition through product tuck-in or market expansion strategies. The company has demonstrated strong product-market fit with 50+ paying customers and industry-leading retention metrics.

## Strategic Value Proposition

The company offers compelling value to potential acquirers:

1. **Proven Product-Market Fit**: With 50+ paying customers and <5% monthly churn, Acme has validated its core value proposition in the SMB workflow automation space.

2. **Complementary Technology**: The platform's integration architecture makes it an ideal tuck-in acquisition for larger enterprise software players seeking to expand their SMB offerings.

3. **Experienced Team**: The founding team brings deep domain expertise and has built a scalable, maintainable technology stack.

## Acquisition Theses

### Product Tuck-in
A larger enterprise SaaS company would acquire Acme to add specialized workflow automation to their platform, enabling end-to-end solutions for SMB customers. The proven PMF and clear integration paths reduce execution risk.

### Market Expansion
Strategic acquirers seeking SMB market presence would benefit from Acme's established customer relationships, which represent years of sales effort and trust-building that would be expensive to replicate.

## Conclusion

Acme Startup Inc. represents an attractive acquisition target for strategic buyers seeking to expand their SMB market presence or enhance their product offerings with proven workflow automation capabilities.`,
  guidanceText: `## 6-Month Strategic Focus

### Priority 1: Revenue Growth
- Target $100K MRR milestone
- Focus on expanding existing accounts
- Implement annual contract incentives

### Priority 2: Retention Metrics
- Achieve 110% Net Revenue Retention
- Reduce churn through proactive customer success
- Build expansion revenue playbook

### Priority 3: Integration Readiness
- Document all APIs and integration points
- Build reference integrations with major platforms
- Create technical due diligence package`,
  buyerMapData: {
    archetypes: [
      { name: "Product Tuck-in", thesis: "Add workflow automation to enterprise platform" },
      { name: "Market Expansion", thesis: "Gain SMB customer base" },
    ],
    indicators: [
      { name: "MRR", category: "Revenue", milestoneCount: 2 },
      { name: "NRR", category: "Retention", milestoneCount: 1 },
    ],
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sessionId } = await params;

    // In dev mode without database, return mock memo
    if (isDev && !useDatabase) {
      return NextResponse.json({
        ...mockMemo,
        sessionId,
      });
    }

    const intakeSession = await prisma.intakeSession.findFirst({
      where: {
        id: sessionId,
        company: {
          userId: session.user.id,
        },
      },
      include: {
        company: true,
        businessProfile: true,
        theses: {
          where: { isSelected: true },
          include: { archetypeSelection: true },
        },
        indicators: {
          where: { isSelected: true },
          include: {
            milestones: {
              where: { isSelected: true },
            },
          },
        },
      },
    });

    if (!intakeSession) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Generate narrative
    const narrativePrompt = `Create a professional M&A narrative memo for ${intakeSession.company.name}.

Business Profile:
${JSON.stringify(intakeSession.businessProfile, null, 2)}

Acquisition Theses:
${intakeSession.theses.map((t: any) => `
${t.archetypeSelection.archetypeId} (${t.archetypeSelection.role}):
${t.thesisText}

Why Buyers Care: ${t.buyerRationale}
Proof Points: ${t.proofPoints}
`).join("\n")}

Create a compelling narrative (500-800 words) that:
1. Summarizes the business and its strategic value
2. Presents the acquisition theses from a buyer's perspective
3. Explains why the company is positioned for acquisition
4. Is suitable for sharing with board members or potential acquirers

Write in a professional, confident tone. Focus on strategic value and buyer appeal.`;

    const narrativeText = await generateWithClaude(
      "You are an M&A advisor writing a professional acquisition narrative.",
      narrativePrompt,
      { temperature: 0.7 }
    );

    // Generate guidance
    const guidancePrompt = `Based on these selected indicators and milestones, provide clear guidance for the next 6 months:

Selected Indicators:
${intakeSession.indicators.map((i: any) => `
${i.name} (${i.category})
${i.description}

Milestones:
${i.milestones.map((m: any) => `- ${m.title}: ${m.description}`).join("\n")}
`).join("\n")}

Provide:
1. Priority focus areas for the next 6 months
2. How to redirect company attention to these buyer-relevant signals
3. Specific actions to take
4. Why these indicators matter to acquirers

Write 400-600 words of actionable guidance.`;

    const guidanceText = await generateWithClaude(
      "You are an M&A advisor providing strategic guidance.",
      guidancePrompt,
      { temperature: 0.6 }
    );

    // Create buyer map data
    const buyerMapData = {
      archetypes: intakeSession.theses.map((t: any) => ({
        name: t.archetypeSelection.archetypeId,
        role: t.archetypeSelection.role,
        thesis: t.thesisText,
      })),
      indicators: intakeSession.indicators.map((i: any) => ({
        name: i.name,
        category: i.category,
        milestoneCount: i.milestones.length,
      })),
    };

    // Save or update memo
    const memo = await prisma.memo.upsert({
      where: { sessionId },
      update: {
        narrativeText,
        guidanceText,
        buyerMapData,
        updatedAt: new Date(),
      },
      create: {
        sessionId,
        narrativeText,
        guidanceText,
        buyerMapData,
      },
    });

    // Mark session as completed
    await prisma.intakeSession.update({
      where: { id: sessionId },
      data: { status: "completed" },
    });

    return NextResponse.json(memo);
  } catch (error: any) {
    console.error("Error generating memo:", error);
    return NextResponse.json(
      { error: "Failed to generate memo", details: error?.message },
      { status: 500 }
    );
  }
}
