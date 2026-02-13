"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import {
  Clock,
  Target,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  Sparkles,
} from "lucide-react";

interface PrepItem {
  buyerCategory: string;
  improve: string;
  action: string;
  whyItMatters: string;
  targetGood: string | null;
  targetMinimumViable: string | null;
  currentState: string | null;
  type: string;
  priority: string;
  timeline: string;
  whatToBuild: string | null;
  mentorTip: string | null;
}

interface CategoryPrep {
  id: string;
  name: string;
  fitScore: number;
  prepItems: PrepItem[];
}

interface PrepData {
  companyName: string;
  categories: CategoryPrep[];
  hasData: boolean;
}

function getTypeBadgeStyle(type: string): string {
  switch (type) {
    case "Gap":
      return "bg-red-100 text-red-800 border-red-200";
    case "Strength":
      return "bg-green-100 text-green-800 border-green-200";
    case "Table Stakes":
      return "bg-gray-100 text-gray-700 border-gray-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function PrepRoadmapPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PrepData | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedItem, setExpandedItem] = useState<number | null>(null);

  useEffect(() => {
    fetchPrep();
  }, []);

  const fetchPrep = async () => {
    try {
      const response = await fetch("/api/prep");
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
        setError(result.error || "Failed to load prep roadmap");
      }
    } catch {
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
          <p className="text-muted-foreground">Loading preparation roadmap...</p>
        </div>
      </div>
    );
  }

  const activeCategory = data?.categories.find((c) => c.id === selectedCategory);
  const prepItems = activeCategory?.prepItems || [];
  const sortedItems = [...prepItems].sort((a, b) => {
    const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return (priorityOrder[a.priority.toLowerCase()] || 2) - (priorityOrder[b.priority.toLowerCase()] || 2);
  });

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        showBackButton
        backUrl="/universe"
        backLabel="Back to Buyer Categories"
      />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-5 w-5 text-muted-foreground" />
              <h2 className="text-xl sm:text-2xl font-semibold">Prep Roadmap</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Preparation actions by buyer category for {data?.companyName}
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
                  No prep data available yet. Click into a buyer category to generate the deep dive analysis first.
                </p>
                <Button className="mt-4" onClick={() => router.push("/universe")}>
                  Go to Buyer Categories
                </Button>
              </CardContent>
            </Card>
          )}

          {data?.hasData && (
            <>
              {/* Category Filter Tabs */}
              <div className="flex flex-wrap gap-2">
                {data.categories.map((cat) => (
                  <Button
                    key={cat.id}
                    variant={selectedCategory === cat.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setExpandedItem(null);
                    }}
                  >
                    {cat.name}
                    <span className="ml-2 text-xs opacity-70">{cat.fitScore}</span>
                  </Button>
                ))}
              </div>

              {/* Prep Items */}
              <div className="space-y-3">
                {sortedItems.map((item, i) => {
                  const isExpanded = expandedItem === i;
                  const hasDetails = item.whatToBuild || item.mentorTip || item.targetGood;

                  return (
                    <Card
                      key={i}
                      className={`transition-all ${hasDetails ? "cursor-pointer hover:border-primary/50" : ""}`}
                      onClick={() => hasDetails && setExpandedItem(isExpanded ? null : i)}
                    >
                      <CardContent className="p-4">
                        {/* Header Row */}
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <Badge
                            variant="outline"
                            className={`text-xs ${item.priority.toLowerCase() === "high" ? "border-red-300 text-red-700" : ""}`}
                          >
                            {item.priority.toUpperCase()}
                          </Badge>
                          <Badge variant="outline" className={`text-xs ${getTypeBadgeStyle(item.type)}`}>
                            {item.type}
                          </Badge>
                          {item.timeline && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {item.timeline}
                            </span>
                          )}
                        </div>

                        {/* Improve title */}
                        <div className="font-semibold text-sm mb-1">{item.improve || item.action}</div>

                        {/* Why It Matters */}
                        {item.whyItMatters && (
                          <p className={`text-xs text-muted-foreground ${isExpanded ? "" : "line-clamp-2"}`}>
                            {item.whyItMatters}
                          </p>
                        )}

                        {/* Targets */}
                        {(item.targetGood || item.targetMinimumViable || item.currentState) && (
                          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {item.targetGood && (
                              <div className="p-2 bg-green-50 rounded-md border border-green-100">
                                <div className="text-[10px] font-semibold text-green-700 uppercase mb-0.5">
                                  Target (Good)
                                </div>
                                <div className="text-xs text-green-900">{item.targetGood}</div>
                              </div>
                            )}
                            {item.targetMinimumViable && (
                              <div className="p-2 bg-amber-50 rounded-md border border-amber-100">
                                <div className="text-[10px] font-semibold text-amber-700 uppercase mb-0.5">
                                  Minimum Viable
                                </div>
                                <div className="text-xs text-amber-900">{item.targetMinimumViable}</div>
                              </div>
                            )}
                            {item.currentState && (
                              <div className="p-2 bg-muted/50 rounded-md border">
                                <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-0.5">
                                  Current State
                                </div>
                                <div className="text-xs">{item.currentState}</div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Expanded Details */}
                        {isExpanded && (
                          <div className="mt-4 space-y-3">
                            {item.whatToBuild && (
                              <div className="p-3 bg-muted/30 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                  <Lightbulb className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-sm font-semibold">What to Build</span>
                                </div>
                                <p className="text-xs text-muted-foreground">{item.whatToBuild}</p>
                              </div>
                            )}
                            {item.mentorTip && (
                              <div className="p-3 bg-muted/50 rounded-lg border">
                                <div className="flex items-center gap-2 mb-1">
                                  <Sparkles className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-sm font-semibold">Mentor Tip</span>
                                </div>
                                <p className="text-xs text-muted-foreground">{item.mentorTip}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Expand hint */}
                        {hasDetails && !isExpanded && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            Tap for details
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {sortedItems.length === 0 && (
                <Card>
                  <CardContent className="p-6 text-center text-muted-foreground">
                    No prep items for this category yet. Click into the category in Buyer Universe to generate the analysis.
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* Navigation Footer */}
          <Card className="border-2 border-muted">
            <CardContent className="p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs sm:text-sm text-muted-foreground">
                  Preparation actions are tailored per buyer category based on what each buyer type evaluates.
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="default" className="flex-1 sm:flex-none sm:h-9" onClick={() => router.push("/universe")}>
                    Buyer Categories
                  </Button>
                  <Button variant="outline" size="default" className="flex-1 sm:flex-none sm:h-9" onClick={() => router.push("/deal-structure")}>
                    Deal Structure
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
