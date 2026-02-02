"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { AppHeader } from "@/components/app-header";
import { MarkdownRenderer } from "@/components/markdown-renderer";

interface StructuredRationale {
  description: string;
  highlights: string[];
  blocker: string;
  unlock: string;
  fullText?: string;
}

interface RationaleData {
  id: string;
  companyName: string;
  structured: StructuredRationale;
  isConfirmed: boolean;
  userEdits: string | null;
}

export default function RationalePage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rationale, setRationale] = useState<RationaleData | null>(null);
  const [editedRationale, setEditedRationale] = useState("");

  useEffect(() => {
    fetchRationale();
  }, []);

  const fetchRationale = async () => {
    try {
      const response = await fetch("/api/rationale");
      const data = await response.json();

      if (response.ok && data.rationale) {
        setRationale(data.rationale);
        setEditedRationale(data.rationale.structured?.fullText || "");
      } else if (response.status === 404) {
        router.push("/intake");
      } else {
        setError(data.error || "Failed to load rationale");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = async () => {
    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch("/api/rationale/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmed: true,
          userEdits: isEditing ? editedRationale : null,
        }),
      });

      if (response.ok) {
        router.push("/universe");
      } else {
        const data = await response.json();
        setError(data.error || "Failed to confirm rationale");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveEdits = async () => {
    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch("/api/rationale/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmed: false,
          userEdits: editedRationale,
        }),
      });

      if (response.ok) {
        setIsEditing(false);
        setRationale(prev => prev ? { ...prev, userEdits: editedRationale } : null);
      } else {
        const data = await response.json();
        setError(data.error || "Failed to save edits");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Loading company summary...</p>
        </div>
      </div>
    );
  }

  const structured = rationale?.structured;

  // Filter out empty highlights
  const validHighlights = (structured?.highlights || []).filter(h =>
    h && h.trim() && !h.includes("$ ") && h.length > 5
  );

  return (
    <div className="min-h-screen bg-background">
      <AppHeader stepLabel="Step 2 of 4: Company Summary" />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Page Title */}
          <div className="text-center mb-6 sm:mb-8">
            <h2 className="text-xl sm:text-2xl font-semibold">
              {rationale?.companyName || "Your Company"}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground mt-2">
              Review your company summary before we identify potential buyers
            </p>
          </div>

          {/* Error display */}
          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {isEditing ? (
            /* Edit Mode */
            <Card>
              <CardHeader>
                <CardTitle>Edit Company Summary</CardTitle>
                <CardDescription>
                  Refine the description, highlights, or positioning
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  value={editedRationale}
                  onChange={(e) => setEditedRationale(e.target.value)}
                  className="min-h-[250px] sm:min-h-[400px] text-sm font-mono"
                  placeholder="Edit your company summary..."
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => {
                      setIsEditing(false);
                      setEditedRationale(rationale?.structured?.fullText || "");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button className="w-full sm:w-auto" onClick={handleSaveEdits} disabled={isProcessing}>
                    {isProcessing ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            /* Display Mode */
            <>
              {/* Section 1: Company Description */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">What We Do</CardTitle>
                  <CardDescription>
                    The company in 2-3 sentences
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {structured?.description ? (
                    <p className="text-base leading-relaxed">
                      {structured.description}
                    </p>
                  ) : (
                    <p className="text-muted-foreground italic">
                      Complete intake to generate company description.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Section 2: Highlights */}
              {validHighlights.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">
                      Why It Matters
                    </CardTitle>
                    <CardDescription>
                      Key reasons this company is worth considering
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {validHighlights.map((point, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <span className="flex-shrink-0 text-muted-foreground mt-0.5">+</span>
                          <MarkdownRenderer content={point} className="flex-1" />
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Section 3: The Blocker */}
              {structured?.blocker && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">
                      The Constraint
                    </CardTitle>
                    <CardDescription>
                      What's holding the company back from reaching its potential
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base leading-relaxed">
                      {structured.blocker}
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Section 4: The Unlock */}
              {structured?.unlock && (
                <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/30">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">The Opportunity</CardTitle>
                    <CardDescription>
                      What the right partner would unlock
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base leading-relaxed">
                      {structured.unlock}
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Edit Button */}
              <div className="flex justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="text-muted-foreground"
                >
                  Edit summary
                </Button>
              </div>
            </>
          )}

          {/* Actions */}
          <Card className="border-2 border-primary/20 bg-gradient-to-b from-background to-muted/20">
            <CardContent className="p-4 sm:pt-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
                <div>
                  <p className="text-sm font-semibold">Does this look right?</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Next: See which buyer types would be interested
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 sm:flex-none"
                    onClick={() => router.push("/intake")}
                  >
                    Back to Intake
                  </Button>
                  <Button
                    size="lg"
                    className="flex-1 sm:flex-none"
                    onClick={handleConfirm}
                    disabled={isProcessing || isEditing}
                  >
                    {isProcessing ? "Processing..." : "Continue"}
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
