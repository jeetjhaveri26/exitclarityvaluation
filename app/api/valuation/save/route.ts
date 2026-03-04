// =============================================================================
// API: /api/valuation/save
// =============================================================================
// GET  — Load existing ValuationModel for a company
// POST — Upsert ValuationModel settings (currency, businessModel)
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: Load existing valuation model for a company
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const companyId = searchParams.get("companyId");

  if (!companyId) {
    return NextResponse.json({ error: "companyId is required" }, { status: 400 });
  }

  try {
    // Verify the company belongs to this user
    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        user: { email: session.user.email },
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const model = await prisma.valuationModel.findUnique({
      where: { companyId },
    });

    return NextResponse.json({ model: model || null });
  } catch (error) {
    console.error("[/api/valuation/save GET]", error);
    return NextResponse.json({ error: "Failed to load valuation model" }, { status: 500 });
  }
}

// POST: Save/upsert valuation model settings
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { companyId?: string; currency?: string; businessModel?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { companyId, currency, businessModel } = body;

  if (!companyId) {
    return NextResponse.json({ error: "companyId is required" }, { status: 400 });
  }

  try {
    // Verify company belongs to this user
    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        user: { email: session.user.email },
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const model = await prisma.valuationModel.upsert({
      where: { companyId },
      create: {
        companyId,
        currency: currency || "USD",
        businessModel: businessModel || null,
        status: "draft",
      },
      update: {
        ...(currency !== undefined && { currency }),
        ...(businessModel !== undefined && { businessModel }),
      },
    });

    return NextResponse.json({ success: true, model });
  } catch (error) {
    console.error("[/api/valuation/save POST]", error);
    return NextResponse.json({ error: "Failed to save valuation settings" }, { status: 500 });
  }
}
