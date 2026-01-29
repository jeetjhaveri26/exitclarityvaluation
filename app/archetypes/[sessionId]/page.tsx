import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GravityStackSelector } from "@/components/gravity-stack-selector";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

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

  // Get existing selections if any
  let existingDominant: string | null = null;
  let existingReinforcing: string[] = [];
  let aiSuggestions = undefined;

  if (!isDev || useDatabase) {
    const intakeSession = await prisma.intakeSession.findFirst({
      where: {
        id: sessionId,
        company: {
          userId: session.user.id,
        },
      },
      include: {
        archetypeSelections: true,
        gravityStack: true,
        businessProfile: true,
      },
    });

    if (!intakeSession) {
      redirect("/dashboard");
    }

    // Load existing selections
    if (intakeSession.gravityStack) {
      existingDominant = intakeSession.gravityStack.dominantId;
      existingReinforcing = intakeSession.gravityStack.reinforcingIds;
    } else if (intakeSession.archetypeSelections.length > 0) {
      const dominant = intakeSession.archetypeSelections.find(a => a.role === "dominant");
      existingDominant = dominant?.archetypeId || null;
      existingReinforcing = intakeSession.archetypeSelections
        .filter(a => a.role === "reinforcing")
        .map(a => a.archetypeId);
    }

    // Generate AI suggestions based on business profile (mock for now)
    if (intakeSession.businessProfile) {
      const profile = intakeSession.businessProfile;
      // Simple heuristic-based suggestions
      const suggestions: { dominant: string; reinforcing: string[]; reasoning: Record<string, string> } = {
        dominant: "merge-to-scale",
        reinforcing: [],
        reasoning: {}
      };

      // Check for succession signals
      const profileText = JSON.stringify(profile).toLowerCase();
      if (profileText.includes("founder") && (profileText.includes("fatigue") || profileText.includes("exit"))) {
        suggestions.dominant = "succession";
        suggestions.reasoning["succession"] = "Founder intent to exit suggests ownership transition as primary driver";
      }

      // Check for distress signals
      if (profileText.includes("struggling") || profileText.includes("pivot") || profileText.includes("burn")) {
        suggestions.dominant = "distress-quality";
        suggestions.reasoning["distress-quality"] = "Operational challenges with sound core product suggest fixability opportunity";
      }

      // Check for strategic capability signals
      if (profileText.includes("ai") || profileText.includes("ip") || profileText.includes("patent") || profileText.includes("proprietary")) {
        if (suggestions.dominant !== "succession" && suggestions.dominant !== "distress-quality") {
          suggestions.reinforcing.push("strategic-capability");
        }
        suggestions.reasoning["strategic-capability"] = "Proprietary technology or IP could attract capability-focused buyers";
      }

      // Default reasoning for merge-to-scale
      if (suggestions.dominant === "merge-to-scale") {
        suggestions.reasoning["merge-to-scale"] = "Growth trajectory suggests structural scaling constraints that a buyer could unlock";
      }

      aiSuggestions = suggestions;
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
            <h2 className="text-3xl font-bold mb-2">Buyer Pull Archetypes</h2>
            <p className="text-muted-foreground">
              Every M&A deal collapses into one of five fundamental buyer motivations.
              Select the <strong>dominant</strong> archetype (why a buyer would show up)
              and optionally add <strong>reinforcing</strong> archetypes (why the deal is especially attractive).
            </p>
          </div>

          <GravityStackSelector
            sessionId={sessionId}
            initialDominant={existingDominant}
            initialReinforcing={existingReinforcing}
            aiSuggestions={aiSuggestions}
          />
        </div>
      </main>
    </div>
  );
}
