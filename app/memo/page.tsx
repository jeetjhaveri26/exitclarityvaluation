"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { PlanningNav } from "@/components/planning-nav";
import { useCompany } from "@/components/providers/company-provider";
import {
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Scale,
} from "lucide-react";

interface CategoryOption {
  id: string;
  name: string;
  fitScore: number;
  description: string;
}

interface DecisionMemoCategory {
  name: string;
  fitScore: number;
  expectedStructure: string;
  timeline: string;
  keyStrength: string;
  keyRisk: string;
  fitAndLikelihood: string;
  speedAndStructure: string;
  whatYouGiveUp: string;
}

interface TradeoffEntry {
  priority: string;
  bestPath: string;
  why: string;
}

interface TensionEntry {
  tension: string;
  affectsCategories: string[];
  whyItMatters: string;
}

interface DecisionMemoData {
  companyName: string;
  executiveSummary: string;
  categories: DecisionMemoCategory[];
  closingSummary: string;
  tradeoffMatrix: TradeoffEntry[];
  tensionsToResolve: TensionEntry[];
  recommendation: string;
  nextSteps: string[];
}

function getFitScoreClass(score: number): string {
  if (score >= 75) return "ec-score ec-score-high";
  if (score >= 60) return "ec-score ec-score-mid";
  return "ec-score ec-score-low";
}

function getFitScoreLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

