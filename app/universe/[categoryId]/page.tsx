"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/app-header";
import {
  Download,
  Target,
  TrendingUp,
  TrendingDown,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Building2,
  Clock,
  ArrowRight,
} from "lucide-react";

interface ExampleBuyer {
  name: string;
  rationale: string;
  maActivity?: string;
}

interface StructureEntry {
  buyerType: string;
  upfrontCashRange: string;
  earnoutLikelihood: string;
  retentionExpectation: string;
  rationale: string;
}

interface Tension {
  statement: string;
  whyItMatters: string;
  options: string[];
  rank: number;
  severity?: string;
}

interface Leverage {
  have: string[];
  against: string[];
  canBuild: string[];
}

interface PrepItem {
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
  whyItMatters?: string;
  whatToBuild?: string;
  mentorTip?: string;
  improve?: string;
  targetGood?: string;
  targetMinimumViable?: string;
  currentState?: string | null;
  type?: string;
  buyerCategory?: string;
}

interface DealStructure {
  cashEquitySplit: string;
  earnoutNorms: string;
  employmentTerms: string;
}

interface DeepDiveData {
  categoryId: string;
  categoryName: string;
  companyName: string;
  fitScore: number;
  fitReasoning?: string;
  buyerThesis: string;
  dealStructure: DealStructure;
  structures: StructureEntry[];
  tensions: Tension[];
  leverage: Leverage;
  mentorAdvice: string | null;
  prepRoadmap: PrepItem[];
  recentDeals: Array<{ acquirer: string; target: string; date: string; rationale: string }>;
  strengths: string[];
  gaps: string[];
  exampleBuyers: ExampleBuyer[];
  description?: string;
}

function getFitScoreLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

function getFitScoreColor(score: number): string {
  if (score >= 80) return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (score >= 60) return "bg-blue-100 text-blue-800 border-blue-200";
  return "bg-gray-100 text-gray-700 border-gray-200";
}

