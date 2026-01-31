import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // In dev mode without database, return mock data
    if (isDev && !useDatabase) {
      return NextResponse.json({
        rationale: {
          id: "mock-rationale",
          companyName: "Beatvest",
          structured: {
            description: "Beatvest provides white-label financial literacy infrastructure for banks. The company helps banks convert retail customers into active investors through embedded education — personalized learning modules, gamified lessons, and paper trading that leads to real brokerage conversions. At $1.8M ARR with 140% NRR, the product clearly solves a real problem: banks need engagement tools, and Beatvest has proven conversion rates (12% to brokerage, 3x higher investment activity among users).",
            highlights: [
              "**$1.8M ARR** growing **110% YoY** — clear product-market fit",
              "**140% NRR** — existing customers expand, zero logo churn",
              "**Proprietary technology**: conversion-optimized content library tested across 850K users",
              "**Enterprise customers** including ING Bank, Ally Bank, Monzo, Deutsche Bank",
              "**Ecosystem position**: integrated with core banking platforms (FIS, Fiserv, Jack Henry)",
            ],
            blocker: "The company has validated the product and achieved revenue. However, scaling requires enterprise sales capacity that's expensive to build. Each bank deal needs 6-9 months of relationship building, and the company can only run a few active BD processes at once. The team is capable but constrained — there's recognition that the right partnership could unlock faster progress.",
            unlock: "The right acquirer gets a proven $1.8M business and a product customers love and expand with. In return, the company gets instant access to established distribution channels and enterprise relationships. For a platform like FIS or Fiserv with 1000+ bank relationships, this is a capability add that's immediately deployable. Building it would take 2+ years and still lack the traction data. Acquisition is faster and de-risked.",
            fullText: "**What We Do**\nBeatvest provides white-label financial literacy infrastructure for banks...",
          },
          valueDrivers: [
            { driver: "Technology", evidence: "Conversion-optimized content library with 850K users of data", strength: "high" },
            { driver: "Customers", evidence: "ING Bank, Ally Bank, Monzo, Deutsche Bank", strength: "high" },
            { driver: "Retention", evidence: "140% NRR, 100% logo retention", strength: "high" },
          ],
          isConfirmed: false,
          userEdits: null,
        },
      });
    }

    // Get the company and rationale for this user
    const company = await prisma.company.findUnique({
      where: { userId: session.user.id },
      include: {
        acquisitionRationale: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "No company found. Please complete intake first." },
        { status: 404 }
      );
    }

    if (!company.acquisitionRationale) {
      return NextResponse.json(
        { error: "No rationale found. Please complete intake first." },
        { status: 404 }
      );
    }

    // Parse structured rationale (new format is JSON)
    let structured = null;
    const rationaleText = company.acquisitionRationale.rationaleText;

    try {
      structured = JSON.parse(rationaleText);
    } catch {
      // Old format - parse markdown-style rationale instead of using generic placeholders
      const paragraphs = rationaleText.split('\n\n');

      // Extract sections from markdown-style text
      let description = "";
      let highlights: string[] = [];
      let blocker = "";
      let unlock = "";

      for (let i = 0; i < paragraphs.length; i++) {
        const para = paragraphs[i].trim();
        const paraLower = para.toLowerCase();

        if (paraLower.includes("what we do") || i === 0) {
          // First paragraph or "What We Do" section
          description = para.replace(/\*\*what we do\*\*/gi, '').replace(/\*\*/g, '').trim();
        } else if (paraLower.includes("why it matters") || para.startsWith("- ") || para.startsWith("* ")) {
          // Highlights section
          const lines = para.split('\n').filter(l => l.trim().startsWith('-') || l.trim().startsWith('*'));
          highlights = lines.map(l => l.replace(/^[-*]\s*/, '').trim()).filter(h => h.length > 5);
        } else if (paraLower.includes("constraint") || paraLower.includes("blocker") || paraLower.includes("challenge")) {
          blocker = para.replace(/\*\*[^*]+\*\*/gi, '').trim();
        } else if (paraLower.includes("opportunity") || paraLower.includes("unlock")) {
          unlock = para.replace(/\*\*[^*]+\*\*/gi, '').trim();
        }
      }

      // Fallback: use raw text if parsing fails, not generic placeholders
      structured = {
        description: description || paragraphs[0]?.replace(/\*\*/g, '').substring(0, 500) || "",
        highlights: highlights.length > 0 ? highlights : [],
        blocker: blocker || "",
        unlock: unlock || "",
        fullText: rationaleText,
      };
    }

    return NextResponse.json({
      rationale: {
        id: company.acquisitionRationale.id,
        companyName: company.name,
        structured,
        valueDrivers: company.acquisitionRationale.valueDrivers || [],
        isConfirmed: company.acquisitionRationale.isConfirmed,
        userEdits: company.acquisitionRationale.userEdits,
      },
    });
  } catch (error) {
    console.error("[Rationale] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch rationale", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
