import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// GET - Fetch existing intake responses
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId");

    // In dev mode without database, return empty
    if (isDev && !useDatabase) {
      return NextResponse.json({ responses: {} });
    }

    // Require companyId to prevent cross-company data leakage
    if (!companyId) {
      return NextResponse.json({ responses: {} });
    }

    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        userId: session.user.id,
      },
      include: {
        intakeResponses: true,
      },
    });

    if (!company) {
      return NextResponse.json({ responses: {} });
    }

    // Convert to { questionId: responseText } format
    const responses: { [key: string]: string } = {};
    for (const response of company.intakeResponses) {
      responses[response.questionId] = response.responseText;
    }

    return NextResponse.json({ responses });
  } catch (error) {
    console.error("Failed to fetch responses:", error);
    return NextResponse.json(
      { error: "Failed to fetch responses" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { questionId, questionText, responseText, companyId } = body;

    if (!questionId || !responseText) {
      return NextResponse.json(
        { error: "questionId and responseText are required" },
        { status: 400 }
      );
    }

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({ success: true });
    }

    // Require companyId to prevent cross-company data contamination.
    // Without this, a missing companyId would silently fall back to the
    // most-recently-created company, which may belong to a different intake session.
    if (!companyId) {
      return NextResponse.json(
        { error: "companyId is required" },
        { status: 400 }
      );
    }

    let company = await prisma.company.findFirst({
      where: { id: companyId, userId: session.user.id },
    });

    if (!company) {
      // Extract company name from responses if possible, otherwise use placeholder
      company = await prisma.company.create({
        data: {
          userId: session.user.id,
          name: "My Company", // Will be updated when we have more context
          currentStep: "intake",
        },
      });
    }

    // Upsert the intake response
    await prisma.intakeResponse.upsert({
      where: {
        companyId_questionId: {
          companyId: company.id,
          questionId,
        },
      },
      update: {
        responseText,
        questionText: questionText || questionId,
      },
      create: {
        companyId: company.id,
        questionId,
        questionText: questionText || questionId,
        responseText,
      },
    });

    // If this is the company-name question, update the company name
    if (questionId === "company-name" && responseText.trim()) {
      await prisma.company.update({
        where: { id: company.id },
        data: { name: responseText.trim().split("\n")[0].substring(0, 100) },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Intake Response] Error saving response:", error);
    return NextResponse.json(
      { error: "Failed to save response", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
