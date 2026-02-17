import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";
import { DashboardClient } from "@/components/dashboard-client";

interface DashboardCategory {
  id: string;
  name: string;
  fitScore: number;
  hasDeepDive: boolean;
}

interface DashboardData {
  companyName: string;
  sector: string | null;
  stage: string | null;
  categories: DashboardCategory[];
  hasMemo: boolean;
  hasPrep: boolean;
  hasDealStructure: boolean;
}

export default async function Dashboard() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/auth/signin");
  }

  const company = await prisma.company.findFirst({
    where: { userId: session.user.id },
    include: {
      buyerCategories: {
        select: {
          id: true,
          name: true,
          fitScore: true,
          deepDive: { select: { id: true } },
        },
        orderBy: { fitScore: "desc" },
      },
      memo: { select: { id: true } },
    },
  });

  if (!company) {
    redirect("/onboarding");
  }

  const deepDiveCount = company.buyerCategories.filter(
    (c) => c.deepDive !== null
  ).length;

  const data: DashboardData = {
    companyName: company.name,
    sector: company.sector,
    stage: company.stage,
    categories: company.buyerCategories.map((c) => ({
      id: c.id,
      name: c.name,
      fitScore: c.fitScore,
      hasDeepDive: c.deepDive !== null,
    })),
    hasMemo: company.memo !== null,
    hasPrep: deepDiveCount > 0,
    hasDealStructure: deepDiveCount > 0,
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <AppHeader />
      <DashboardClient data={data} />
    </div>
  );
}
