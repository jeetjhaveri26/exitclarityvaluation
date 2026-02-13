"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { useCompany } from "@/components/providers/company-provider";
import {
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Users,
  Building2,
  Sparkles,
  ClipboardCheck,
  Scale,
  FileText,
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
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<UniverseData | null>(null);

  useEffect(() => {
    fetchUniverse();
  }, [selectedCompany?.id]);

  const fetchUniverse = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/universe${params}`);
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 401) {
        // Session expired - redirect to sign in
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/intake"); // No data found - go back to intake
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
      <AppHeader stepLabel="Buyer Categories" />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground" />
                <h2 className="text-xl sm:text-2xl font-semibold">
                  Buyer Universe
                </h2>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground mt-1">
                {categories.length} buyer categories identified for {data?.companyName}
              </p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={() => router.push("/prep")}
              >
                <ClipboardCheck className="h-4 w-4 mr-1.5" />
                Compare Prep
              </Button>
              <Button
                variant="outline"
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={() => router.push("/deal-structure")}
              >
                <Scale className="h-4 w-4 mr-1.5" />
                Compare Deals
              </Button>
            </div>
          </div>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {/* Quick Stats - Monochrome */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <Card>
              <CardContent className="p-3 sm:pt-4 sm:pb-3">
                <div className="text-xl sm:text-2xl font-semibold">
                  {categories.filter(c => c.fitScore >= 80).length}
                </div>
                <div className="text-[10px] sm:text-xs text-muted-foreground">Strong Fit (80+)</div>
              </CardContent>
            </Card>
            <Card className="bg-muted/30">
              <CardContent className="p-3 sm:pt-4 sm:pb-3">
                <div className="text-xl sm:text-2xl font-semibold">
                  {categories.filter(c => c.fitScore >= 60 && c.fitScore < 80).length}
                </div>
                <div className="text-[10px] sm:text-xs text-muted-foreground">Good Fit (60-79)</div>
              </CardContent>
            </Card>
            <Card className="bg-muted/50">
              <CardContent className="p-3 sm:pt-4 sm:pb-3">
                <div className="text-xl sm:text-2xl font-semibold text-muted-foreground">
                  {categories.filter(c => c.fitScore < 60).length}
                </div>
                <div className="text-[10px] sm:text-xs text-muted-foreground">Exploratory (&lt;60)</div>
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
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-start gap-2 sm:gap-4">
                    {/* Rank Badge */}
                    <div className="flex-shrink-0 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-muted flex items-center justify-center text-xs sm:text-sm font-mono text-muted-foreground">
                      {index + 1}
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 min-w-0">
                      {/* Header Row */}
                      <div className="flex items-start justify-between gap-2 sm:gap-4">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm sm:text-base group-hover:text-primary transition-colors">
                            {category.name}
                          </h3>
                          <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2 sm:line-clamp-none">
                            {category.description}
                          </p>
                        </div>

                        {/* Fit Score - Plain number with border */}
                        <div className="flex-shrink-0 text-right">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-muted flex items-center justify-center">
                            <span className="text-base sm:text-lg font-semibold">{category.fitScore}</span>
                          </div>
                          <div className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                            {getFitScoreLabel(category.fitScore)}
                          </div>
                        </div>
                      </div>

                      {/* Strengths & Gaps - Full text display */}
                      <div className="mt-2 sm:mt-3 space-y-1 sm:space-y-1.5">
                        {/* Top Strength */}
                        <div className="flex items-start gap-2 text-xs sm:text-sm">
                          <TrendingUp className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                          <span className="text-muted-foreground line-clamp-1 sm:line-clamp-none">{category.strengths[0]}</span>
                        </div>

                        {/* Top Gap */}
                        {category.gaps[0] && (
                          <div className="flex items-start gap-2 text-xs sm:text-sm">
                            <TrendingDown className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                            <span className="text-muted-foreground line-clamp-1 sm:line-clamp-none">{category.gaps[0]}</span>
                          </div>
                        )}
                      </div>

                      {/* Example Buyers Preview */}
                      <div className="hidden sm:flex items-center gap-2 mt-3 text-xs text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5" />
                        <span>
                          Examples: {category.exampleBuyers.slice(0, 3).map(b => b.name).join(', ')}
                        </span>
                      </div>

                      {/* Per-category action hints */}
                      <div className="flex items-center gap-3 mt-3 text-[10px] sm:text-xs text-muted-foreground/70">
                        <span className="flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          Deep Dive
                        </span>
                        <span className="flex items-center gap-1">
                          <ClipboardCheck className="h-3 w-3" />
                          Prep Roadmap
                        </span>
                        <span className="flex items-center gap-1">
                          <Scale className="h-3 w-3" />
                          Deal Structure
                        </span>
                      </div>
                    </div>

                    {/* Arrow */}
                    <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 mt-1 sm:mt-2" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Navigation Footer */}
          <Card className="border-2 border-muted">
            <CardContent className="p-4 sm:pt-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start sm:items-center gap-2">
                  <Sparkles className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5 sm:mt-0" />
                  <span className="text-xs sm:text-sm text-muted-foreground">
                    Click any category for its deep dive, prep roadmap, and deal structure. Or compare all paths in the Decision Memo.
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="default"
                    className="flex-1 sm:flex-none sm:h-9"
                    onClick={() => router.push("/intake")}
                  >
                    Edit Intake
                  </Button>
                  <Button
                    size="default"
                    className="flex-1 sm:flex-none sm:h-9"
                    onClick={() => router.push("/memo")}
                  >
                    <FileText className="h-4 w-4 mr-1.5" />
                    Decision Memo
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
