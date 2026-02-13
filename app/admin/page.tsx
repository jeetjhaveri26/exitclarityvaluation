"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import {
  Database,
  Trash2,
  RefreshCw,
  Play,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle,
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

// =============================================================================
// Admin Page
// =============================================================================

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCompany, setExpandedCompany] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<Record<string, string>>({});

  // Prompt tester state
  const [promptStage, setPromptStage] = useState("stage-2");
  const [promptCompanyName, setPromptCompanyName] = useState("WellX");
  const [promptContext, setPromptContext] = useState(
    JSON.stringify(
      {
        "company-name": "WellX",
        "company-description": "B2B2C health engagement platform...",
        "arr-revenue": "2800000",
        "financial-profile": "65% margins, EBITDA positive...",
        "geography-and-market": "US via MGA, GCC secondary...",
        "defensibility": "Patent pending, 3yr behavioral dataset...",
        "why-exit-now": "5 years in, energy 6/10...",
        "exit-timeline": "near-term",
      },
      null,
      2
    )
  );
  const [promptResult, setPromptResult] = useState<string | null>(null);
  const [promptRunning, setPromptRunning] = useState(false);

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
    } catch (err) {
      setError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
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
        setActionStatus((prev) => ({ ...prev, [companyId]: "✅ Deleted" }));
        fetchData();
      } else {
        setActionStatus((prev) => ({ ...prev, [companyId]: `❌ ${result.error}` }));
      }
    } catch {
      setActionStatus((prev) => ({ ...prev, [companyId]: "❌ Network error" }));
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
          [`regen-${companyId}`]: `✅ ${result.categoryCount} categories in ${result.duration}`,
        }));
        fetchData();
      } else {
        setActionStatus((prev) => ({
          ...prev,
          [`regen-${companyId}`]: `❌ ${result.error}`,
        }));
      }
    } catch {
      setActionStatus((prev) => ({ ...prev, [`regen-${companyId}`]: "❌ Network error" }));
    }
  };

  // Run prompt test
  const handlePromptTest = async () => {
    setPromptRunning(true);
    setPromptResult(null);
    try {
      let ctx: Record<string, string>;
      try {
        ctx = JSON.parse(promptContext);
      } catch {
        setPromptResult("❌ Invalid JSON in context field");
        setPromptRunning(false);
        return;
      }

      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test-prompt",
          stage: promptStage,
          companyName: promptCompanyName,
          context: ctx,
        }),
      });
      const result = await res.json();
      setPromptResult(JSON.stringify(result, null, 2));
    } catch {
      setPromptResult("❌ Network error");
    } finally {
      setPromptRunning(false);
    }
  };

  // Loading
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Loading admin data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader stepLabel="Admin" />
        <main className="container mx-auto px-4 py-8">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto" />
            <p className="text-red-500">{error}</p>
            <Button onClick={fetchData}>Retry</Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader stepLabel="Admin / Debug" />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Database className="h-6 w-6" />
                Admin Dashboard
              </h2>
              <p className="text-muted-foreground text-sm mt-1">
                Database state, regeneration, and prompt testing
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={fetchData}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>

          {/* ============================================================ */}
          {/* SECTION 1: Global Counts (Part 3A) */}
          {/* ============================================================ */}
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

          {/* ============================================================ */}
          {/* SECTION 2: Companies (Parts 3A + 3B) */}
          {/* ============================================================ */}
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

                    {/* Actions (Part 3B) */}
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
                      <span className="font-medium">{company.counts.hasMemo ? "✓" : "—"}</span>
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

          {/* ============================================================ */}
          {/* SECTION 3: Prompt Tester (Part 3C) */}
          {/* ============================================================ */}
          <Card>
            <CardContent className="pt-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Play className="h-5 w-5" />
                Prompt Tester
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                Test any AI prompt stage directly. Results appear below.
              </p>

              <div className="space-y-4">
                {/* Stage selector */}
                <div className="flex gap-4 flex-wrap">
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Stage</label>
                    <select
                      className="border rounded px-3 py-2 text-sm bg-background"
                      value={promptStage}
                      onChange={(e) => setPromptStage(e.target.value)}
                    >
                      <option value="stage-2">Stage 2: Buyer Categories</option>
                      <option value="stage-3a">Stage 3A: Prep Roadmap</option>
                      <option value="stage-3b">Stage 3B: Deal Structure</option>
                      <option value="stage-4a">Stage 4A: Value Drivers</option>
                      <option value="stage-4b">Stage 4B: Market Context</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">Company Name</label>
                    <input
                      className="border rounded px-3 py-2 text-sm bg-background w-48"
                      value={promptCompanyName}
                      onChange={(e) => setPromptCompanyName(e.target.value)}
                      placeholder="Company name"
                    />
                  </div>
                </div>

                {/* Context JSON */}
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">
                    Context (JSON object matching intake fields)
                  </label>
                  <textarea
                    className="w-full border rounded px-3 py-2 text-xs font-mono bg-background h-48 resize-y"
                    value={promptContext}
                    onChange={(e) => setPromptContext(e.target.value)}
                    spellCheck={false}
                  />
                </div>

                {/* Run button */}
                <Button onClick={handlePromptTest} disabled={promptRunning}>
                  {promptRunning ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Running (may take 60-120s)...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Run Prompt
                    </>
                  )}
                </Button>

                {/* Result */}
                {promptResult && (
                  <div className="mt-4">
                    <label className="text-xs text-muted-foreground block mb-1">Raw Response</label>
                    <pre className="bg-muted p-4 rounded text-xs overflow-auto max-h-[500px] whitespace-pre-wrap">
                      {promptResult}
                    </pre>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
