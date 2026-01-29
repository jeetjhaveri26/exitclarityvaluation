"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { intakeQuestions } from "@/lib/intake-questions";
import { useDebounce } from "@/hooks/use-debounce";

export default function IntakeSession() {
  const router = useRouter();
  const params = useParams();
  const sessionId = params.sessionId as string;
  
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [responses, setResponses] = useState<{ [key: number]: string }>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  
  const currentResponse = responses[currentQuestion + 1] || "";
  const debouncedResponse = useDebounce(currentResponse, 1000);

  // Load existing responses
  useEffect(() => {
    // In a real implementation, fetch existing responses from the API
    // For now, we'll start with empty responses
  }, [sessionId]);

  // Auto-save when response changes
  useEffect(() => {
    if (debouncedResponse !== undefined && sessionId) {
      saveResponse(currentQuestion + 1, debouncedResponse);
    }
  }, [debouncedResponse, currentQuestion, sessionId]);

  const saveResponse = async (questionNumber: number, text: string) => {
    if (!text.trim()) return;

    setIsSaving(true);
    try {
      await fetch(`/api/intake/${sessionId}/response`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          questionNumber,
          questionText: intakeQuestions[questionNumber - 1].question,
          responseText: text,
        }),
      });
      setLastSaved(new Date());
    } catch (error) {
      console.error("Error saving response:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleNext = () => {
    if (currentQuestion < intakeQuestions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
    }
  };

  const handleComplete = async () => {
    // Process intake and move to archetypes
    setIsProcessing(true);
    setError(null);

    try {
      console.log("Starting intake processing for session:", sessionId);
      const response = await fetch(`/api/intake/${sessionId}/process`, {
        method: "POST",
      });

      console.log("Response status:", response.status);
      console.log("Response ok:", response.ok);

      const data = await response.json();
      console.log("Response data:", JSON.stringify(data));

      if (response.ok && data.success) {
        console.log("Processing successful, navigating to archetypes...");
        router.push(`/archetypes/${sessionId}`);
      } else {
        const errorMsg = data.error || data.details || "Failed to process intake. Please try again.";
        setError(errorMsg);
        console.error("Error processing intake:", data);
      }
    } catch (error) {
      setError("Network error. Please check your connection and try again.");
      console.error("Error processing intake:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const question = intakeQuestions[currentQuestion];
  const progress = ((currentQuestion + 1) / intakeQuestions.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-xl font-bold">ExitClarity</h1>
            <div className="text-sm text-muted-foreground">
              {isSaving ? "Saving..." : lastSaved ? `Saved ${lastSaved.toLocaleTimeString()}` : ""}
            </div>
          </div>
          <div className="mt-4">
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Question {currentQuestion + 1} of {intakeQuestions.length}
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>{question.question}</CardTitle>
              <CardDescription>{question.prompt}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Textarea
                  value={currentResponse}
                  onChange={(e) =>
                    setResponses({
                      ...responses,
                      [currentQuestion + 1]: e.target.value,
                    })
                  }
                  placeholder={question.placeholder}
                  className="min-h-[300px] text-base"
                />
              </div>

              {error && (
                <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
                  {error}
                </div>
              )}

              <div className="flex justify-between pt-4">
                <Button
                  variant="outline"
                  onClick={handleBack}
                  disabled={currentQuestion === 0 || isProcessing}
                >
                  Back
                </Button>
                <Button onClick={handleNext} disabled={isProcessing}>
                  {isProcessing
                    ? "Processing with AI..."
                    : currentQuestion === intakeQuestions.length - 1
                    ? "Complete Intake"
                    : "Next"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
