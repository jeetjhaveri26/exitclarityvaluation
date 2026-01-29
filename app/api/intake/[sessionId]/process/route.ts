import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWithClaude } from "@/lib/anthropic";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock archetypes for dev mode
const mockArchetypes = [
  {
    id: "mock-archetype-1",
    name: "Product Tuck-in",
    description: "Buyer wants to integrate your product into their existing platform",
    relevance: "Your SaaS product complements larger enterprise solutions",
    isSelected: true,
  },
  {
    id: "mock-archetype-2",
    name: "Market Expansion",
    description: "Buyer wants access to your customer base and market presence",
    relevance: "Strong customer relationships in a growing market segment",
    isSelected: true,
  },
  {
    id: "mock-archetype-3",
    name: "Technology Acquisition",
    description: "Buyer wants your core technology or intellectual property",
    relevance: "Unique technology stack that would be expensive to build",
    isSelected: false,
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
    console.log("Processing intake for session:", sessionId);
    console.log("isDev:", isDev, "useDatabase:", useDatabase);

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({
        success: true,
        archetypes: mockArchetypes,
      });
    }

    // Get session with responses
    console.log("Fetching intake session from database...");
    const intakeSession = await prisma.intakeSession.findFirst({
      where: {
        id: sessionId,
        company: {
          userId: session.user.id,
        },
      },
      include: {
        responses: true,
        company: true,
      },
    });

    if (!intakeSession) {
      console.log("Session not found for sessionId:", sessionId, "userId:", session.user.id);
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    console.log("Found intake session:", intakeSession.id);
    console.log("Number of responses:", intakeSession.responses.length);

    // Combine all responses
    const combinedResponses = intakeSession.responses
      .sort((a: any, b: any) => a.questionNumber - b.questionNumber)
      .map((r: any) => `${r.questionText}:\n${r.responseText}`)
      .join("\n\n");

    // Extract structured business profile
    const extractionPrompt = `Based on the following information about a company, extract key structured data:

${combinedResponses}

Extract and return a JSON object with:
- businessModel: brief summary of how they make money
- targetCustomers: who they serve
- productOffering: what they offer
- traction: key metrics and momentum
- marketPosition: how they position themselves
- competitiveEdge: what differentiates them

Return ONLY valid JSON, no additional text or markdown formatting.`;

    console.log("Calling Claude for business profile extraction...");
    const extractionResponse = await generateWithClaude(
      "You are an M&A analyst extracting structured business data. Return only valid JSON with no markdown code blocks.",
      extractionPrompt,
      { temperature: 0.3 }
    );

    console.log("Claude extraction response received");
    // Clean up response - remove any markdown code blocks if present
    const cleanedExtraction = extractionResponse
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    const extractedData = JSON.parse(cleanedExtraction || "{}");
    console.log("Extracted data:", JSON.stringify(extractedData).substring(0, 200));

    // Save business profile
    console.log("Saving business profile to database...");
    await prisma.businessProfile.create({
      data: {
        sessionId,
        businessModel: extractedData.businessModel,
        targetCustomers: extractedData.targetCustomers,
        productOffering: extractedData.productOffering,
        traction: extractedData.traction,
        marketPosition: extractedData.marketPosition,
        competitiveEdge: extractedData.competitiveEdge,
        extractedData,
      },
    });

    // Generate acquisition archetypes
    const archetypePrompt = `Based on this company profile, identify 2-4 relevant acquisition archetypes:

${combinedResponses}

Common archetypes include:
- Product Tuck-in: Buyer wants your product/features
- Market Expansion: Buyer wants your customer base or geographic reach
- Technology Acquisition: Buyer wants your core technology or IP
- Talent Acquisition: Buyer wants your team/expertise
- Strategic Defense: Buyer wants to prevent competitors from acquiring you
- PE Roll-up: Private equity consolidation play

For each relevant archetype, provide:
- name: The archetype name
- description: Brief description
- relevance: Why this archetype applies to this company

Return a JSON array of archetype objects. Return ONLY valid JSON, no additional text or markdown formatting.`;

    console.log("Calling Claude for archetype generation...");
    const archetypeResponse = await generateWithClaude(
      "You are an M&A strategist identifying acquisition archetypes. Return only valid JSON array with no markdown code blocks.",
      archetypePrompt,
      { temperature: 0.5 }
    );

    console.log("Claude archetype response received");
    // Clean up response - remove any markdown code blocks if present
    const cleanedArchetypes = archetypeResponse
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    const archetypes = JSON.parse(cleanedArchetypes || "[]");
    console.log("Generated archetypes:", archetypes.length);

    // Save archetypes
    console.log("Saving archetypes to database...");
    for (const archetype of archetypes) {
      await prisma.acquirerArchetype.create({
        data: {
          sessionId,
          name: archetype.name,
          description: archetype.description,
          relevance: archetype.relevance,
          isSelected: true,
        },
      });
    }

    console.log("Intake processing complete!");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error processing intake:", error);
    console.error("Error stack:", error?.stack);
    console.error("Error message:", error?.message);

    // Check for Anthropic API errors
    if (error?.status === 401) {
      return NextResponse.json(
        {
          error: "Anthropic API authentication failed",
          details: "Please check your ANTHROPIC_API_KEY in the .env file."
        },
        { status: 503 }
      );
    }

    if (error?.status === 429) {
      return NextResponse.json(
        {
          error: "Anthropic API rate limit exceeded",
          details: "Please try again in a moment."
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to process intake",
        details: error?.message || "Unknown error"
      },
      { status: 500 }
    );
  }
}
