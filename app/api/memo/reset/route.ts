import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * POST /api/memo/reset
 * Deletes a failed memo record so generation can be retried.
 * Only deletes if the record is in __FAILED__ state.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let companyId: string | null = null;
    try {
      const body = await req.json();
      companyId = body.companyId || null;
    } catch {
      // no body
    }

    if (!companyId) {
      return NextResponse.json({ error: "companyId is required" }, { status: 400 });
    }

    const company = await prisma.company.findFirst({
      where: { id: companyId, userId: session.user.id },
      include: { memo: true },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    // Only delete if failed — never delete valid data or in-progress generation
    if (company.memo?.narrativeText === "__FAILED__") {
      await prisma.memo.delete({
        where: { companyId: company.id },
      });
      return NextResponse.json({ status: "reset" });
    }

    return NextResponse.json({ status: "no_action" });
  } catch (error) {
    console.error("[Memo Reset] Error:", error);
    return NextResponse.json({ error: "Reset failed" }, { status: 500 });
  }
}
