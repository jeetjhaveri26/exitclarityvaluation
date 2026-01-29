"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface Archetype {
  id: string;
  name: string;
  description: string | null;
  relevance: string | null;
  isSelected: boolean;
}

interface ArchetypeSelectorProps {
  sessionId: string;
  archetypes: Archetype[];
}

export function ArchetypeSelector({ sessionId, archetypes: initialArchetypes }: ArchetypeSelectorProps) {
  const router = useRouter();
  const [archetypes, setArchetypes] = useState(initialArchetypes);
  const [isProcessing, setIsProcessing] = useState(false);

  const toggleArchetype = async (id: string) => {
    const updated = archetypes.map((a) =>
      a.id === id ? { ...a, isSelected: !a.isSelected } : a
    );
    setArchetypes(updated);

    // Save selection
    await fetch(`/api/archetypes/${id}/toggle`, {
      method: "POST",
    });
  };

  const handleContinue = async () => {
    setIsProcessing(true);
    
    try {
      // Generate theses for selected archetypes
      const response = await fetch(`/api/intake/generate-theses/${sessionId}`, {
        method: "POST",
      });

      if (response.ok) {
        router.push(`/theses/${sessionId}`);
      }
    } catch (error) {
      console.error("Error generating theses:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const selectedCount = archetypes.filter((a) => a.isSelected).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4">
        {archetypes.map((archetype) => (
          <Card
            key={archetype.id}
            className={`cursor-pointer transition-all ${
              archetype.isSelected
                ? "border-primary bg-primary/5"
                : "hover:border-muted-foreground/50"
            }`}
            onClick={() => toggleArchetype(archetype.id)}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="flex items-center gap-2">
                    <div
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                        archetype.isSelected
                          ? "bg-primary border-primary"
                          : "border-muted-foreground"
                      }`}
                    >
                      {archetype.isSelected && (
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
                    </div>
                    {archetype.name}
                  </CardTitle>
                  {archetype.description && (
                    <CardDescription className="mt-2">
                      {archetype.description}
                    </CardDescription>
                  )}
                </div>
              </div>
            </CardHeader>
            {archetype.relevance && (
              <CardContent>
                <p className="text-sm">
                  <span className="font-medium">Why this matters: </span>
                  {archetype.relevance}
                </p>
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      <div className="flex justify-between items-center pt-4">
        <p className="text-sm text-muted-foreground">
          {selectedCount} archetype{selectedCount !== 1 ? "s" : ""} selected
        </p>
        <Button
          size="lg"
          onClick={handleContinue}
          disabled={selectedCount === 0 || isProcessing}
        >
          {isProcessing ? "Generating Theses..." : "Continue to Theses"}
        </Button>
      </div>
    </div>
  );
}