export default function MemoPage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Category selection state
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showSelection, setShowSelection] = useState(false);

  // Decision memo data
  const [memo, setMemo] = useState<{
    companyName: string;
    generatedAt: string;
    decisionMemo: DecisionMemoData | null;
  } | null>(null);

  useEffect(() => {
    fetchMemo();
  }, [selectedCompany?.id]);

  const fetchMemo = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/memo${params}`);
      const data = await response.json();

      // Always capture categories for re-generation
      if (data.categories) {
        setCategories(data.categories);
      }

      if (response.ok && data.memo?.decisionMemo) {
        setMemo(data.memo);
      } else if (response.ok && data.memo?.isLegacy) {
        // Legacy memo — show selection UI to regenerate
        setShowSelection(true);
      } else if (response.status === 404 && data.needsGeneration) {
        setShowSelection(true);
        if (data.categories) {
          setCategories(data.categories);
          // Pre-select top categories
          const preSelected = data.categories.slice(0, 3).map((c: CategoryOption) => c.id);
          setSelectedIds(new Set(preSelected));
        }
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(data.error || "Failed to load memo");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCategory = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };

  const generateMemo = async () => {
    if (selectedIds.size < 2) {
      setError("Please select at least 2 buyer categories to compare.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setShowSelection(false);

    try {
      const response = await fetch("/api/memo/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryIds: Array.from(selectedIds),
          companyId: selectedCompany?.id,
        }),
      });

      const data = await response.json();

      if (response.ok && data.memo?.decisionMemo) {
        setMemo(data.memo);
      } else {
        setError(data.error || "Failed to generate memo");
        setShowSelection(true);
      }
    } catch {
      setError("Network error. Please try again.");
      setShowSelection(true);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = () => {
    setShowSelection(true);
    setMemo(null);
  };

  const handleDownloadPDF = async () => {
    if (!memo?.decisionMemo) return;
    const { pdf } = await import("@react-pdf/renderer");
    const { DecisionMemoPdf } = await import("@/lib/pdf/decision-memo-pdf");

    const dm = memo.decisionMemo;
    const pdfData = {
      companyName: dm.companyName,
      executiveSummary: dm.executiveSummary,
      categories: dm.categories,
      closingSummary: dm.closingSummary,
      tradeoffMatrix: dm.tradeoffMatrix,
      tensionsToResolve: dm.tensionsToResolve,
      recommendation: dm.recommendation,
      nextSteps: dm.nextSteps,
    };

    const blob = await pdf(<DecisionMemoPdf data={pdfData} />).toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${dm.companyName || "ExitClarity"}_Decision_Memo.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading || isGenerating) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{ width: "32px", height: "32px", border: "3px solid var(--ec-border)", borderTopColor: "var(--text-primary)", borderRadius: "50%", margin: "0 auto 1rem", animation: "spin 1s linear infinite" }} />
          <p style={{ fontSize: "0.9375rem", color: "var(--text-muted)" }}>
            {isGenerating
              ? "Generating your Decision Memo..."
              : "Loading..."}
          </p>
        </div>
      </div>
    );
  }

  // CATEGORY SELECTION VIEW
  if (showSelection || !memo?.decisionMemo) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
        <AppHeader />
        <PlanningNav />

        <main className="ec-content">
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Scale className="h-5 w-5 text-muted-foreground" />
                <h2 className="font-semibold" style={{ fontSize: "1.75rem" }}>
                  Decision Memo
                </h2>
              </div>
              <p className="text-base text-muted-foreground">
                Select 2-3 buyer categories to compare in a board-ready
                decision document.
              </p>
            </div>

            {error && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-3">
              {categories.map((cat) => {
                const isSelected = selectedIds.has(cat.id);
                return (
                  <Card
                    key={cat.id}
                    className={`cursor-pointer transition-all ${
                      isSelected
                        ? "border-2 border-primary bg-primary/5"
                        : "hover:border-primary/50"
                    }`}
                    onClick={() => toggleCategory(cat.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-muted-foreground/30"
                          }`}
                        >
                          {isSelected && (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">
                              {cat.name}
                            </span>
                            <span
                              className={getFitScoreClass(cat.fitScore)}
                              style={{ fontSize: "0.75rem", padding: "0.125rem 0.5rem" }}
                            >
                              {cat.fitScore}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {cat.description}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                {selectedIds.size} of {Math.min(3, categories.length)} selected
                (min 2, max 3)
              </span>
              <Button
                onClick={generateMemo}
                disabled={selectedIds.size < 2}
              >
                Generate Decision Memo
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // DECISION MEMO DOCUMENT VIEW
  const dm = memo.decisionMemo;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Web-only header */}
      <div className="no-print">
        <AppHeader />
        <PlanningNav />
      </div>

      {/* Action bar */}
      <div className="no-print border-b bg-muted/30">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-4 w-4" />
              <span>Exit Path Decision Memo</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={handleRegenerate}
              >
                Regenerate
              </Button>
              <Button
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={handleDownloadPDF}
              >
                <Download className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Download </span>PDF
              </Button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="no-print container mx-auto px-4 py-4">
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
            {error}
          </div>
        </div>
      )}

      {/* Web content */}
      <main className="ec-content">
        <div className="space-y-8">
          {/* Executive Summary */}
          <div className="p-4 bg-muted/30 border rounded-lg">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Executive Summary</h3>
            <p className="text-base text-foreground leading-relaxed">{dm.executiveSummary}</p>
          </div>

          {/* Comparison Table */}
          <section>
            <h2 className="font-bold mb-4" style={{ fontSize: "1.125rem" }}>Buyer Categories Under Consideration</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr style={{ background: "var(--ec-muted)" }}>
                    <th className="text-left p-2 font-semibold text-xs uppercase tracking-wide">Category</th>
                    <th className="text-left p-2 font-semibold text-xs uppercase tracking-wide">Fit</th>
                    <th className="text-left p-2 font-semibold text-xs uppercase tracking-wide">Structure</th>
                    <th className="text-left p-2 font-semibold text-xs uppercase tracking-wide">Timeline</th>
                    <th className="text-left p-2 font-semibold text-xs uppercase tracking-wide">Strength</th>
                    <th className="text-left p-2 font-semibold text-xs uppercase tracking-wide">Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {dm.categories.map((cat, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td className="p-2 font-semibold">{cat.name}</td>
                      <td className="p-2">
                        <span className={getFitScoreClass(cat.fitScore)} style={{ fontSize: "0.75rem", padding: "0.125rem 0.5rem", fontWeight: 700 }}>
                          {cat.fitScore}
                        </span>
                      </td>
                      <td className="p-2 text-muted-foreground">{cat.expectedStructure}</td>
                      <td className="p-2 text-muted-foreground">{cat.timeline}</td>
                      <td className="p-2 text-muted-foreground">{cat.keyStrength}</td>
                      <td className="p-2 text-muted-foreground">{cat.keyRisk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Tradeoffs */}
          <section>
            <h2 className="font-bold mb-4" style={{ fontSize: "1.125rem" }}>What You Get vs. What You Give Up</h2>
            {dm.categories.map((cat, i) => (
              <div key={i} className="mb-6 pb-6 border-b last:border-b-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category {String.fromCharCode(65 + i)}</div>
                <h3 className="font-bold text-base mt-1 mb-3">{cat.name}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-muted/30 rounded-lg border">
                    <div className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1 mb-1" style={{ color: "var(--sage)" }}>
                      <TrendingUp className="h-3.5 w-3.5" /> Fit & Likelihood
                    </div>
                    <p className="text-[0.9375rem] text-muted-foreground">{cat.fitAndLikelihood}</p>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg border">
                    <div className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1 mb-1" style={{ color: "var(--text-secondary)" }}>
                      <Scale className="h-3.5 w-3.5" /> Speed & Structure
                    </div>
                    <p className="text-[0.9375rem] text-muted-foreground">{cat.speedAndStructure}</p>
                  </div>
                  <div className="p-3 sm:col-span-2" style={{ background: "var(--surface)", border: "1px solid var(--ec-border)", borderLeft: "3px solid var(--amber)", borderRadius: "8px" }}>
                    <div className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1 mb-1" style={{ color: "var(--amber)" }}>
                      <TrendingDown className="h-3.5 w-3.5" /> What You Give Up
                    </div>
                    <p className="text-[0.9375rem] text-muted-foreground">{cat.whatYouGiveUp}</p>
                  </div>
                </div>
              </div>
            ))}
            {dm.closingSummary && (
              <div className="p-3 bg-muted/30 border-l-4 border-l-slate-800 rounded-r-lg">
                <p className="text-[0.9375rem] leading-relaxed">{dm.closingSummary}</p>
              </div>
            )}
          </section>

          {/* Decision Framework */}
          <section>
            <h2 className="font-bold mb-4" style={{ fontSize: "1.125rem" }}>Decision Framework</h2>

            {dm.tradeoffMatrix.length > 0 && (
              <div className="mb-6">
                <h3 className="text-base font-semibold mb-2 flex items-center gap-2">
                  <Scale className="h-4 w-4 text-muted-foreground" />
                  If You Prioritize...
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr style={{ background: "var(--ec-muted)" }}>
                        <th className="text-left p-2 font-semibold text-xs uppercase">Priority</th>
                        <th className="text-left p-2 font-semibold text-xs uppercase">Best Path</th>
                        <th className="text-left p-2 font-semibold text-xs uppercase">Why</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dm.tradeoffMatrix.map((row, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <td className="p-2 font-semibold">{row.priority}</td>
                          <td className="p-2 font-semibold" style={{ color: "var(--sage)" }}>{row.bestPath}</td>
                          <td className="p-2 text-muted-foreground">{row.why}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {dm.tensionsToResolve.length > 0 && (
              <div className="mb-6">
                <h3 className="text-base font-semibold mb-2 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                  Key Tensions to Resolve
                </h3>
                <div className="space-y-2">
                  {dm.tensionsToResolve.map((t, i) => (
                    <div key={i} className="flex gap-3 p-3 bg-muted/20 border rounded-lg">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-bold">{i + 1}</div>
                      <div>
                        <div className="text-sm font-semibold">
                          {t.tension}
                          {t.affectsCategories.length > 0 && (
                            <span className="font-normal text-muted-foreground"> — affects {t.affectsCategories.join(", ")}</span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{t.whyItMatters}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendation */}
            <div className="mb-4" style={{ background: "var(--surface)", border: "1px solid var(--ec-border)", borderLeft: "3px solid var(--sage)", borderRadius: "8px", padding: "1rem" }}>
              <div className="flex items-center gap-2 mb-2" style={{ color: "var(--sage)" }}>
                <CheckCircle2 className="h-5 w-5" />
                <h3 className="font-bold text-sm">Recommendation</h3>
              </div>
              <p className="text-base leading-relaxed">{dm.recommendation}</p>
            </div>

            {/* Next Steps */}
            <div>
              <h4 className="text-sm font-semibold text-muted-foreground mb-2">Next Steps</h4>
              <ul className="space-y-1.5">
                {dm.nextSteps.map((step, i) => (
                  <li key={i} className="text-base flex items-start gap-2">
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </main>

      {/* Web-only footer */}
      <div className="no-print ec-content">
        <div>
          <div className="border-2 rounded-lg p-6 bg-muted/30">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="h-6 w-6 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold">
                    Decision memo ready
                  </h3>
                  <p className="text-[0.9375rem] text-muted-foreground mt-1">
                    Download the PDF to share with your board or advisors.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/universe")}
                >
                  Buyer Categories
                </Button>
                <Button size="sm" onClick={handleDownloadPDF}>
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
