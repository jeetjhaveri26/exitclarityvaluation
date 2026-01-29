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

    const body = await req.json();
    const { name, sector, stage, exitHorizon } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Company name is required" },
        { status: 400 }
      );
    }

    // In dev mode without database, return mock company
    if (isDev && !useDatabase) {
      return NextResponse.json({
        id: "mock-company-1",
        userId: session.user.id,
        name,
        sector,
        stage,
        exitHorizon,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    const company = await prisma.company.create({
      data: {
        userId: session.user.id,
        name,
        sector,
        stage,
        exitHorizon,
      },
    });

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error creating company:", error);
    return NextResponse.json(
      { error: "Failed to create company" },
      { status: 500 }
    );
  }
}
