import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { sessionId } = await params;

    const intakeSession = await prisma.intakeSession.findFirst({
      where: {
        id: sessionId,
        company: {
          userId: session.user.id,
        },
      },
      include: {
        company: true,
        memo: true,
        theses: {
          where: { isSelected: true },
          include: { archetypeSelection: true },
        },
        indicators: {
          where: { isSelected: true },
          include: {
            milestones: {
              where: { isSelected: true },
            },
          },
        },
      },
    });

    if (!intakeSession || !intakeSession.memo) {
      return NextResponse.json({ error: "Memo not found" }, { status: 404 });
    }

    const { company, memo, theses, indicators } = intakeSession;

    // Generate plain text version for now (can be enhanced with proper PDF library later)
    let pdfText = `${company.name}\n`;
    pdfText += `M&A Narrative Memo\n`;
    pdfText += `Generated: ${new Date(memo.generatedAt).toLocaleDateString()}\n\n`;
    pdfText += `${"=".repeat(60)}\n\n`;

    if (company.sector || company.stage || company.exitHorizon) {
      pdfText += `COMPANY PROFILE\n\n`;
      if (company.sector) pdfText += `Sector: ${company.sector}\n`;
      if (company.stage) pdfText += `Stage: ${company.stage}\n`;
      if (company.exitHorizon) pdfText += `Exit Horizon: ${company.exitHorizon}\n`;
      pdfText += `\n${"=".repeat(60)}\n\n`;
    }

    pdfText += `ACQUISITION NARRATIVE\n\n`;
    pdfText += `${memo.narrativeText}\n\n`;
    pdfText += `${"=".repeat(60)}\n\n`;

    pdfText += `BUYER MAP\n\n`;
    theses.forEach((thesis: any, i: number) => {
      pdfText += `${i + 1}. ${thesis.archetypeSelection.archetypeId} (${thesis.archetypeSelection.role})\n`;
      pdfText += `   ${thesis.thesisText}\n\n`;
    });
    pdfText += `${"=".repeat(60)}\n\n`;

    if (memo.guidanceText) {
      pdfText += `6-MONTH OPTIMIZATION GUIDANCE\n\n`;
      pdfText += `${memo.guidanceText}\n\n`;
      pdfText += `${"=".repeat(60)}\n\n`;
    }

    pdfText += `SELECTED INDICATORS & MILESTONES\n\n`;
    indicators.forEach((indicator: any) => {
      pdfText += `${indicator.name}`;
      if (indicator.category) pdfText += ` (${indicator.category})`;
      pdfText += `\n`;
      indicator.milestones.forEach((milestone: any) => {
        pdfText += `  • ${milestone.title}\n`;
      });
      pdfText += `\n`;
    });

    // Return as text file (can be converted to PDF client-side or with a proper PDF library)
    return new NextResponse(pdfText, {
      headers: {
        "Content-Type": "text/plain",
        "Content-Disposition": `attachment; filename="${company.name.replace(/\s+/g, "-")}-exitclarity-memo.txt"`,
      },
    });
  } catch (error) {
    console.error("Error generating PDF:", error);
    return NextResponse.json(
      { error: "Failed to generate PDF" },
      { status: 500 }
    );
  }
}
