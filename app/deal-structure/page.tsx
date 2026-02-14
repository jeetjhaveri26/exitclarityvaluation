"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { PlanningNav } from "@/components/planning-nav";
import { useCompany } from "@/components/providers/company-provider";
import {
  DollarSign,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Scale,
} from "lucide-react";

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
  categoryName?: string;
}

interface Leverage {
  have: string[];
  against: string[];
  canBuild: string[];
}

interface CategoryDealData {
  id: string;
  name: string;
  fitScore: number;
  structures: StructureEntry[];
  tensions: Tension[];
  leverage: Leverage;
  mentorAdvice: string | null;
  dealStructure: {
    cashEquitySplit: string;
    earnoutNorms: string;
    employmentTerms: string;
  };
}

interface DealStructureData {
  companyName: string;
  categories: CategoryDealData[];
  allTensions: Tension[];
  aggregatedLeverage: Leverage;
  hasData: boolean;
}

export default function DealStructurePage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DealStructureData | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    fetchDealStructure();
  }, [selectedCompany?.id]);

  const fetchDealStructure = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/deal-structure${params}`);
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
        if (result.data.categories.length > 0) {
          setSelectedCategory(result.data.categories[0].id);
        }
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(result.error || "Failed to load deal structure");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{ width: "32px", height: "32px", border: "3px solid var(--ec-border)", borderTopColor: "var(--text-primary)", borderRadius: "50%", margin: "0 auto 1rem", animation: "spin 1s linear infinite" }} />
          <p style={{ fontSize: "0.9375rem", color: "var(--text-muted)" }}>Loading deal structure analysis...</p>
        </div>
      </div>
    );
  }

  const activeCategory = data?.categories.find((c) => c.id === selectedCategory);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <AppHeader />
      <PlanningNav />

      <main className="ec-content">
        <div className="space-y-6">
          {/* Header */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="h-5 w-5 text-muted-foreground" />
              <h2 className="font-semibold" style={{ fontSize: "1.75rem" }}>Deal Structure</h2>
            </div>
            <p className="text-base text-muted-foreground">
              Expected deal terms by buyer type for {data?.companyName}
            </p>
          </div>

          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {!data?.hasData && (
            <Card>
              <CardContent className="p-6 text-center">
                <p className="text-muted-foreground">
                  No deal structure data available yet. Click into a buyer category to generate the analysis.
                </p>
                <Button className="mt-4" onClick={() => router.push("/universe")}>
                  Go to Buyer Categories
                </Button>
              </CardContent>
            </Card>
          )}

          {data?.hasData && (
            <>
              {/* Category Toggle */}
              <div className="flex flex-wrap gap-2">
                {data.categories.map((cat) => (
                  <Button
                    key={cat.id}
                    variant={selectedCategory === cat.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    {cat.name}
                    <span className="ml-2 text-xs opacity-70">{cat.fitScore}</span>
                  </Button>
                ))}
              </div>

              {activeCategory && (
                <div className="space-y-6">
                  {/* Structure Cards */}
                  <div>
                    <h3 className="font-semibold mb-3 flex items-center gap-2" style={{ fontSize: "1.125rem" }}>
                      <Scale className="h-5 w-5 text-muted-foreground" />
                      Expected Structure: {activeCategory.name}
                    </h3>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-[0.9375rem] font-semibold text-muted-foreground">
                            Cash vs. Equity
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-base whitespace-pre-line">
                            {activeCategory.structures[0]?.upfrontCashRange || activeCategory.dealStructure.cashEquitySplit || "Varies by deal"}
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-[0.9375rem] font-semibold text-muted-foreground">
                            Earnout Expectations
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-base whitespace-pre-line">
                            {activeCategory.structures[0]?.earnoutLikelihood
                              ? `Likelihood: ${activeCategory.structures[0].earnoutLikelihood}`
                              : activeCategory.dealStructure.earnoutNorms || "Depends on risk allocation"}
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-[0.9375rem] font-semibold text-muted-foreground">
                            Retention & Transition
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-base whitespace-pre-line">
                            {activeCategory.structures[0]?.retentionExpectation || activeCategory.dealStructure.employmentTerms || "Negotiated case-by-case"}
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                    {activeCategory.structures[0]?.rationale && (
                      <p className="text-sm text-muted-foreground mt-3 italic">
                        {activeCategory.structures[0].rationale}
                      </p>
                    )}
                  </div>

                  {/* Tensions */}
                  {activeCategory.tensions.length > 0 && (
                    <div>
                      <h3 className="font-semibold mb-3 flex items-center gap-2" style={{ fontSize: "1.125rem" }}>
                        <AlertTriangle className="h-5 w-5 text-muted-foreground" />
                        Tensions to Navigate
                      </h3>
                      <div className="space-y-3">
                        {activeCategory.tensions
                          .sort((a, b) => a.rank - b.rank)
                          .map((tension, i) => (
                            <Card key={i} className="border-2">
                              <CardContent className="p-4">
                                <div className="flex items-start gap-3">
                                  <div className="flex-shrink-0 w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-mono font-semibold">
                                    #{tension.rank}
                                  </div>
                                  <div className="flex-1 space-y-2">
                                    <div className="font-semibold text-base flex items-center gap-2">
                                      {tension.statement}
                                      {tension.severity && (
                                        <span
                                          className="ec-tag"
                                          style={{
                                            border: tension.severity === "high"
                                              ? "1px solid var(--text-primary)"
                                              : "1px solid var(--ec-border)",
                                            color: tension.severity === "high"
                                              ? "var(--text-primary)"
                                              : "var(--text-muted)",
                                          }}
                                        >
                                          {tension.severity}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[0.8125rem] text-muted-foreground">
                                      {tension.whyItMatters}
                                    </p>
                                    {tension.options.length > 0 && (
                                      <div className="pt-2 border-t space-y-1">
                                        <span className="text-xs font-semibold text-muted-foreground">Options:</span>
                                        {tension.options.map((opt, j) => (
                                          <div key={j} className="flex items-start gap-2 text-xs text-muted-foreground">
                                            <CheckCircle2 className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                            <span>{opt}</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Leverage Assessment */}
                  {(activeCategory.leverage.have.length > 0 || activeCategory.leverage.against.length > 0) && (
                    <div>
                      <h3 className="font-semibold mb-3 flex items-center gap-2" style={{ fontSize: "1.125rem" }}>
                        <TrendingUp className="h-5 w-5 text-muted-foreground" />
                        Your Leverage Position
                      </h3>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="flex items-center gap-2 text-sm">
                              <TrendingUp className="h-4 w-4" style={{ color: "var(--sage)" }} />
                              What You Have
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-1.5">
                              {activeCategory.leverage.have.map((s, i) => (
                                <li key={i} className="text-base flex items-start gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--sage)" }} />
                                  {s}
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="flex items-center gap-2 text-sm">
                              <TrendingDown className="h-4 w-4" style={{ color: "var(--amber)" }} />
                              Working Against You
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-1.5">
                              {activeCategory.leverage.against.map((w, i) => (
                                <li key={i} className="text-base flex items-start gap-2">
                                  <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--amber)" }} />
                                  {w}
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                      </div>
                      {activeCategory.leverage.canBuild.length > 0 && (
                        <Card className="mt-3">
                          <CardHeader className="pb-2">
                            <CardTitle className="flex items-center gap-2 text-sm">
                              <Sparkles className="h-4 w-4 text-muted-foreground" />
                              What You Can Build Before Going to Market
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-1.5">
                              {activeCategory.leverage.canBuild.map((c, i) => (
                                <li key={i} className="text-base flex items-start gap-2">
                                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                                  {c}
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  )}

                  {/* Mentor Advice */}
                  {activeCategory.mentorAdvice && (
                    <Card className="bg-muted/30">
                      <CardContent className="pt-4">
                        <div className="flex items-start gap-3">
                          <Sparkles className="h-5 w-5 text-muted-foreground mt-0.5" />
                          <div>
                            <div className="font-semibold text-base mb-1">Mentor Advice</div>
                            <p className="text-[0.9375rem] text-muted-foreground">{activeCategory.mentorAdvice}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </>
          )}

          {/* Footer note */}
          <p className="text-[0.8125rem] text-center text-muted-foreground pt-4">
            Deal structures vary by buyer type. Each category shows what to expect in negotiations.
          </p>
        </div>
      </main>
    </div>
  );
}
