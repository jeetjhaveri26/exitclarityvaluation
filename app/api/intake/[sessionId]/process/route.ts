import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWithClaude } from "@/lib/anthropic";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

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
      return NextResponse.json({ success: true });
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

    // Save or update business profile
    console.log("Saving business profile to database...");
    await prisma.businessProfile.upsert({
      where: { sessionId },
      update: {
        businessModel: extractedData.businessModel,
        targetCustomers: extractedData.targetCustomers,
        productOffering: extractedData.productOffering,
        traction: extractedData.traction,
        marketPosition: extractedData.marketPosition,
        competitiveEdge: extractedData.competitiveEdge,
        extractedData,
      },
      create: {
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
