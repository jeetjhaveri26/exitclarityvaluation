import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWithClaude } from "@/lib/anthropic";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock theses for dev mode
const mockTheses = [
  {
    id: "mock-thesis-1",
    thesisText: "A larger enterprise SaaS company would acquire you to add your specialized workflow automation to their platform.",
    buyerRationale: "Your product fills a gap in their offering and has proven PMF.",
    proofPoints: "50+ paying customers, <5% monthly churn",
    isSelected: true,
  },
  {
    id: "mock-thesis-2",
    thesisText: "A competitor would acquire you to gain immediate access to your customer base.",
    buyerRationale: "Customer acquisition cost is high, your relationships represent years of effort.",
    proofPoints: "200+ active accounts, strong NPS (>40)",
    isSelected: true,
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
        theses: mockTheses,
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
        archetypeSelections: true,
        businessProfile: true,
        responses: true,
      },
    });

    if (!intakeSession) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    const combinedResponses = intakeSession.responses
      .sort((a: any, b: any) => a.questionNumber - b.questionNumber)
      .map((r: any) => `${r.questionText}:\n${r.responseText}`)
      .join("\n\n");

    // Generate theses for each archetype selection
    for (const archetypeSelection of intakeSession.archetypeSelections) {
      const thesisPrompt = `Based on this company profile and the acquisition archetype "${archetypeSelection.archetypeId}" (${archetypeSelection.role}), generate 1-3 specific acquisition theses.

Company Profile:
${combinedResponses}

Archetype: ${archetypeSelection.archetypeId}
Role: ${archetypeSelection.role}
${archetypeSelection.relevanceNote || ""}

For each thesis, provide:
- thesisText: A clear, buyer-perspective statement (e.g., "Company X would acquire you to achieve Y by leveraging Z")
- buyerRationale: Why a buyer in this category would care
- proofPoints: What "good enough" looks like (scale, metrics, proof points needed)

Return a JSON array of thesis objects. Focus on realistic, specific theses. Return ONLY valid JSON, no additional text or markdown formatting.`;

      const thesisResponse = await generateWithClaude(
        "You are an M&A strategist writing acquisition theses from a buyer's perspective. Return only valid JSON array with no markdown code blocks.",
        thesisPrompt,
        { temperature: 0.6 }
      );

      // Clean up response - remove any markdown code blocks if present
      const cleanedResponse = thesisResponse
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();

      const theses = JSON.parse(cleanedResponse || "[]");

      // Save theses
      for (const thesis of theses) {
        await prisma.acquisitionThesis.create({
          data: {
            sessionId,
            archetypeSelectionId: archetypeSelection.id,
            thesisText: thesis.thesisText,
            buyerRationale: thesis.buyerRationale,
            proofPoints: thesis.proofPoints,
            isSelected: true,
          },
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error generating theses:", error);
    return NextResponse.json(
      { error: "Failed to generate theses", details: error?.message },
      { status: 500 }
    );
  }
}
