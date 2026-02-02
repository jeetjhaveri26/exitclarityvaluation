import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { DashboardHeader } from "@/components/dashboard-header";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock data for dev mode without database
// In dev mode, we allow full navigation to test all screens
const mockCompany = {
  id: "mock-company-1",
  name: "Test Company",
  sector: "SaaS",
  stage: "Growth Stage",
  currentStep: "rationale", // Allow access to rationale and beyond in dev mode
};

export default async function Dashboard() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/auth/signin");
  }

  // In dev mode without database, use mock data
  let company = null;
  let hasIntakeResponses = false;
  let hasRationale = false;
  let hasBuyerCategories = false;

  if (isDev && !useDatabase) {
    company = mockCompany;
    // In dev mode, assume some progress for testing
    hasIntakeResponses = true;
    hasRationale = true;
  } else {
    // Check if user has a company with related data
    company = await prisma.company.findFirst({
      where: {
        userId: session.user.id,
      },
      include: {
        intakeResponses: { take: 1 }, // Just check if any exist
        acquisitionRationale: true,
        buyerCategories: { take: 1 },
      },
    });

    if (!company) {
      redirect("/onboarding");
    }

    // Validate actual data existence (don't just trust currentStep)
    hasIntakeResponses = company.intakeResponses && company.intakeResponses.length > 0;
    hasRationale = !!company.acquisitionRationale;
    hasBuyerCategories = company.buyerCategories && company.buyerCategories.length > 0;

    // Correct the currentStep if it's out of sync with actual data
    let correctStep = "intake";
    if (hasIntakeResponses && hasRationale && hasBuyerCategories) {
      correctStep = "universe"; // or "complete" if memo exists
    } else if (hasIntakeResponses && hasRationale) {
      correctStep = "universe";
    } else if (hasIntakeResponses) {
      correctStep = "rationale";
    }

    // If currentStep is ahead of what data supports, reset it
    const stepOrder = ["intake", "rationale", "universe", "complete"];
    const currentIdx = stepOrder.indexOf(company.currentStep);
    const correctIdx = stepOrder.indexOf(correctStep);

    if (currentIdx > correctIdx) {
      // Step is ahead of data - use the correct step
      company = { ...company, currentStep: correctStep };
    }
  }

  // Determine the current step URL
  const getStepUrl = (step: string) => {
    switch (step) {
      case "intake": return "/intake";
      case "rationale": return "/rationale";
      case "universe": return "/universe";
      case "complete": return "/memo";
      default: return "/intake";
    }
  };

  const getStepLabel = (step: string) => {
    switch (step) {
      case "intake": return "Complete Intake";
      case "rationale": return "Review Rationale";
      case "universe": return "Explore Buyer Universe";
      case "complete": return "View Memo";
      default: return "Start";
    }
  };

  const stepProgress = {
    "intake": 1,
    "rationale": 2,
    "universe": 3,
    "complete": 4,
  }[company.currentStep] || 1;

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader email={session.user.email || ""} />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold mb-2">{company.name}</h2>
            <div className="flex flex-col sm:flex-row gap-1 sm:gap-4 text-sm text-muted-foreground">
              {company.sector && <span>Sector: {company.sector}</span>}
              {company.stage && <span>Stage: {company.stage}</span>}
            </div>
          </div>

          {/* Progress Steps */}
          <Card>
            <CardHeader>
              <CardTitle>Your Progress</CardTitle>
              <CardDescription>
                Build your M&A narrative step by step
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Progress bar */}
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${(stepProgress / 4) * 100}%` }}
                  />
                </div>

                {/* Steps */}
                <div className="grid grid-cols-4 gap-1 sm:gap-2 text-center text-[10px] sm:text-xs">
                  {[
                    { step: "intake", label: "Intake" },
                    { step: "rationale", label: "Rationale" },
                    { step: "universe", label: "Buyers" },
                    { step: "complete", label: "Memo" },
                  ].map(({ step, label }, i) => {
                    const isActive = company.currentStep === step;
                    const isComplete = stepProgress > i + 1;

                    return (
                      <div
                        key={step}
                        className={`py-1.5 sm:py-2 rounded ${
                          isActive
                            ? "bg-primary/10 text-primary font-medium"
                            : isComplete
                            ? "text-primary"
                            : "text-muted-foreground"
                        }`}
                      >
                        {label}
                        {isComplete && " ✓"}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Current Action */}
          <Card className="border-primary/50">
            <CardHeader>
              <CardTitle>Next Step</CardTitle>
              <CardDescription>
                {company.currentStep === "complete"
                  ? "Your M&A narrative is ready"
                  : "Continue building your acquisition story"}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-center">
              <div className="text-sm text-muted-foreground">
                {company.currentStep === "intake" && "Tell us about your company and situation"}
                {company.currentStep === "rationale" && "Confirm why buyers would acquire you"}
                {company.currentStep === "universe" && "Explore buyer categories and fit analysis"}
                {company.currentStep === "complete" && "Review your complete M&A narrative memo"}
              </div>
              <Link href={getStepUrl(company.currentStep)} className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
                  {getStepLabel(company.currentStep)}
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Quick Links */}
          {company.currentStep !== "intake" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Quick Links</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <Link href="/intake" className="w-full sm:w-auto">
                    <Button variant="outline" size="default" className="w-full sm:w-auto sm:h-9 text-sm">Edit Intake</Button>
                  </Link>
                  {stepProgress >= 2 && (
                    <Link href="/rationale" className="w-full sm:w-auto">
                      <Button variant="outline" size="default" className="w-full sm:w-auto sm:h-9 text-sm">View Rationale</Button>
                    </Link>
                  )}
                  {stepProgress >= 3 && (
                    <Link href="/universe" className="w-full sm:w-auto">
                      <Button variant="outline" size="default" className="w-full sm:w-auto sm:h-9 text-sm">Buyer Universe</Button>
                    </Link>
                  )}
                  {stepProgress >= 4 && (
                    <Link href="/memo" className="w-full sm:w-auto">
                      <Button variant="outline" size="default" className="w-full sm:w-auto sm:h-9 text-sm">View Memo</Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
