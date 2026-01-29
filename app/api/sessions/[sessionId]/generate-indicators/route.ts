import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWithClaude } from "@/lib/anthropic";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock indicators for dev mode
const mockIndicators = [
  {
    id: "mock-indicator-1",
    name: "Monthly Recurring Revenue (MRR)",
    description: "Total predictable revenue from subscriptions",
    category: "Revenue",
    milestones: [
      { title: "Reach $50K MRR", description: "Scale revenue to $50K monthly" },
      { title: "Reach $100K MRR", description: "Scale revenue to $100K monthly" },
    ],
  },
  {
    id: "mock-indicator-2",
    name: "Net Revenue Retention (NRR)",
    description: "Revenue retained from existing customers",
    category: "Retention",
    milestones: [
      { title: "Achieve 110% NRR", description: "Demonstrate expansion revenue" },
    ],
  },
];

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

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({
        success: true,
        indicators: mockIndicators,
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
        theses: {
          where: {
            isSelected: true,
          },
          include: {
            archetypeSelection: true,
          },
        },
        businessProfile: true,
      },
    });

    if (!intakeSession) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    console.log("Found session:", intakeSession.id);
    console.log("Selected theses count:", intakeSession.theses.length);

    if (intakeSession.theses.length === 0) {
      return NextResponse.json(
        { error: "No theses selected. Please select at least one thesis first." },
        { status: 400 }
      );
    }

    const thesesSummary = intakeSession.theses
      .map((t: any) => `${t.archetypeSelection.archetypeId} (${t.archetypeSelection.role}): ${t.thesisText}`)
      .join("\n\n");

    // Generate buyer indicators and milestones
    const indicatorPrompt = `Based on these acquisition theses, identify 6-10 specific buyer-relevant indicators that acquirers would actually evaluate.

Theses:
${thesesSummary}

Focus on indicators that:
- Buyers actually look for (not just product roadmap items)
- Can be measured or demonstrated
- Are achievable in 6-12 months
- Signal strategic value to acquirers

Categories might include:
- Logo patterns (specific customer types)
- Retention/engagement metrics
- Integration depth
- Strategic partnership signals
- Market positioning indicators
- Revenue/growth patterns

For each indicator, provide:
- name: Short name
- description: What this indicator measures
- category: Type of indicator
- milestones: Array of 1-3 specific milestones that represent achieving this indicator

Return a JSON array. Return ONLY valid JSON, no additional text or markdown formatting.`;

    const indicatorResponse = await generateWithClaude(
      "You are an M&A advisor identifying buyer-relevant indicators. Return only valid JSON array with no markdown code blocks.",
      indicatorPrompt,
      { temperature: 0.5 }
    );

    // Clean up response - remove any markdown code blocks if present
    const cleanedResponse = indicatorResponse
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    const indicators = JSON.parse(cleanedResponse || "[]");

    // Save indicators and milestones
    for (const indicator of indicators) {
      const savedIndicator = await prisma.buyerIndicator.create({
        data: {
          sessionId,
          name: indicator.name,
          description: indicator.description,
          category: indicator.category,
          isSelected: false,
        },
      });

      // Save milestones for this indicator
      if (indicator.milestones && Array.isArray(indicator.milestones)) {
        for (const milestone of indicator.milestones) {
          await prisma.milestone.create({
            data: {
              sessionId,
              indicatorId: savedIndicator.id,
              title: milestone.title || milestone,
              description: milestone.description || milestone,
              timeline: milestone.timeline || "Next 6 months",
              isSelected: false,
            },
          });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error generating indicators:", error);
    return NextResponse.json(
      { error: "Failed to generate indicators", details: error?.message },
      { status: 500 }
    );
  }
}
