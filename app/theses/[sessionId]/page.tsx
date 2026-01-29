import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ThesesEditor } from "@/components/theses-editor";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock theses for dev mode
const mockTheses = [
  {
    id: "mock-thesis-1",
    sessionId: "",
    archetypeSelectionId: "mock-archetype-selection-1",
    thesisText: "A larger enterprise SaaS company would acquire you to add your specialized workflow automation to their platform, enabling them to offer end-to-end solutions to SMB customers.",
    buyerRationale: "Your product fills a gap in their offering and has proven PMF with a segment they want to expand into.",
    proofPoints: "50+ paying customers, <5% monthly churn, clear integration path with common enterprise tools",
    isSelected: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    archetypeSelection: {
      id: "mock-archetype-selection-1",
      archetypeId: "product-tuck-in",
      role: "dominant",
    },
  },
  {
    id: "mock-thesis-2",
    sessionId: "",
    archetypeSelectionId: "mock-archetype-selection-2",
    thesisText: "A competitor or adjacent player would acquire you to gain immediate access to your customer base in the mid-market segment.",
    buyerRationale: "Customer acquisition cost in this segment is high, and your established relationships represent years of sales effort.",
    proofPoints: "200+ active accounts, strong NPS (>40), low CAC payback period",
    isSelected: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    archetypeSelection: {
      id: "mock-archetype-selection-2",
      archetypeId: "market-expansion",
      role: "reinforcing",
    },
  },
];

export default async function ThesesPage({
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
      theses: mockTheses.map((t) => ({ ...t, sessionId })),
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
        theses: {
          include: {
            archetypeSelection: true,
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
            <h2 className="text-3xl font-bold mb-2">Acquisition Theses</h2>
            <p className="text-muted-foreground">
              Review and edit the acquisition theses. These represent how different buyers
              might view and value your company.
            </p>
          </div>

          <ThesesEditor
            sessionId={sessionId}
            theses={intakeSession.theses}
          />
        </div>
      </main>
    </div>
  );
}
