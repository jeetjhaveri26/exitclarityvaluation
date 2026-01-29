import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ milestoneId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { milestoneId } = await params;

    // In dev mode without database, return mock toggle response
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: milestoneId,
        isSelected: true,
        updatedAt: new Date(),
      });
    }

    const milestone = await prisma.milestone.findUnique({
      where: { id: milestoneId },
      include: {
        session: {
          include: {
            company: true,
          },
        },
      },
    });

    if (!milestone || milestone.session.company.userId !== session.user.id) {
      return NextResponse.json(
        { error: "Milestone not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        isSelected: !milestone.isSelected,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error toggling milestone:", error);
    return NextResponse.json(
      { error: "Failed to toggle milestone" },
      { status: 500 }
    );
  }
}
