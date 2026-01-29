import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ indicatorId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { indicatorId } = await params;

    // In dev mode without database, return mock toggle response
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: indicatorId,
        isSelected: true,
        updatedAt: new Date(),
      });
    }

    const indicator = await prisma.buyerIndicator.findUnique({
      where: { id: indicatorId },
      include: {
        session: {
          include: {
            company: true,
          },
        },
      },
    });

    if (!indicator || indicator.session.company.userId !== session.user.id) {
      return NextResponse.json(
        { error: "Indicator not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.buyerIndicator.update({
      where: { id: indicatorId },
      data: {
        isSelected: !indicator.isSelected,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error toggling indicator:", error);
    return NextResponse.json(
      { error: "Failed to toggle indicator" },
      { status: 500 }
    );
  }
}
