import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/universe/[categoryId]/reset
 * Deletes a failed deep dive record so generation can be retried.
 * Only deletes if the record is in __FAILED__ state.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ categoryId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { categoryId } = await params;

    const category = await prisma.buyerCategory.findFirst({
      where: {
        id: categoryId,
        company: { userId: session.user.id },
      },
      include: { deepDive: true },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    // Only delete if failed — never delete valid data or in-progress generation
    if (category.deepDive?.buyerThesis === "__FAILED__") {
      await prisma.categoryDeepDive.delete({
        where: { categoryId: category.id },
      });
      return NextResponse.json({ status: "reset" });
    }

    return NextResponse.json({ status: "no_action" });
  } catch (error) {
    console.error("[Deep Dive Reset] Error:", error);
    return NextResponse.json(
      { error: "Reset failed" },
      { status: 500 }
    );
  }
}
