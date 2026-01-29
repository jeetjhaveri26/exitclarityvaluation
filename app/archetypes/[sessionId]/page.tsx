import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ArchetypeSelector } from "@/components/archetype-selector";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock archetypes for dev mode
const mockArchetypes = [
  {
    id: "mock-archetype-1",
    sessionId: "",
    name: "Product Tuck-in",
    description: "Buyer wants to integrate your product into their existing platform",
    relevance: "Your SaaS product complements larger enterprise solutions",
    isSelected: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "mock-archetype-2",
    sessionId: "",
    name: "Market Expansion",
    description: "Buyer wants access to your customer base and market presence",
    relevance: "Strong customer relationships in a growing market segment",
    isSelected: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "mock-archetype-3",
    sessionId: "",
    name: "Technology Acquisition",
    description: "Buyer wants your core technology or intellectual property",
    relevance: "Unique technology stack that would be expensive to build",
    isSelected: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export default async function ArchetypesPage({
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
      archetypes: mockArchetypes.map((a) => ({ ...a, sessionId })),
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
        archetypes: true,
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
            <h2 className="text-3xl font-bold mb-2">Acquisition Archetypes</h2>
            <p className="text-muted-foreground">
              Based on your business profile, here are the most relevant acquisition archetypes.
              Select the ones that resonate with your exit strategy.
            </p>
          </div>

          <ArchetypeSelector
            sessionId={sessionId}
            archetypes={intakeSession.archetypes}
          />
        </div>
      </main>
    </div>
  );
}
