import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MemoViewer } from "@/components/memo-viewer";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock data for dev mode
const mockMemo = {
  id: "mock-memo-1",
  sessionId: "",
  narrativeText: "Acme Startup Inc. is a Series A SaaS company positioned for acquisition through product tuck-in or market expansion strategies.\n\nThe company has demonstrated strong product-market fit with 50+ paying customers and low churn.\n\nAcme Startup Inc. has built a specialized workflow automation platform serving the SMB segment. The company's unique approach to integration and user experience has resulted in strong customer retention and organic growth.\n\nPotential acquirers would benefit from proven product with established customer base, technology that complements enterprise platforms, and an experienced team with domain expertise.",
  guidanceText: "Focus on growing MRR to $100K over the next 6 months.\n\nPrioritize retention metrics and achieve 110% NRR.\n\nBuild integration readiness documentation for due diligence.",
  buyerMapData: {
    archetypes: [{ name: "Product Tuck-in", thesis: "Add workflow automation" }],
    indicators: [{ name: "MRR", category: "Revenue", milestoneCount: 2 }],
  },
  generatedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockCompany = {
  id: "mock-company-1",
  name: "Acme Startup Inc.",
  sector: "SaaS",
  stage: "Series A",
  exitHorizon: "2-3 years",
};

const mockTheses = [
  {
    id: "mock-thesis-1",
    thesisText: "A larger enterprise SaaS company would acquire you to add your specialized workflow automation to their platform.",
    buyerRationale: "Your product fills a gap in their offering.",
    proofPoints: "50+ paying customers, <5% monthly churn",
    isSelected: true,
    archetypeSelection: { archetypeId: "product-tuck-in", role: "dominant" },
  },
];

const mockIndicators = [
  {
    id: "mock-indicator-1",
    name: "Monthly Recurring Revenue (MRR)",
    category: "Revenue",
    isSelected: true,
    milestones: [{ id: "ms-1", title: "Reach $50K MRR", description: "Scale revenue to $50K monthly", isSelected: true }],
  },
];

export default async function MemoPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/auth/signin");
  }

  const { sessionId } = await params;

  // In dev mode without database, use mock data
  let intakeSession;

  if (isDev && !useDatabase) {
    intakeSession = {
      id: sessionId,
      company: mockCompany,
      memo: mockMemo,
      theses: mockTheses,
      indicators: mockIndicators,
    };
  } else {
    intakeSession = await prisma.intakeSession.findFirst({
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
      redirect("/dashboard");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-xl font-bold">ExitClarity</h1>
            <a
              href="/dashboard"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Back to Dashboard
            </a>
          </div>
        </div>
      </header>

      <MemoViewer
        sessionId={sessionId}
        company={intakeSession.company}
        memo={intakeSession.memo!}
        theses={intakeSession.theses}
        indicators={intakeSession.indicators}
      />
    </div>
  );
}
