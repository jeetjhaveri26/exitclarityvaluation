import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ thesisId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { thesisId } = await params;

    // In dev mode without database, return mock toggle response
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: thesisId,
        isSelected: true, // Toggle would flip this in real implementation
        updatedAt: new Date(),
      });
    }

    const thesis = await prisma.acquisitionThesis.findUnique({
      where: { id: thesisId },
      include: {
        session: {
          include: {
            company: true,
          },
        },
      },
    });

    if (!thesis || thesis.session.company.userId !== session.user.id) {
      return NextResponse.json({ error: "Thesis not found" }, { status: 404 });
    }

    const updated = await prisma.acquisitionThesis.update({
      where: { id: thesisId },
      data: {
        isSelected: !thesis.isSelected,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error toggling thesis:", error);
    return NextResponse.json(
      { error: "Failed to toggle thesis" },
      { status: 500 }
    );
  }
}
