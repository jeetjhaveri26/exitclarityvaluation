import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { IndicatorSelector } from "@/components/indicator-selector";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock indicators for dev mode
const mockIndicators = [
  {
    id: "mock-indicator-1",
    sessionId: "",
    name: "Monthly Recurring Revenue (MRR)",
    description: "Total predictable revenue from subscriptions",
    category: "Revenue",
    isSelected: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    milestones: [
      { id: "ms-1", indicatorId: "mock-indicator-1", title: "Reach $50K MRR", description: "Reach $50K MRR", timeline: "Q2 2024", isSelected: false, createdAt: new Date(), updatedAt: new Date() },
      { id: "ms-2", indicatorId: "mock-indicator-1", title: "Reach $100K MRR", description: "Reach $100K MRR", timeline: "Q4 2024", isSelected: false, createdAt: new Date(), updatedAt: new Date() },
    ],
  },
  {
    id: "mock-indicator-2",
    sessionId: "",
    name: "Net Revenue Retention (NRR)",
    description: "Revenue retained from existing customers including expansions",
    category: "Retention",
    isSelected: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    milestones: [
      { id: "ms-3", indicatorId: "mock-indicator-2", title: "Achieve 110% NRR", description: "Achieve 110% NRR", timeline: "Q3 2024", isSelected: false, createdAt: new Date(), updatedAt: new Date() },
    ],
  },
  {
    id: "mock-indicator-3",
    sessionId: "",
    name: "Customer Acquisition Cost (CAC) Payback",
    description: "Months to recover customer acquisition cost",
    category: "Efficiency",
    isSelected: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    milestones: [],
  },
];

export default async function IndicatorsPage({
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
      indicators: mockIndicators.map((i) => ({ ...i, sessionId })),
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
        indicators: {
          include: {
            milestones: true,
          },
        },
      },
    });

    if (!intakeSession) {
      redirect("/dashboard");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-xl font-bold">ExitClarity</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h2 className="text-3xl font-bold mb-2">Buyer-Relevant Indicators</h2>
            <p className="text-muted-foreground">
              Select the indicators you'll optimize for in the next 6 months. These are signals
              that acquirers actually evaluate.
            </p>
          </div>

          <IndicatorSelector
            sessionId={sessionId}
            indicators={intakeSession.indicators}
          />
        </div>
      </main>
    </div>
  );
}
