import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const companies = await prisma.company.findMany({
      where: { userId: session.user.id },
      select: {
        id: true,
        name: true,
        sector: true,
        stage: true,
        currentStep: true,
        createdAt: true,
        _count: {
          select: { buyerCategories: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ companies });
  } catch (error) {
    console.error("[Companies API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch companies" },
      { status: 500 }
    );
  }
}

// POST - Create a new blank company
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const name = body.name || "New Company";

    const company = await prisma.company.create({
      data: {
        userId: session.user.id,
        name,
        currentStep: "intake",
      },
      select: {
        id: true,
        name: true,
        sector: true,
        stage: true,
        currentStep: true,
        createdAt: true,
        _count: {
          select: { buyerCategories: true },
        },
      },
    });

    return NextResponse.json({ company });
  } catch (error) {
    console.error("[Companies API] Error creating company:", error);
    return NextResponse.json(
      { error: "Failed to create company" },
      { status: 500 }
    );
  }
}
