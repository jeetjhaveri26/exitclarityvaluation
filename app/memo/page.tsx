"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { MarkdownRenderer } from "@/components/markdown-renderer";

interface BuyerCategorySummary {
  name: string;
  fitScore: number;
  keyStrengths: string[];
}

interface MemoData {
  companyName: string;
  generatedAt: string;
  narrativeText: string;
  buyerSummary: BuyerCategorySummary[];
  guidanceText: string;
}

export default function MemoPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [memo, setMemo] = useState<MemoData | null>(null);

  useEffect(() => {
    fetchMemo();
  }, []);

  const fetchMemo = async () => {
    try {
      const response = await fetch("/api/memo");
      const data = await response.json();

      if (response.ok && data.memo) {
        setMemo(data.memo);
      } else if (response.status === 404 && data.needsGeneration) {
        // Memo doesn't exist yet, generate it
        await generateMemo();
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(data.error || "Failed to load memo");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const generateMemo = async () => {
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch("/api/memo/generate", {
        method: "POST",
      });

      const data = await response.json();

      if (response.ok && data.memo) {
        setMemo(data.memo);
      } else {
        setError(data.error || "Failed to generate memo");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    setIsLoading(true);
    await generateMemo();
    setIsLoading(false);
  };

  if (isLoading || isGenerating) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">
            {isGenerating ? "Generating your M&A narrative memo..." : "Loading memo..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader stepLabel="Step 4 of 4: Your M&A Memo" />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold">
                M&A Narrative Memo
              </h2>
              <p className="text-muted-foreground mt-1">
                {memo?.companyName} | Generated {memo?.generatedAt ? new Date(memo.generatedAt).toLocaleDateString() : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleRegenerate}>
                Regenerate
              </Button>
            </div>
          </div>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {/* Main Narrative */}
          <Card>
            <CardHeader>
              <CardTitle>The Acquisition Story</CardTitle>
              <CardDescription>
                Your narrative for conversations with potential acquirers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MarkdownRenderer content={memo?.narrativeText || ""} />
            </CardContent>
          </Card>

          {/* Buyer Universe Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Buyer Universe Summary</CardTitle>
              <CardDescription>
                Quick reference for your most likely buyer categories
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {memo?.buyerSummary?.map((category, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between p-4 bg-muted/30 rounded-lg"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{category.name}</span>
                        <span className={`text-sm font-bold ${
                          category.fitScore >= 80 ? "text-green-600" :
                          category.fitScore >= 60 ? "text-blue-600" :
                          "text-amber-600"
                        }`}>
                          {category.fitScore}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {category.keyStrengths?.slice(0, 3).map((strength, j) => (
                          <span
                            key={j}
                            className="px-2 py-0.5 text-xs bg-primary/10 text-primary rounded"
                          >
                            {strength}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push("/universe")}
                    >
                      View Details
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Preparation Guidance */}
          {memo?.guidanceText && (
            <Card className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950 dark:to-orange-950 border-amber-200 dark:border-amber-800">
              <CardHeader>
                <CardTitle className="text-lg">Preparation Guidance</CardTitle>
                <CardDescription>
                  Recommended next steps based on your situation
                </CardDescription>
              </CardHeader>
              <CardContent>
              <MarkdownRenderer content={memo.guidanceText} />
            </CardContent>
            </Card>
          )}

          {/* Navigation */}
          <Card className="border-2 border-primary/20 bg-gradient-to-b from-background to-muted/20">
            <CardContent className="pt-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">This memo is your starting point</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Review it with advisors before engaging buyers
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => router.push("/universe")}
                  >
                    Back to Universe
                  </Button>
                  <Button onClick={() => router.push("/intake")}>
                    Start Over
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