export default function CategoryDeepDivePage() {
  const router = useRouter();
  const params = useParams();
  const categoryId = params.categoryId as string;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DeepDiveData | null>(null);

  useEffect(() => {
    if (categoryId) {
      fetchDeepDive();
    }
  }, [categoryId]);

  const fetchDeepDive = async () => {
    try {
      const response = await fetch(`/api/universe/${categoryId}`);
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(result.error || "Failed to load deep dive");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!data) return;
    const { pdf } = await import("@react-pdf/renderer");
    const { DeepDivePdf } = await import("@/lib/pdf/deep-dive-pdf");

    const thesis = parseBuyerThesis(data.buyerThesis || "");
    const pdfData = {
      categoryName: data.categoryName,
      companyName: data.companyName,
      fitScore: data.fitScore,
      description: data.description,
      buyerThesis: {
        acquisitionCase: thesis.acquisitionCase,
        whyThisCategory: thesis.whyThisCategory,
      },
      strengths: data.strengths || [],
      gaps: data.gaps || [],
      exampleBuyers: (data.exampleBuyers || []) as ExampleBuyer[],
      dealStructure: data.dealStructure || {
        cashEquitySplit: "",
        earnoutNorms: "",
        employmentTerms: "",
      },
      structures: data.structures || [],
      tensions: data.tensions || [],
      leverage: data.leverage || { have: [], against: [], canBuild: [] },
      mentorAdvice: data.mentorAdvice,
      prepRoadmap: data.prepRoadmap || [],
    };

    const blob = await pdf(<DeepDivePdf data={pdfData} />).toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${data.companyName || "ExitClarity"}_${data.categoryName || "DeepDive"}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">
            Building your deep dive analysis...
          </p>
          <p className="text-xs text-muted-foreground/60">
            First load generates AI analysis (may take 30-60 seconds)
          </p>
        </div>
      </div>
    );
  }

  // Parse buyer thesis into sections
  const thesisSections = parseBuyerThesis(data?.buyerThesis || "");
  const sortedTensions = [...(data?.tensions || [])].sort((a, b) => a.rank - b.rank);
  const highPrepItems = (data?.prepRoadmap || []).filter((p) => p.priority === "high");
  const medPrepItems = (data?.prepRoadmap || []).filter((p) => p.priority !== "high");

  return (
    <div className="min-h-screen bg-background">
      {/* Web-only header */}
      <div className="no-print">
        <AppHeader
          showBackButton
          backUrl="/universe"
          backLabel="Back to Buyer Categories"
        />
      </div>

      {/* Action bar - web only */}
      <div className="no-print border-b bg-muted/30">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Target className="h-4 w-4" />
              <span>
                Deep Dive: {data?.categoryName}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={() => router.push("/universe")}
              >
                All Categories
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

      {/* Error display */}
      {error && (
        <div className="no-print container mx-auto px-4 py-4">
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
            {error}
          </div>
        </div>
      )}

      {/* Web-only content area */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Why This Buyer Type */}
          <section>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Target className="h-5 w-5 text-muted-foreground" />
              Why This Buyer Type
            </h2>
            {thesisSections.acquisitionCase && (
              <div className="mb-4">
                <h3 className="text-base font-semibold mb-2">The Acquisition Case</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{thesisSections.acquisitionCase}</p>
              </div>
            )}
            {thesisSections.whyThisCategory && (
              <div className="mb-4">
                <h3 className="text-base font-semibold mb-2">Why {data?.categoryName}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{thesisSections.whyThisCategory}</p>
              </div>
            )}
            {/* Strengths & Gaps */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              {data?.strengths && data.strengths.length > 0 && (
                <div className="p-4 rounded-lg border border-green-200 bg-green-50">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    What They&apos;d Value
                  </h4>
                  <ul className="space-y-1.5">
                    {data.strengths.map((str, i) => (
                      <li key={i} className="text-sm text-gray-700 flex items-start gap-1.5">
                        <ArrowRight className="h-3.5 w-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                        {str}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {data?.gaps && data.gaps.length > 0 && (
                <div className="p-4 rounded-lg border border-amber-200 bg-amber-50">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                    <TrendingDown className="h-4 w-4 text-amber-600" />
                    What They&apos;d Probe
                  </h4>
                  <ul className="space-y-1.5">
                    {data.gaps.map((g, i) => (
                      <li key={i} className="text-sm text-gray-700 flex items-start gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                        {g}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Example Buyers */}
          {data?.exampleBuyers && data.exampleBuyers.length > 0 && (
            <section>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-muted-foreground" />
                Example Buyers
              </h2>
              <div className="space-y-3">
                {(data.exampleBuyers as ExampleBuyer[]).map((buyer, i) => (
                  <div key={i} className="p-4 border rounded-lg bg-muted/30">
                    <div className="font-semibold text-sm mb-1">{buyer.name}</div>
                    <p className="text-sm text-muted-foreground">{buyer.rationale}</p>
                    {buyer.maActivity && (
                      <p className="text-xs text-muted-foreground/70 mt-1 italic">
                        M&A Activity: {buyer.maActivity}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Deal Structure & Tensions */}
          <section>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-muted-foreground" />
              Deal Structure & Tensions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div className="p-3 rounded-lg border bg-muted/30">
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Cash vs. Equity</div>
                <p className="text-sm">{data?.structures?.[0]?.upfrontCashRange || data?.dealStructure?.cashEquitySplit || "Varies"}</p>
              </div>
              <div className="p-3 rounded-lg border bg-muted/30">
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Earnout</div>
                <p className="text-sm">{data?.structures?.[0]?.earnoutLikelihood ? `Likelihood: ${data.structures[0].earnoutLikelihood}` : data?.dealStructure?.earnoutNorms || "TBD"}</p>
              </div>
              <div className="p-3 rounded-lg border bg-muted/30">
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Retention</div>
                <p className="text-sm">{data?.structures?.[0]?.retentionExpectation || data?.dealStructure?.employmentTerms || "TBD"}</p>
              </div>
            </div>
            {sortedTensions.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                  Tensions to Navigate
                </h3>
                {sortedTensions.map((tension, i) => (
                  <div key={i} className="flex gap-3 p-3 border rounded-lg bg-muted/20">
                    <div className="flex-shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-content text-xs font-bold text-muted-foreground">
                      #{tension.rank}
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{tension.statement}</div>
                      <p className="text-xs text-muted-foreground mt-1">{tension.whyItMatters}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Leverage Position */}
          {((data?.leverage?.have?.length ?? 0) > 0 || (data?.leverage?.against?.length ?? 0) > 0) && (
            <section>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-muted-foreground" />
                Your Leverage Position
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-green-200 bg-green-50">
                  <h4 className="text-sm font-semibold mb-2">What You Have</h4>
                  <ul className="space-y-1.5">
                    {data?.leverage?.have?.map((item, i) => (
                      <li key={i} className="text-sm text-gray-700 flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-lg border border-amber-200 bg-amber-50">
                  <h4 className="text-sm font-semibold mb-2">Working Against You</h4>
                  <ul className="space-y-1.5">
                    {data?.leverage?.against?.map((item, i) => (
                      <li key={i} className="text-sm text-gray-700 flex items-start gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Prep Roadmap */}
          {(highPrepItems.length > 0 || medPrepItems.length > 0) && (
            <section>
              <h2 className="text-xl font-bold mb-4">Preparation Roadmap</h2>
              {highPrepItems.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-base font-semibold mb-2 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    High Priority
                  </h3>
                  <div className="space-y-2">
                    {highPrepItems.map((item, i) => (
                      <div key={i} className="p-3 border-l-4 border-l-slate-800 border rounded-r-lg bg-muted/20">
                        <div className="font-semibold text-sm">{item.improve || item.action}</div>
                        <p className="text-xs text-muted-foreground mt-1">{item.whyItMatters || item.rationale}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {medPrepItems.length > 0 && (
                <div>
                  <h3 className="text-base font-semibold mb-2 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Additional Preparation
                  </h3>
                  <div className="space-y-2">
                    {medPrepItems.map((item, i) => (
                      <div key={i} className="p-3 border-l-4 border-l-slate-300 border rounded-r-lg bg-muted/20">
                        <div className="font-semibold text-sm">{item.improve || item.action}</div>
                        <p className="text-xs text-muted-foreground mt-1">{item.whyItMatters || item.rationale}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Mentor Advice */}
          {data?.mentorAdvice && (
            <div className="p-4 bg-muted/30 border rounded-lg flex gap-3">
              <Sparkles className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-sm mb-1">Mentor Advice</div>
                <p className="text-sm text-muted-foreground">{data.mentorAdvice}</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Web-only footer CTA */}
      <div className="no-print container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="border-2 rounded-lg p-6 bg-muted/30">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="h-6 w-6 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold">Deep dive complete</h3>
                  <p className="text-sm text-muted-foreground mt-1">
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
                  All Categories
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

// Parse the markdown buyer thesis into sections for display
function parseBuyerThesis(thesis: string): {
  acquisitionCase: string;
  whyThisCategory: string;
  constraintFlip: string;
  whatTheyBuy: string[];
  bottomLine: string;
} {
  const sections: Record<string, string> = {};
  const normalizedText = thesis.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const parts = normalizedText.split(/^##\s+/gm);

  for (const part of parts) {
    if (!part.trim()) continue;
    const lines = part.split("\n");
    const header = lines[0].trim().toLowerCase();
    const content = lines
      .slice(1)
      .join("\n")
      .trim()
      .replace(/\*\*/g, "");

    if (header.includes("acquisition case")) {
      sections.acquisitionCase = content;
    } else if (header.includes("why") && header.includes("specifically")) {
      sections.whyThisCategory = content;
    } else if (header.includes("constraint")) {
      sections.constraintFlip = content;
    } else if (header.includes("what they")) {
      sections.whatTheyBuy = content;
    } else if (header.includes("bottom line")) {
      sections.bottomLine = content;
    }
  }

  // Combine acquisition case with constraint flip for a richer narrative
  let fullCase = sections.acquisitionCase || "";
  if (sections.constraintFlip) {
    fullCase += (fullCase ? "\n\n" : "") + sections.constraintFlip;
  }

  return {
    acquisitionCase: fullCase,
    whyThisCategory: sections.whyThisCategory || "",
    constraintFlip: sections.constraintFlip || "",
    whatTheyBuy: sections.whatTheyBuy
      ? sections.whatTheyBuy.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.replace(/^-\s*/, ""))
      : [],
    bottomLine: sections.bottomLine || "",
  };
}
