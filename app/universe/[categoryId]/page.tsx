"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { MarkdownRenderer } from "@/components/markdown-renderer";

interface DealStructure {
  cashEquitySplit: string;
  earnoutNorms: string;
  employmentTerms: string;
}

interface PrepAction {
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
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
  prepRoadmap: PrepAction[];
  recentDeals: RecentDeal[];
  strengths: string[];
  gaps: string[];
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

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-500 text-white";
      case "medium": return "bg-amber-500 text-white";
      case "low": return "bg-green-500 text-white";
      default: return "bg-gray-500 text-white";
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

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        showBackButton
        backUrl="/universe"
        backLabel="Back to Universe"
      />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded">
                Deep Dive
              </span>
              <span className="text-2xl font-bold">
                {data?.fitScore || 0}
              </span>
              <span className="text-muted-foreground text-sm">Fit Score</span>
            </div>
            <h2 className="text-2xl font-bold">{data?.categoryName}</h2>
            <p className="text-muted-foreground mt-1">
              Detailed analysis for {data?.companyName}
            </p>
          </div>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {/* Buyer Thesis */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Why This Buyer Type Would Acquire You</CardTitle>
              <CardDescription>
                The strategic rationale from the buyer's perspective
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MarkdownRenderer content={data?.buyerThesis || ""} />
            </CardContent>
          </Card>

          {/* Deal Structure Expectations */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Typical Deal Structure</CardTitle>
              <CardDescription>
                What to expect in negotiations with this buyer type
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="text-sm font-medium mb-1">Cash vs. Equity Split</div>
                  <p className="text-sm text-muted-foreground">
                    {data?.dealStructure?.cashEquitySplit || "Varies by deal"}
                  </p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="text-sm font-medium mb-1">Earnout Norms</div>
                  <p className="text-sm text-muted-foreground">
                    {data?.dealStructure?.earnoutNorms || "Depends on risk allocation"}
                  </p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="text-sm font-medium mb-1">Employment & Transition</div>
                  <p className="text-sm text-muted-foreground">
                    {data?.dealStructure?.employmentTerms || "Negotiated case-by-case"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Strengths & Gaps */}
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="border-green-500/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-green-700 dark:text-green-300">
                  Your Strengths for This Path
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data?.strengths?.map((strength, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span className="text-green-500 mt-1">+</span>
                      {strength}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="border-amber-500/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-amber-700 dark:text-amber-300">
                  Gaps to Address
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data?.gaps?.map((gap, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span className="text-amber-500 mt-1">-</span>
                      {gap}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Preparation Roadmap */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Preparation Roadmap</CardTitle>
              <CardDescription>
                Actions to strengthen your position with this buyer type
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {data?.prepRoadmap?.map((action, i) => (
                  <div
                    key={i}
                    className="p-4 border rounded-lg"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 text-xs font-medium rounded ${getPriorityColor(action.priority)}`}>
                            {action.priority.toUpperCase()}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {action.timeline}
                          </span>
                        </div>
                        <div className="font-medium text-sm">{action.action}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {action.rationale}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Comparable Deals */}
          {data?.recentDeals && data.recentDeals.length > 0 && (
            <Card>
              <CardHeader>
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
                        <span className="font-medium text-sm">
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
          <Card className="border-2 border-primary/20 bg-gradient-to-b from-background to-muted/20">
            <CardContent className="pt-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">Ready to generate your memo?</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Include this buyer path in your M&A narrative document
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => router.push("/universe")}
                  >
                    Back to Universe
                  </Button>
                  <Button onClick={() => router.push("/memo")}>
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
