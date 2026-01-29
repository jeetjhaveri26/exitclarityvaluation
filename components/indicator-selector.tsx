"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface Milestone {
  id: string;
  title: string;
  description: string;
  timeline: string | null;
  isSelected: boolean;
}

interface Indicator {
  id: string;
  name: string;
  description: string;
  category: string | null;
  isSelected: boolean;
  milestones: Milestone[];
}

interface IndicatorSelectorProps {
  sessionId: string;
  indicators: Indicator[];
}

export function IndicatorSelector({ sessionId, indicators: initialIndicators }: IndicatorSelectorProps) {
  const router = useRouter();
  const [indicators, setIndicators] = useState(initialIndicators);
  const [isGenerating, setIsGenerating] = useState(false);

  const toggleIndicator = async (id: string) => {
    const updated = indicators.map((i) =>
      i.id === id ? { ...i, isSelected: !i.isSelected } : i
    );
    setIndicators(updated);

    await fetch(`/api/indicators/${id}/toggle`, {
      method: "POST",
    });
  };

  const toggleMilestone = async (indicatorId: string, milestoneId: string) => {
    const updated = indicators.map((i) =>
      i.id === indicatorId
        ? {
            ...i,
            milestones: i.milestones.map((m) =>
              m.id === milestoneId ? { ...m, isSelected: !m.isSelected } : m
            ),
          }
        : i
    );
    setIndicators(updated);

    await fetch(`/api/milestones/${milestoneId}/toggle`, {
      method: "POST",
    });
  };

  const handleGenerateMemo = async () => {
    setIsGenerating(true);
    
    try {
      const response = await fetch(`/api/memo/${sessionId}/generate`, {
        method: "POST",
      });

      if (response.ok) {
        router.push(`/memo/${sessionId}`);
      }
    } catch (error) {
      console.error("Error generating memo:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const selectedIndicatorCount = indicators.filter((i) => i.isSelected).length;
  const selectedMilestoneCount = indicators.reduce(
    (acc, i) => acc + i.milestones.filter((m) => m.isSelected).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {indicators.map((indicator) => (
          <Card
            key={indicator.id}
            className={`${
              indicator.isSelected ? "border-primary" : ""
            }`}
          >
            <CardHeader>
              <div className="flex items-start gap-4">
                <button
                  onClick={() => toggleIndicator(indicator.id)}
                  className={`mt-1 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                    indicator.isSelected
                      ? "bg-primary border-primary"
                      : "border-muted-foreground"
                  }`}
                >
                  {indicator.isSelected && (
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
                
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">{indicator.name}</CardTitle>
                      {indicator.category && (
                        <span className="text-xs text-muted-foreground">
                          {indicator.category}
                        </span>
                      )}
                    </div>
                  </div>
                  <CardDescription className="mt-2">
                    {indicator.description}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            
            {indicator.milestones.length > 0 && (
              <CardContent>
                <div className="space-y-3">
                  <p className="text-sm font-medium">Milestones:</p>
                  {indicator.milestones.map((milestone) => (
                    <div
                      key={milestone.id}
                      className="flex items-start gap-3 pl-4 border-l-2 border-muted"
                    >
                      <button
                        onClick={() => toggleMilestone(indicator.id, milestone.id)}
                        className={`mt-1 w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          milestone.isSelected
                            ? "bg-primary border-primary"
                            : "border-muted-foreground"
                        }`}
                      >
                        {milestone.isSelected && (
                          <svg
                            className="w-2.5 h-2.5 text-white"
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
                      <div className="flex-1">
                        <p className="text-sm font-medium">{milestone.title}</p>
                        {milestone.description !== milestone.title && (
                          <p className="text-sm text-muted-foreground">
                            {milestone.description}
                          </p>
                        )}
                        {milestone.timeline && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {milestone.timeline}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      <div className="flex justify-between items-center pt-4">
        <div className="text-sm text-muted-foreground">
          <p>
            {selectedIndicatorCount} indicator{selectedIndicatorCount !== 1 ? "s" : ""} selected
          </p>
          <p>
            {selectedMilestoneCount} milestone{selectedMilestoneCount !== 1 ? "s" : ""} selected
          </p>
        </div>
        <Button
          size="lg"
          onClick={handleGenerateMemo}
          disabled={selectedIndicatorCount === 0 || isGenerating}
        >
          {isGenerating ? "Generating Memo..." : "Generate Memo"}
        </Button>
      </div>
    </div>
  );
}
