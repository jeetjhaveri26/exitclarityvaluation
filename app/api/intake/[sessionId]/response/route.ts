import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
    const body = await req.json();
    const { questionNumber, questionText, responseText } = body;

    // In dev mode without database, return mock response
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: `mock-response-${questionNumber}`,
        sessionId,
        questionNumber,
        questionText,
        responseText,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Verify session belongs to user
    const intakeSession = await prisma.intakeSession.findFirst({
      where: {
        id: sessionId,
        company: {
          userId: session.user.id,
        },
      },
    });

    if (!intakeSession) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Upsert response
    const response = await prisma.intakeResponse.upsert({
      where: {
        sessionId_questionNumber: {
          sessionId,
          questionNumber,
        },
      },
      update: {
        responseText,
        questionText,
      },
      create: {
        sessionId,
        questionNumber,
        questionText,
        responseText,
      },
    });

    // Update session's current step
    await prisma.intakeSession.update({
      where: { id: sessionId },
      data: {
        currentStep: Math.max(intakeSession.currentStep, questionNumber),
      },
    });

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error saving response:", error);
    return NextResponse.json(
      { error: "Failed to save response" },
      { status: 500 }
    );
  }
}
