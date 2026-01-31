"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import {
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Users,
  Building2,
  Sparkles,
} from "lucide-react";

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

function getFitScoreLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

export default function UniversePage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<UniverseData | null>(null);

  useEffect(() => {
    fetchUniverse();
  }, []);

  const fetchUniverse = async () => {
    try {
      const response = await fetch("/api/universe");
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 401) {
        // Session expired - redirect to sign in
        router.push("/auth/signin");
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
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-6 w-6 text-muted-foreground" />
                <h2 className="text-2xl font-semibold">
                  Buyer Universe
                </h2>
              </div>
              <p className="text-muted-foreground mt-1">
                {categories.length} buyer categories identified for {data?.companyName}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/memo")}
            >
              Skip to Memo
            </Button>
          </div>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {/* Quick Stats - Monochrome */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-4 pb-3">
                <div className="text-2xl font-semibold">
                  {categories.filter(c => c.fitScore >= 80).length}
                </div>
                <div className="text-xs text-muted-foreground">Strong Fit (80+)</div>
              </CardContent>
            </Card>
            <Card className="bg-muted/30">
              <CardContent className="pt-4 pb-3">
                <div className="text-2xl font-semibold">
                  {categories.filter(c => c.fitScore >= 60 && c.fitScore < 80).length}
                </div>
                <div className="text-xs text-muted-foreground">Good Fit (60-79)</div>
              </CardContent>
            </Card>
            <Card className="bg-muted/50">
              <CardContent className="pt-4 pb-3">
                <div className="text-2xl font-semibold text-muted-foreground">
                  {categories.filter(c => c.fitScore < 60).length}
                </div>
                <div className="text-xs text-muted-foreground">Exploratory (&lt;60)</div>
              </CardContent>
            </Card>
          </div>

          {/* Buyer Category Cards */}
          <div className="space-y-4">
            {categories.map((category, index) => (
              <Card
                key={category.id}
                className={`hover:border-primary/50 transition-colors cursor-pointer group ${
                  category.fitScore >= 80 ? "border-l-4 border-l-indigo-400" : ""
                }`}
                onClick={() => router.push(`/universe/${category.id}`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    {/* Rank Badge */}
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-mono text-muted-foreground">
                      {index + 1}
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 min-w-0">
                      {/* Header Row */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-base group-hover:text-primary transition-colors">
                            {category.name}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            {category.description}
                          </p>
                        </div>

                        {/* Fit Score - Plain number with border */}
                        <div className="flex-shrink-0 text-right">
                          <div className="w-12 h-12 rounded-full border-2 border-muted flex items-center justify-center">
                            <span className="text-lg font-semibold">{category.fitScore}</span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {getFitScoreLabel(category.fitScore)}
                          </div>
                        </div>
                      </div>

                      {/* Strengths & Gaps - Full text display */}
                      <div className="mt-3 space-y-1.5">
                        {/* Top Strength */}
                        <div className="flex items-start gap-2 text-sm">
                          <TrendingUp className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                          <span className="text-muted-foreground">{category.strengths[0]}</span>
                        </div>

                        {/* Top Gap */}
                        {category.gaps[0] && (
                          <div className="flex items-start gap-2 text-sm">
                            <TrendingDown className="h-3.5 w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                            <span className="text-muted-foreground">{category.gaps[0]}</span>
                          </div>
                        )}
                      </div>

                      {/* Example Buyers Preview */}
                      <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5" />
                        <span>
                          Examples: {category.exampleBuyers.slice(0, 3).map(b => b.name).join(', ')}
                        </span>
                      </div>
                    </div>

                    {/* Arrow */}
                    <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 mt-2" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Navigation Footer */}
          <Card className="border-2 border-muted">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Click any category above to explore deal structure, preparation roadmap, and buyer-specific coaching.
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/rationale")}
                  >
                    Back
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => router.push("/memo")}
                  >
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
