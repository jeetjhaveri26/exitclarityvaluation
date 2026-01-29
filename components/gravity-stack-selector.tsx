"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BUYER_ARCHETYPES, type BuyerArchetype, validateArchetypeSelection } from "@/lib/buyer-archetypes";

interface GravityStackSelectorProps {
  sessionId: string;
  initialDominant?: string | null;
  initialReinforcing?: string[];
  aiSuggestions?: {
    dominant: string;
    reinforcing: string[];
    reasoning: Record<string, string>;
  };
}

export function GravityStackSelector({
  sessionId,
  initialDominant = null,
  initialReinforcing = [],
  aiSuggestions
}: GravityStackSelectorProps) {
  const router = useRouter();
  const [dominant, setDominant] = useState<string | null>(initialDominant);
  const [reinforcing, setReinforcing] = useState<string[]>(initialReinforcing);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedArchetype, setExpandedArchetype] = useState<string | null>(null);

  const validation = validateArchetypeSelection(dominant, reinforcing);

  const handleDominantSelect = (archetypeId: string) => {
    if (dominant === archetypeId) {
      setDominant(null);
    } else {
      setDominant(archetypeId);
      // Remove from reinforcing if it was there
      setReinforcing(reinforcing.filter(id => id !== archetypeId));
    }
    setError(null);
  };

  const handleReinforcingToggle = (archetypeId: string) => {
    if (archetypeId === dominant) {
      setError("Cannot use the dominant archetype as reinforcing");
      return;
    }

    if (reinforcing.includes(archetypeId)) {
      setReinforcing(reinforcing.filter(id => id !== archetypeId));
    } else {
      if (reinforcing.length >= 3) {
        setError("Maximum 3 reinforcing archetypes allowed");
        return;
      }
      setReinforcing([...reinforcing, archetypeId]);
    }
    setError(null);
  };

  const handleContinue = async () => {
    if (!validation.valid) {
      setError(validation.error || "Invalid selection");
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch(`/api/archetypes/${sessionId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dominant,
          reinforcing
        })
      });

      if (response.ok) {
        router.push(`/qualifiers/${sessionId}`);
      } else {
        const data = await response.json();
        setError(data.error || "Failed to save selection");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const getDominantArchetype = () => BUYER_ARCHETYPES.find(a => a.id === dominant);
  const getReinforcingArchetypes = () => BUYER_ARCHETYPES.filter(a => reinforcing.includes(a.id));

  return (
    <div className="space-y-8">
      {/* Gravity Stack Visualization */}
      <Card className="border-2 border-primary/20 bg-gradient-to-b from-background to-muted/20">
        <CardHeader>
          <CardTitle>Your Gravity Stack</CardTitle>
          <CardDescription>
            Every deal needs ONE dominant archetype (why the buyer shows up) and can have 0-3 reinforcing archetypes (why the deal is especially attractive).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center space-y-4">
            {/* Qualifiers layer (preview) */}
            <div className="w-full p-3 bg-muted/30 rounded-lg border border-dashed text-center text-sm text-muted-foreground">
              Qualifiers (next step)
            </div>

            {/* Arrow */}
            <div className="text-2xl text-muted-foreground">↑</div>

            {/* Reinforcing layer */}
            <div className="w-full p-4 bg-blue-500/10 rounded-lg border border-blue-500/30">
              <div className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">
                Reinforcing Archetypes ({reinforcing.length}/3)
              </div>
              {reinforcing.length === 0 ? (
                <div className="text-sm text-muted-foreground italic">
                  Optional: Select archetypes that strengthen the deal
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {getReinforcingArchetypes().map(a => (
                    <span
                      key={a.id}
                      className="px-3 py-1 bg-blue-500/20 text-blue-700 dark:text-blue-300 rounded-full text-sm"
                    >
                      {a.shortName}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Arrow */}
            <div className="text-2xl text-muted-foreground">↑</div>

            {/* Dominant layer */}
            <div className={`w-full p-4 rounded-lg border-2 ${
              dominant
                ? "bg-green-500/10 border-green-500"
                : "bg-muted/30 border-dashed border-muted-foreground"
            }`}>
              <div className="text-sm font-medium text-green-700 dark:text-green-300 mb-2">
                Dominant Archetype (Required)
              </div>
              {dominant ? (
                <div className="font-semibold text-lg">
                  {getDominantArchetype()?.name}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground italic">
                  Select the primary reason a buyer would pursue this deal
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Suggestions Banner */}
      {aiSuggestions && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <span className="text-2xl">🤖</span>
              <div>
                <div className="font-medium mb-1">AI Suggestion</div>
                <p className="text-sm text-muted-foreground">
                  Based on your intake, we recommend <strong>{BUYER_ARCHETYPES.find(a => a.id === aiSuggestions.dominant)?.name}</strong> as dominant
                  {aiSuggestions.reinforcing.length > 0 && (
                    <>, with {aiSuggestions.reinforcing.map(id => BUYER_ARCHETYPES.find(a => a.id === id)?.shortName).join(", ")} as reinforcing</>
                  )}.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    setDominant(aiSuggestions.dominant);
                    setReinforcing(aiSuggestions.reinforcing);
                  }}
                >
                  Apply Suggestion
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Archetype Cards */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">The 5 Buyer Pull Archetypes</h3>
        <p className="text-sm text-muted-foreground">
          Click to set as dominant (green) or reinforcing (blue). All M&A collapses into one of these five.
        </p>

        {BUYER_ARCHETYPES.map((archetype) => {
          const isDominant = dominant === archetype.id;
          const isReinforcing = reinforcing.includes(archetype.id);
          const isExpanded = expandedArchetype === archetype.id;

          return (
            <Card
              key={archetype.id}
              className={`transition-all cursor-pointer ${
                isDominant
                  ? "border-2 border-green-500 bg-green-500/5"
                  : isReinforcing
                  ? "border-2 border-blue-500 bg-blue-500/5"
                  : "hover:border-muted-foreground/50"
              }`}
            >
              <CardHeader
                className="pb-2"
                onClick={() => setExpandedArchetype(isExpanded ? null : archetype.id)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{archetype.name}</CardTitle>
                      {isDominant && (
                        <span className="px-2 py-0.5 text-xs font-medium bg-green-500 text-white rounded-full">
                          DOMINANT
                        </span>
                      )}
                      {isReinforcing && (
                        <span className="px-2 py-0.5 text-xs font-medium bg-blue-500 text-white rounded-full">
                          REINFORCING
                        </span>
                      )}
                    </div>
                    <CardDescription className="mt-1">
                      <span className="font-medium">Constraint:</span> {archetype.constraintType}
                    </CardDescription>
                  </div>
                  <span className="text-muted-foreground">
                    {isExpanded ? "▼" : "▶"}
                  </span>
                </div>
              </CardHeader>

              {isExpanded && (
                <CardContent className="pt-0 space-y-4">
                  <div>
                    <div className="font-medium text-sm mb-1">Core Logic</div>
                    <p className="text-sm text-muted-foreground">{archetype.coreLogic}</p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <div className="font-medium text-sm mb-1">Common Expressions</div>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        {archetype.commonExpressions.map((expr, i) => (
                          <li key={i}>• {expr}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-medium text-sm mb-1">Why Buyers Lean In</div>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        {archetype.whyBuyersLeanIn.map((reason, i) => (
                          <li key={i}>• {reason}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4 pt-2 border-t">
                    <div>
                      <div className="text-xs font-medium text-muted-foreground mb-1">Traditional</div>
                      <p className="text-sm">{archetype.traditionalApplies}</p>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-muted-foreground mb-1">Tech</div>
                      <p className="text-sm">{archetype.techApplies}</p>
                    </div>
                  </div>

                  {aiSuggestions?.reasoning[archetype.id] && (
                    <div className="p-3 bg-amber-500/10 rounded-lg">
                      <div className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">
                        AI Analysis
                      </div>
                      <p className="text-sm">{aiSuggestions.reasoning[archetype.id]}</p>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant={isDominant ? "default" : "outline"}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDominantSelect(archetype.id);
                      }}
                      className={isDominant ? "bg-green-600 hover:bg-green-700" : ""}
                    >
                      {isDominant ? "✓ Dominant" : "Set as Dominant"}
                    </Button>
                    <Button
                      variant={isReinforcing ? "default" : "outline"}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReinforcingToggle(archetype.id);
                      }}
                      disabled={isDominant}
                      className={isReinforcing ? "bg-blue-600 hover:bg-blue-700" : ""}
                    >
                      {isReinforcing ? "✓ Reinforcing" : "Add as Reinforcing"}
                    </Button>
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Litmus Tests */}
      <Card className="bg-muted/30">
        <CardHeader>
          <CardTitle className="text-base">Deal Quality Litmus Tests</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex gap-3">
            <span className={dominant ? "text-green-500" : "text-muted-foreground"}>
              {dominant ? "✓" : "○"}
            </span>
            <div>
              <div className="font-medium">"If I remove all reinforcing archetypes, does the buyer still show up?"</div>
              <div className="text-muted-foreground">
                {dominant ? "Yes - your dominant archetype anchors the deal" : "Select a dominant archetype first"}
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <span className="text-muted-foreground">○</span>
            <div>
              <div className="font-medium">"If I remove all qualifiers, does the deal still exist?"</div>
              <div className="text-muted-foreground">You'll add qualifiers in the next step</div>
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

      {/* Continue button */}
      <div className="flex justify-between items-center pt-4">
        <p className="text-sm text-muted-foreground">
          {dominant ? `1 dominant + ${reinforcing.length} reinforcing` : "Select a dominant archetype"}
        </p>
        <Button
          size="lg"
          onClick={handleContinue}
          disabled={!validation.valid || isProcessing}
        >
          {isProcessing ? "Saving..." : "Continue to Qualifiers"}
        </Button>
      </div>
    </div>
  );
}
