/**
 * ADMIN FLOW LAYOUT API — Persist / load node positions
 *
 * GET  /api/admin/flow/layout?companyId=x → saved positions (or null)
 * POST /api/admin/flow/layout             → save positions
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");

  if (!companyId) {
    return NextResponse.json({ error: "companyId required" }, { status: 400 });
  }

  try {
    const layout = await prisma.flowLayout.findUnique({
      where: {
        companyId_userId: { companyId, userId: session.user.id },
      },
      select: { positions: true },
    });

    return NextResponse.json({ positions: layout?.positions || null });
  } catch (error) {
    console.error("[Flow Layout API] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch layout" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { companyId, positions } = body;

    if (!companyId || !positions) {
      return NextResponse.json({ error: "companyId and positions required" }, { status: 400 });
    }

    await prisma.flowLayout.upsert({
      where: {
        companyId_userId: { companyId, userId: session.user.id },
      },
      create: {
        companyId,
        userId: session.user.id,
        positions,
      },
      update: {
        positions,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[Flow Layout API] POST error:", error);
    return NextResponse.json({ error: "Failed to save layout" }, { status: 500 });
  }
}
