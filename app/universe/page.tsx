"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";

interface ExampleBuyer {
  name: string;
  rationale: string;
  maActivity?: string;
}

interface BuyerCategory {
  id: string;
  name: string;
  description: string;
  fitScore: number;
  fitReasoning: string;
  strengths: string[];
  gaps: string[];
  exampleBuyers: ExampleBuyer[];
}

interface UniverseData {
  companyName: string;
  categories: BuyerCategory[];
}

export default function UniversePage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<UniverseData | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  useEffect(() => {
    fetchUniverse();
  }, []);

  const fetchUniverse = async () => {
    try {
      const response = await fetch("/api/universe");
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 404) {
        router.push("/rationale");
      } else {
        setError(result.error || "Failed to load buyer universe");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const getFitScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600 dark:text-green-400";
    if (score >= 60) return "text-blue-600 dark:text-blue-400";
    if (score >= 40) return "text-amber-600 dark:text-amber-400";
    return "text-gray-600 dark:text-gray-400";
  };

  const getFitScoreBg = (score: number) => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-blue-500";
    if (score >= 40) return "bg-amber-500";
    return "bg-gray-500";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Analyzing your buyer universe...</p>
        </div>
      </div>
    );
  }

  const categories = data?.categories || [];

  return (
    <div className="min-h-screen bg-background">
      <AppHeader stepLabel="Step 3 of 4: Buyer Universe" />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div>
            <h2 className="text-2xl font-bold">
              Buyer Universe for {data?.companyName || "Your Company"}
            </h2>
            <p className="text-muted-foreground mt-2">
              These buyer categories are ranked by strategic fit. Click any category to see detailed analysis.
            </p>
          </div>

          {/* Educational Context */}
          <Card className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-slate-200 dark:border-slate-700">
            <CardContent className="pt-6">
              <div className="grid md:grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="font-medium mb-1">What's a Buyer Category?</div>
                  <p className="text-muted-foreground text-xs">
                    A group of potential acquirers with similar intent and strategic rationale.
                    They would find your company valuable for similar reasons and approach deals similarly.
                  </p>
                </div>
                <div>
                  <div className="font-medium mb-1">Fit Score</div>
                  <p className="text-muted-foreground text-xs">
                    A 0-100 measure of how well your company matches this buyer type's acquisition criteria.
                    Higher scores mean more natural fit, not necessarily better outcomes.
                  </p>
                </div>
                <div>
                  <div className="font-medium mb-1">Strengths & Gaps</div>
                  <p className="text-muted-foreground text-xs">
                    What makes you attractive to this buyer type, and what questions they'll likely raise.
                    Gaps aren't dealbreakers—they're negotiation points.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {/* Buyer Categories */}
          <div className="space-y-4">
            {categories.map((category, index) => {
              const isExpanded = expandedCategory === category.id;

              return (
                <Card
                  key={category.id}
                  className={`transition-all cursor-pointer ${
                    isExpanded ? "ring-2 ring-primary" : "hover:border-muted-foreground/50"
                  }`}
                  onClick={() => setExpandedCategory(isExpanded ? null : category.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground font-mono">
                            #{index + 1}
                          </span>
                          <CardTitle className="text-lg">{category.name}</CardTitle>
                        </div>
                        <CardDescription className="mt-1">
                          {category.description}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <div className={`text-2xl font-bold ${getFitScoreColor(category.fitScore)}`}>
                          {category.fitScore}
                        </div>
                        <div className="text-xs text-muted-foreground">Fit Score</div>
                      </div>
                    </div>

                    {/* Fit bar */}
                    <div className="mt-3 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full ${getFitScoreBg(category.fitScore)} transition-all`}
                        style={{ width: `${category.fitScore}%` }}
                      />
                    </div>
                  </CardHeader>

                  {isExpanded && (
                    <CardContent className="pt-0 space-y-6">
                      {/* Fit Reasoning */}
                      <div className="p-4 bg-muted/50 rounded-lg">
                        <div className="text-sm font-medium mb-2">Why This Fit Score</div>
                        <p className="text-sm text-muted-foreground">
                          {category.fitReasoning}
                        </p>
                      </div>

                      {/* Strengths & Gaps */}
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <div className="text-sm font-medium mb-2 text-green-700 dark:text-green-300">
                            Strengths
                          </div>
                          <ul className="space-y-1">
                            {category.strengths.map((strength, i) => (
                              <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                                <span className="text-green-500 mt-1">+</span>
                                {strength}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="text-sm font-medium mb-2 text-amber-700 dark:text-amber-300">
                            Gaps to Address
                          </div>
                          <ul className="space-y-1">
                            {category.gaps.map((gap, i) => (
                              <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                                <span className="text-amber-500 mt-1">-</span>
                                {gap}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Example Buyers */}
                      <div>
                        <div className="text-sm font-medium mb-2">Example Buyer Types</div>
                        <div className="grid gap-2">
                          {category.exampleBuyers.map((buyer, i) => (
                            <div
                              key={i}
                              className="p-3 bg-muted/30 rounded-lg text-sm"
                            >
                              <div className="font-medium">{buyer.name}</div>
                              <div className="text-muted-foreground text-xs mt-0.5">
                                {buyer.rationale}
                              </div>
                              {buyer.maActivity && (
                                <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                                  {buyer.maActivity}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Deep Dive CTA */}
                      <div className="flex justify-end pt-2 border-t">
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/universe/${category.id}`);
                          }}
                        >
                          Explore This Path
                        </Button>
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Navigation */}
          <Card className="border-2 border-primary/20 bg-gradient-to-b from-background to-muted/20">
            <CardContent className="pt-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Explore at least one buyer category to understand the path before generating your memo.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => router.push("/rationale")}
                  >
                    Back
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
