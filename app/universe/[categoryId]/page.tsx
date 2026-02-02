"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Clock,
  Lightbulb,
  Target,
  CheckCircle2,
  AlertCircle,
  Info,
  Sparkles,
} from "lucide-react";

interface DealStructure {
  cashEquitySplit: string;
  earnoutNorms: string;
  employmentTerms: string;
}

interface TensionWithPreference {
  founderPreference: string;
  realityCheck: string;
  alternativeApproach: string;
  severity: "high" | "medium" | "low";
}

interface NegotiationLeverage {
  strengths: string[];
  weaknesses: string[];
  tacticalAdvice: string;
}

interface DealCoaching {
  tensionsWithPreferences: TensionWithPreference[];
  negotiationLeverage: NegotiationLeverage;
  mentorAdvice: string;
}

interface PrepAction {
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
  whyItMatters?: string;
  whatToBuild?: string;
  mentorTip?: string;
}

interface RecentDeal {
  acquirer: string;
  target: string;
  date: string;
  rationale: string;
}

interface DeepDiveData {
  categoryId: string;
  categoryName: string;
  companyName: string;
  fitScore: number;
  buyerThesis: string;
  dealStructure: DealStructure;
  dealCoaching?: DealCoaching | null;
  prepRoadmap: PrepAction[];
  recentDeals: RecentDeal[];
  strengths: string[];
  gaps: string[];
}

function getFitScoreLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

