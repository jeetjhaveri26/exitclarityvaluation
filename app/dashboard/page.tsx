import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

// Mock data for dev mode without database
const mockCompany = {
  id: "mock-company-1",
  name: "Acme Startup Inc.",
  sector: "SaaS",
  stage: "Series A",
  exitHorizon: "2-3 years",
  sessions: [
    {
      id: "mock-session-1",
      createdAt: new Date(),
      status: "draft",
    },
  ],
};

export default async function Dashboard() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/auth/signin");
  }

  // In dev mode without database, use mock data
  let company = null;

  if (isDev && !useDatabase) {
    company = mockCompany;
  } else {
    // Check if user has a company
    company = await prisma.company.findFirst({
      where: {
        userId: session.user.id,
      },
      include: {
        sessions: {
          orderBy: {
            createdAt: "desc",
          },
          take: 5,
        },
      },
    });

    if (!company) {
      redirect("/onboarding");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">ExitClarity</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">{session.user.email}</span>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold mb-2">{company.name}</h2>
          <div className="flex gap-4 text-sm text-muted-foreground">
            {company.sector && <span>Sector: {company.sector}</span>}
            {company.stage && <span>Stage: {company.stage}</span>}
            {company.exitHorizon && <span>Exit Horizon: {company.exitHorizon}</span>}
          </div>
        </div>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Start New Session</CardTitle>
              <CardDescription>
                Begin a new M&A narrative session to update your acquisition story
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/intake">
                <Button>Start New Session</Button>
              </Link>
            </CardContent>
          </Card>

          {company.sessions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recent Sessions</CardTitle>
                <CardDescription>View and continue your previous sessions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {company.sessions.map((session: any) => (
                    <div
                      key={session.id}
                      className="flex justify-between items-center p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">
                          Session - {new Date(session.createdAt).toLocaleDateString()}
                        </p>
                        <p className="text-sm text-muted-foreground capitalize">
                          Status: {session.status}
                        </p>
                      </div>
                      <Link href={`/intake/${session.id}`}>
                        <Button variant="outline">
                          {session.status === "completed" ? "View" : "Continue"}
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
