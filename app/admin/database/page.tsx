"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useCompany } from "@/components/providers/company-provider";
import {
  Database,
  Trash2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle,
  Sprout,
  Loader2,
} from "lucide-react";

// =============================================================================
// Types
// =============================================================================

interface CompanySummary {
  id: string;
  name: string;
  userEmail: string | null;
  currentStep: string;
  createdAt: string;
  updatedAt: string;
  counts: {
    intakeResponses: number;
    buyerCategories: number;
    deepDives: number;
    hasMemo: boolean;
    hasFounderContext: boolean;
    hasRationale: boolean;
  };
  categories: Array<{
    id: string;
    name: string;
    fitScore: number;
    hasDeepDive: boolean;
    realisticVsAspirational: string;
  }>;
}

interface AdminData {
  companies: CompanySummary[];
  globalCounts: {
    users: number;
    companies: number;
    intakeResponses: number;
    buyerCategories: number;
    deepDives: number;
    memos: number;
  };
}

interface TestCompanyOption {
  key: string;
  name: string;
  revenue: string;
}

// =============================================================================
// Database Page
// =============================================================================

export default function DatabasePage() {
  const router = useRouter();
  const { refreshCompanies } = useCompany();
  const [data, setData] = useState<AdminData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCompany, setExpandedCompany] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<Record<string, string>>({});
  const [seedOptions, setSeedOptions] = useState<TestCompanyOption[]>([]);
  const [seedLoading, setSeedLoading] = useState<string | null>(null);
  const [seedResult, setSeedResult] = useState<string | null>(null);

  // Fetch available seed companies
  const fetchSeedOptions = async () => {
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed-company" }),
      });
      const result = await res.json();
      if (result.available) {
        setSeedOptions(result.available);
      }
    } catch {
      // Silently fail — seed options are non-critical
    }
  };

  // Seed a test company
  const handleSeed = async (companyKey: string) => {
    setSeedLoading(companyKey);
    setSeedResult(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed-company", companyKey }),
      });
      const result = await res.json();
      if (result.success) {
        setSeedResult(`Seeded "${result.companyName}" — ${result.intakeCount} intake responses`);
        fetchData();
        refreshCompanies(); // Update company dropdown
      } else {
        setSeedResult(`Error: ${result.error}`);
      }
    } catch {
      setSeedResult("Network error");
    } finally {
      setSeedLoading(null);
    }
  };

  // Fetch data
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/admin");
      if (response.status === 401) {
        router.push("/auth/signin");
        return;
      }
      const result = await response.json();
      if (response.ok) {
        setData(result);
      } else {
        setError(result.error || "Failed to load admin data");
      }
    } catch {
      setError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchSeedOptions();
  }, []);

  // Delete company
  const handleDelete = async (companyId: string, companyName: string) => {
    if (!confirm(`Delete "${companyName}" and ALL its data? This cannot be undone.`)) return;

    setActionStatus((prev) => ({ ...prev, [companyId]: "deleting..." }));
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-company", companyId }),
      });
      const result = await res.json();
      if (result.success) {
        setActionStatus((prev) => ({ ...prev, [companyId]: "Deleted" }));
        fetchData();
        refreshCompanies(); // Update company dropdown
      } else {
        setActionStatus((prev) => ({ ...prev, [companyId]: `Error: ${result.error}` }));
      }
    } catch {
      setActionStatus((prev) => ({ ...prev, [companyId]: "Network error" }));
    }
  };

  // Regenerate categories
  const handleRegenerate = async (companyId: string) => {
    setActionStatus((prev) => ({ ...prev, [`regen-${companyId}`]: "regenerating..." }));
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate", companyId }),
      });
      const result = await res.json();
      if (result.success) {
        setActionStatus((prev) => ({
          ...prev,
          [`regen-${companyId}`]: `Done: ${result.categoryCount} categories in ${result.duration}`,
        }));
        fetchData();
        refreshCompanies(); // Update company dropdown (category count may have changed)
      } else {
        setActionStatus((prev) => ({
          ...prev,
          [`regen-${companyId}`]: `Error: ${result.error}`,
        }));
      }
    } catch {
      setActionStatus((prev) => ({ ...prev, [`regen-${companyId}`]: "Network error" }));
    }
  };

  // Loading
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Loading admin data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto text-center space-y-4 py-16">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto" />
        <p className="text-red-500">{error}</p>
        <Button onClick={fetchData}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Database className="h-6 w-6" />
            Database State
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Company data, regeneration, and management
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Global Counts */}
      <Card>
        <CardContent className="pt-6">
          <h3 className="text-lg font-semibold mb-4">Global Database Counts</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {data &&
              Object.entries(data.globalCounts).map(([key, count]) => (
                <div key={key} className="text-center p-3 bg-muted/50 rounded-lg">
                  <div className="text-2xl font-bold">{count}</div>
                  <div className="text-xs text-muted-foreground capitalize">
                    {key.replace(/([A-Z])/g, " $1").trim()}
                  </div>
                </div>
              ))}
          </div>
        </CardContent>
      </Card>

      {/* Seed Test Company */}
      {seedOptions.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-1">
              <Sprout className="h-5 w-5 text-green-600" />
              <h3 className="text-lg font-semibold">Seed Test Company</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Create a pre-filled company profile associated with your account for testing.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {seedOptions.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => handleSeed(opt.key)}
                  disabled={seedLoading !== null}
                  className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div>
                    <div className="font-medium text-sm">{opt.name}</div>
                    <div className="text-xs text-muted-foreground">{opt.revenue} ARR</div>
                  </div>
                  {seedLoading === opt.key ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : (
                    <Sprout className="h-4 w-4 text-green-600" />
                  )}
                </button>
              ))}
            </div>
            {seedResult && (
              <p className={`text-sm mt-3 ${seedResult.startsWith("Error") ? "text-red-500" : "text-green-600"}`}>
                {seedResult}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Companies */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">
          Companies ({data?.companies.length || 0})
        </h3>

        {data?.companies.length === 0 && (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              No companies in database. Submit intake data to create one.
            </CardContent>
          </Card>
        )}

        {data?.companies.map((company) => (
          <Card key={company.id}>
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-lg">{company.name}</h4>
                    <span className="text-xs px-2 py-0.5 bg-muted rounded-full">
                      {company.currentStep}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {company.userEmail} · {company.id}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Created: {new Date(company.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRegenerate(company.id)}
                    disabled={company.counts.intakeResponses === 0}
                    title={
                      company.counts.intakeResponses === 0
                        ? "No intake data — cannot regenerate"
                        : "Delete old categories and regenerate with current prompts"
                    }
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Regenerate
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(company.id, company.name)}
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Delete
                  </Button>
                </div>
              </div>

              {/* Status messages */}
              {actionStatus[company.id] && (
                <p className="text-xs mt-2 text-muted-foreground">{actionStatus[company.id]}</p>
              )}
              {actionStatus[`regen-${company.id}`] && (
                <p className="text-xs mt-2 text-muted-foreground">
                  {actionStatus[`regen-${company.id}`]}
                </p>
              )}

              {/* Counts row */}
              <div className="flex flex-wrap gap-4 mt-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Intake:</span>{" "}
                  <span className="font-medium">{company.counts.intakeResponses}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Categories:</span>{" "}
                  <span className="font-medium">{company.counts.buyerCategories}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Deep Dives:</span>{" "}
                  <span className="font-medium">{company.counts.deepDives}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Memo:</span>{" "}
                  <span className="font-medium">{company.counts.hasMemo ? "Yes" : "—"}</span>
                </div>
              </div>

              {/* Expandable categories */}
              {company.counts.buyerCategories > 0 && (
                <div className="mt-3">
                  <button
                    className="text-xs text-primary flex items-center gap-1 hover:underline"
                    onClick={() =>
                      setExpandedCompany(
                        expandedCompany === company.id ? null : company.id
                      )
                    }
                  >
                    {expandedCompany === company.id ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                    {expandedCompany === company.id ? "Hide" : "Show"} categories
                  </button>

                  {expandedCompany === company.id && (
                    <div className="mt-2 space-y-1">
                      {company.categories.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-center gap-3 text-xs p-2 bg-muted/30 rounded"
                        >
                          <span className="font-mono text-muted-foreground w-8 text-right">
                            {cat.fitScore}
                          </span>
                          <span className="flex-1">{cat.name}</span>
                          <span className="text-muted-foreground">
                            {cat.realisticVsAspirational}
                          </span>
                          {cat.hasDeepDive && (
                            <CheckCircle className="h-3 w-3 text-green-500" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