export default function CategoryDeepDivePage() {
  const router = useRouter();
  const params = useParams();
  const categoryId = params.categoryId as string;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DeepDiveData | null>(null);
  const [expandedPrepItem, setExpandedPrepItem] = useState<number | null>(null);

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
        // Session expired - redirect to sign in
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(result.error || "Failed to load deep dive");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Building your deep dive analysis...</p>
        </div>
      </div>
    );
  }

  const hasTensions = data?.dealCoaching?.tensionsWithPreferences && data.dealCoaching.tensionsWithPreferences.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        showBackButton
        backUrl="/universe"
        backLabel="Back to Universe"
      />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                <Badge variant="outline" className="text-xs">Deep Dive</Badge>
                <div className="flex items-center gap-2">
                  <span className="text-xl sm:text-2xl font-semibold">{data?.fitScore || 0}</span>
                  <span className="text-xs sm:text-sm text-muted-foreground">{getFitScoreLabel(data?.fitScore || 0)}</span>
                </div>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold">{data?.categoryName}</h2>
              <p className="text-sm sm:text-base text-muted-foreground mt-1">
                Analysis for {data?.companyName}
              </p>
            </div>
            <Button size="default" className="w-full sm:w-auto sm:h-9" onClick={() => router.push("/memo")}>
              Generate Memo
            </Button>
          </div>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {/* Buyer Thesis */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="h-5 w-5 text-muted-foreground" />
                Why This Buyer Type Would Acquire You
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MarkdownRenderer content={data?.buyerThesis || ""} />
            </CardContent>
          </Card>

          {/* Deal Structure Coaching Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-muted-foreground" />
              What This Deal Might Look Like
            </h3>

            {/* Tensions with Preferences Alert */}
            {hasTensions && (
              <Card className="border-2">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <AlertTriangle className="h-5 w-5 text-muted-foreground" />
                    Heads Up: Potential Tensions with Your Preferences
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {data?.dealCoaching?.tensionsWithPreferences.map((tension, i) => (
                      <div
                        key={i}
                        className="p-4 rounded-lg border bg-muted/30"
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5">
                            <AlertCircle className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 space-y-2">
                            <div>
                              <span className="font-semibold">You said:</span>
                              <span className="ml-2">"{tension.founderPreference}"</span>
                            </div>
                            <div>
                              <span className="font-semibold">Reality check:</span>
                              <span className="ml-2 text-sm text-muted-foreground">{tension.realityCheck}</span>
                            </div>
                            <div className="pt-1 border-t">
                              <span className="font-semibold">Alternative approach:</span>
                              <span className="ml-2 text-sm text-muted-foreground">{tension.alternativeApproach}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Deal Structure Cards */}
            <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">
                    Cash vs. Equity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">
                    {data?.dealStructure?.cashEquitySplit || "Varies by deal"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">
                    Earnout Expectations
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">
                    {data?.dealStructure?.earnoutNorms || "Depends on risk allocation"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">
                    Retention & Transition
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm">
                    {data?.dealStructure?.employmentTerms || "Negotiated case-by-case"}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Mentor Advice */}
            {data?.dealCoaching?.mentorAdvice && (
              <Card className="bg-muted/30">
                <CardContent className="pt-4">
                  <div className="flex items-start gap-3">
                    <Sparkles className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <div className="font-semibold text-sm mb-1">Mentor Advice</div>
                      <p className="text-sm text-muted-foreground">{data.dealCoaching.mentorAdvice}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Negotiation Leverage */}
            {data?.dealCoaching?.negotiationLeverage && (
              <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      Your Leverage
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {data.dealCoaching.negotiationLeverage.strengths.map((s, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <TrendingDown className="h-4 w-4 text-muted-foreground" />
                      Watch Out For
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {data.dealCoaching.negotiationLeverage.weaknesses.map((w, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <AlertCircle className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />
                          {w}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>

          {/* Strengths & Gaps */}
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  Your Strengths for This Path
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data?.strengths?.map((strength, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span className="text-muted-foreground mt-1">+</span>
                      {strength}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingDown className="h-4 w-4 text-muted-foreground" />
                  Gaps to Address
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data?.gaps?.map((gap, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span className="text-muted-foreground mt-1">−</span>
                      {gap}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Preparation Roadmap */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Clock className="h-5 w-5 text-muted-foreground" />
              Preparation Roadmap
            </h3>

            <div className="space-y-3">
              {data?.prepRoadmap?.map((action, i) => {
                const isExpanded = expandedPrepItem === i;
                const hasEnhancedContent = action.whyItMatters || action.whatToBuild || action.mentorTip;

                return (
                  <Card
                    key={i}
                    className={`transition-all ${hasEnhancedContent ? "cursor-pointer hover:border-primary/50" : ""}`}
                    onClick={() => hasEnhancedContent && setExpandedPrepItem(isExpanded ? null : i)}
                  >
                    <CardContent className="p-3 sm:p-4">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
                        <div className="flex-1">
                          {/* Header row */}
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <Badge variant="outline" className="text-xs">
                              {action.priority.toUpperCase()}
                            </Badge>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {action.timeline}
                            </span>
                          </div>

                          {/* Action title */}
                          <div className="font-semibold text-sm">{action.action}</div>

                          {/* Collapsed view: show rationale */}
                          {!isExpanded && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                              {action.rationale}
                            </p>
                          )}

                          {/* Expanded view: show enhanced content */}
                          {isExpanded && hasEnhancedContent && (
                            <div className="mt-4 space-y-3 sm:space-y-4">
                              {action.whyItMatters && (
                                <div className="p-2 sm:p-3 bg-muted/50 rounded-lg">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Lightbulb className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-semibold">Why This Matters</span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-muted-foreground">{action.whyItMatters}</p>
                                </div>
                              )}

                              {action.whatToBuild && (
                                <div className="p-2 sm:p-3 bg-muted/30 rounded-lg">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Target className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-semibold">What to Build</span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-muted-foreground">{action.whatToBuild}</p>
                                </div>
                              )}

                              {action.mentorTip && (
                                <div className="p-2 sm:p-3 bg-muted/50 rounded-lg border">
                                  <div className="flex items-center gap-2 mb-1">
                                    <Sparkles className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-sm font-semibold">Mentor Tip</span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-muted-foreground">{action.mentorTip}</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Expand indicator */}
                        {hasEnhancedContent && (
                          <div className="text-xs text-muted-foreground text-right sm:text-left">
                            {isExpanded ? "Tap to collapse" : "Tap for details"}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Recent Comparable Deals */}
          {data?.recentDeals && data.recentDeals.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Recent Comparable Deals</CardTitle>
                <CardDescription>
                  M&A activity in this buyer category
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data.recentDeals.map((deal, i) => (
                    <div
                      key={i}
                      className="p-3 bg-muted/30 rounded-lg"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-sm">
                          {deal.acquirer} → {deal.target}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {deal.date}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {deal.rationale}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Navigation */}
          <Card className="border-2 border-muted">
            <CardContent className="p-4 sm:pt-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
                <div>
                  <p className="text-sm font-semibold">Ready to generate your memo?</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Include this buyer path in your M&A narrative document
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="default"
                    className="flex-1 sm:flex-none sm:h-9"
                    onClick={() => router.push("/universe")}
                  >
                    Back to Universe
                  </Button>
                  <Button size="default" className="flex-1 sm:flex-none sm:h-9" onClick={() => router.push("/memo")}>
                    Generate Memo
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
