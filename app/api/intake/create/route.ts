import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // In dev mode without database, return mock session
    if (isDev && !useDatabase) {
      const mockSessionId = `mock-session-${Date.now()}`;
      return NextResponse.json({
        id: mockSessionId,
        companyId: "mock-company-1",
        status: "draft",
        currentStep: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Get user's company
    const company = await prisma.company.findFirst({
      where: {
        userId: session.user.id,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    // Create new intake session
    const intakeSession = await prisma.intakeSession.create({
      data: {
        companyId: company.id,
        status: "draft",
        currentStep: 1,
      },
    });

    return NextResponse.json(intakeSession);
  } catch (error) {
    console.error("Error creating intake session:", error);
    return NextResponse.json(
      { error: "Failed to create intake session" },
      { status: 500 }
    );
  }
}
