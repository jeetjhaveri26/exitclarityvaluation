import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ thesisId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { thesisId } = await params;
    const body = await req.json();

    // In dev mode without database, return mock update response
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: thesisId,
        ...body,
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
      data: body,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating thesis:", error);
    return NextResponse.json(
      { error: "Failed to update thesis" },
      { status: 500 }
    );
  }
}
