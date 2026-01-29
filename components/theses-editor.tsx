"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

interface Thesis {
  id: string;
  thesisText: string;
  buyerRationale: string | null;
  proofPoints: string | null;
  isSelected: boolean;
  archetypeSelection: {
    archetypeId: string;
    role: string;
  };
}

interface ThesesEditorProps {
  sessionId: string;
  theses: Thesis[];
}

export function ThesesEditor({ sessionId, theses: initialTheses }: ThesesEditorProps) {
  const router = useRouter();
  const [theses, setTheses] = useState(initialTheses);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateThesis = async (id: string, field: string, value: string) => {
    const updated = theses.map((t) =>
      t.id === id ? { ...t, [field]: value } : t
    );
    setTheses(updated);

    // Debounced save
    await fetch(`/api/theses/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ [field]: value }),
    });
  };

  const toggleThesis = async (id: string) => {
    const updated = theses.map((t) =>
      t.id === id ? { ...t, isSelected: !t.isSelected } : t
    );
    setTheses(updated);

    await fetch(`/api/theses/${id}/toggle`, {
      method: "POST",
    });
  };

  const handleContinue = async () => {
    const selectedCount = theses.filter((t) => t.isSelected).length;
    if (selectedCount === 0) {
      setError("Please select at least one thesis to continue.");
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Generate indicators and milestones
      const response = await fetch(`/api/sessions/${sessionId}/generate-indicators`, {
        method: "POST",
      });

      if (response.ok) {
        router.push(`/indicators/${sessionId}`);
      } else {
        const data = await response.json();
        setError(data.error || "Failed to generate indicators. Please try again.");
        console.error("Error generating indicators:", data);
      }
    } catch (error) {
      setError("Network error. Please check your connection and try again.");
      console.error("Error generating indicators:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const groupedTheses = theses.reduce((acc, thesis) => {
    const archetypeKey = `${thesis.archetypeSelection.archetypeId} (${thesis.archetypeSelection.role})`;
    if (!acc[archetypeKey]) {
      acc[archetypeKey] = [];
    }
    acc[archetypeKey].push(thesis);
    return acc;
  }, {} as Record<string, Thesis[]>);

  const selectedCount = theses.filter((t) => t.isSelected).length;

  return (
    <div className="space-y-6">
      {Object.entries(groupedTheses).map(([archetypeName, archetypeTheses]) => (
        <div key={archetypeName} className="space-y-4">
          <h3 className="text-xl font-semibold">{archetypeName}</h3>
          
          {archetypeTheses.map((thesis) => (
            <Card
              key={thesis.id}
              className={`${
                thesis.isSelected
                  ? "border-primary"
                  : "opacity-60"
              }`}
            >
              <CardHeader>
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => toggleThesis(thesis.id)}
                    className={`mt-1 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                      thesis.isSelected
                        ? "bg-primary border-primary"
                        : "border-muted-foreground"
                    }`}
                  >
                    {thesis.isSelected && (
                      <svg
                        className="w-3 h-3 text-white"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                  
                  <div className="flex-1 space-y-4">
                    <div>
                      <Label>Thesis</Label>
                      {editingId === thesis.id + "-thesis" ? (
                        <Textarea
                          value={thesis.thesisText}
                          onChange={(e) =>
                            updateThesis(thesis.id, "thesisText", e.target.value)
                          }
                          onBlur={() => setEditingId(null)}
                          className="mt-1"
                          autoFocus
                        />
                      ) : (
                        <p
                          onClick={() => setEditingId(thesis.id + "-thesis")}
                          className="mt-1 cursor-pointer hover:bg-muted/50 p-2 rounded"
                        >
                          {thesis.thesisText}
                        </p>
                      )}
                    </div>

                    {thesis.buyerRationale && (
                      <div>
                        <Label className="text-sm text-muted-foreground">
                          Why Buyers Care
                        </Label>
                        {editingId === thesis.id + "-rationale" ? (
                          <Textarea
                            value={thesis.buyerRationale}
                            onChange={(e) =>
                              updateThesis(thesis.id, "buyerRationale", e.target.value)
                            }
                            onBlur={() => setEditingId(null)}
                            className="mt-1"
                            autoFocus
                          />
                        ) : (
                          <p
                            onClick={() => setEditingId(thesis.id + "-rationale")}
                            className="mt-1 text-sm cursor-pointer hover:bg-muted/50 p-2 rounded"
                          >
                            {thesis.buyerRationale}
                          </p>
                        )}
                      </div>
                    )}

                    {thesis.proofPoints && (
                      <div>
                        <Label className="text-sm text-muted-foreground">
                          Proof Points
                        </Label>
                        {editingId === thesis.id + "-proofpoints" ? (
                          <Textarea
                            value={thesis.proofPoints}
                            onChange={(e) =>
                              updateThesis(thesis.id, "proofPoints", e.target.value)
                            }
                            onBlur={() => setEditingId(null)}
                            className="mt-1"
                            autoFocus
                          />
                        ) : (
                          <p
                            onClick={() => setEditingId(thesis.id + "-proofpoints")}
                            className="mt-1 text-sm cursor-pointer hover:bg-muted/50 p-2 rounded"
                          >
                            {thesis.proofPoints}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      ))}

      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
          {error}
        </div>
      )}

      <div className="flex justify-between items-center pt-4">
        <p className="text-sm text-muted-foreground">
          {selectedCount} thes{selectedCount !== 1 ? "es" : "is"} selected
        </p>
        <Button
          size="lg"
          onClick={handleContinue}
          disabled={selectedCount === 0 || isProcessing}
        >
          {isProcessing ? "Generating Indicators..." : "Continue to Indicators"}
        </Button>
      </div>
    </div>
  );
}
