import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ archetypeId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { archetypeId } = await params;

    // In dev mode without database, return mock toggle response
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: archetypeId,
        isSelected: true, // Toggle would flip this in real implementation
        updatedAt: new Date(),
      });
    }

    const archetype = await prisma.acquirerArchetype.findUnique({
      where: { id: archetypeId },
      include: {
        session: {
          include: {
            company: true,
          },
        },
      },
    });

    if (!archetype || archetype.session.company.userId !== session.user.id) {
      return NextResponse.json(
        { error: "Archetype not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.acquirerArchetype.update({
      where: { id: archetypeId },
      data: {
        isSelected: !archetype.isSelected,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error toggling archetype:", error);
    return NextResponse.json(
      { error: "Failed to toggle archetype" },
      { status: 500 }
    );
  }
}
