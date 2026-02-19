"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { DashboardClient } from "@/components/dashboard-client";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { useCompany } from "@/components/providers/company-provider";

interface DashboardData {
  companyName: string;
  sector: string | null;
  stage: string | null;
  categories: Array<{
    id: string;
    name: string;
    fitScore: number;
    hasDeepDive: boolean;
  }>;
  hasMemo: boolean;
  hasPrep: boolean;
  hasDealStructure: boolean;
}

export default function Dashboard() {
  const router = useRouter();
  const { selectedCompany, loading: companyLoading } = useCompany();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // Guard: redirect to onboarding if no company after loading
  useEffect(() => {
    if (!companyLoading && !selectedCompany) {
      router.push("/onboarding");
    }
  }, [companyLoading, selectedCompany, router]);

  // Fetch dashboard data for the selected company
  useEffect(() => {
    if (!selectedCompany?.id) return;

    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/dashboard?companyId=${selectedCompany.id}`);
        if (res.ok) {
          const json = await res.json();
          setData(json);
        } else if (res.status === 404) {
          // Company has no data yet — show empty state
          setData({
            companyName: selectedCompany.name,
            sector: null,
            stage: null,
            categories: [],
            hasMemo: false,
            hasPrep: false,
            hasDealStructure: false,
          });
        }
      } catch {
        // Network error
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [selectedCompany?.id, selectedCompany?.name]);

  if (companyLoading || loading || !data) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
        <AppHeader />
        <LoadingSkeleton message="Loading dashboard..." subMessage="Fetching your company data" isLoading={true} />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <AppHeader />
      <DashboardClient data={data} />
    </div>
  );
}
