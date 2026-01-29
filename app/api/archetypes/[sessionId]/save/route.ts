import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BUYER_ARCHETYPES, validateArchetypeSelection } from "@/lib/buyer-archetypes";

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
    const { dominant, reinforcing } = body;

    // Validate selection
    const validation = validateArchetypeSelection(dominant, reinforcing || []);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({ success: true });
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

    // Clear existing archetype selections
    await prisma.archetypeSelection.deleteMany({
      where: { sessionId },
    });

    // Save dominant archetype
    const dominantArchetype = BUYER_ARCHETYPES.find(a => a.id === dominant);
    await prisma.archetypeSelection.create({
      data: {
        sessionId,
        archetypeId: dominant,
        role: "dominant",
        relevanceNote: dominantArchetype?.coreLogic || null,
      },
    });

    // Save reinforcing archetypes
    for (const archetypeId of (reinforcing || [])) {
      const archetype = BUYER_ARCHETYPES.find(a => a.id === archetypeId);
      await prisma.archetypeSelection.create({
        data: {
          sessionId,
          archetypeId,
          role: "reinforcing",
          relevanceNote: archetype?.coreLogic || null,
        },
      });
    }

    // Update or create gravity stack
    await prisma.gravityStack.upsert({
      where: { sessionId },
      update: {
        dominantId: dominant,
        reinforcingIds: reinforcing || [],
        qualifierIds: [],
        isValid: true,
      },
      create: {
        sessionId,
        dominantId: dominant,
        reinforcingIds: reinforcing || [],
        qualifierIds: [],
        isValid: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error saving archetype selection:", error);
    return NextResponse.json(
      { error: "Failed to save selection", details: error?.message },
      { status: 500 }
    );
  }
}
