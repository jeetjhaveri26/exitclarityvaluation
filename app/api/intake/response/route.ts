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
    const { questionId, questionText, responseText } = body;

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

    // Find or create company for this user
    let company = await prisma.company.findUnique({
      where: { userId: session.user.id },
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
    
    return NextResponse.json(
      { error: "Failed to save response" },
      { status: 500 }
    );
  }
}
