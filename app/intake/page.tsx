"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  intakeQuestions,
  questionCategories,
  getDevTestResponses,
  getDevTestCompanyName,
} from "@/lib/intake-questions";
import { useDebounce } from "@/hooks/use-debounce";

const isDev = process.env.NODE_ENV === "development";

export default function IntakePage() {
  const router = useRouter();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<{ [questionId: string]: string }>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testCompanyName, setTestCompanyName] = useState<string | null>(null);

  // Load existing responses on mount
  useEffect(() => {
    const loadExistingResponses = async () => {
      try {
        const response = await fetch("/api/intake/response");
        if (response.ok) {
          const data = await response.json();
          if (data.responses && Object.keys(data.responses).length > 0) {
            setResponses(data.responses);
          }
        }
      } catch (err) {
        console.error("Failed to load existing responses:", err);
      } finally {
        setIsLoading(false);
      }
    };

    loadExistingResponses();
  }, []);

  const currentQuestion = intakeQuestions[currentQuestionIndex];
  const currentResponse = responses[currentQuestion?.id] || "";
  const debouncedResponse = useDebounce(currentResponse, 1000);

  // Get current category info
  const currentCategory = questionCategories.find(
    (cat) => cat.questions.some((q) => q.id === currentQuestion?.id)
  );

  // Prefill with test data in dev mode
  const handlePrefillTestData = useCallback(() => {
    const testResponses = getDevTestResponses();
    const companyName = getDevTestCompanyName();
    setResponses(testResponses);
    setTestCompanyName(companyName);
  }, []);

  // Auto-save when response changes
  useEffect(() => {
    if (debouncedResponse && currentQuestion) {
      saveResponse(currentQuestion.id, debouncedResponse);
    }
  }, [debouncedResponse, currentQuestion?.id]);

  // Keyboard shortcut: Cmd+Enter to advance
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (!isProcessing) {
          handleNext();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentQuestionIndex, isProcessing, responses]);

  const saveResponse = async (questionId: string, text: string) => {
    if (!text.trim()) return;

    try {
      await fetch("/api/intake/response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          questionText: currentQuestion?.question,
          responseText: text,
        }),
      });
    } catch {
      // Silent fail - auto-save is background operation
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < intakeQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleComplete = async () => {
    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch("/api/intake/process", {
        method: "POST",
      });

      const data = await response.json();

      if (response.ok && data.success) {
        router.push("/rationale");
      } else {
        setError(data.error || "Failed to process intake. Please try again.");
      }
    } catch (error) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  // Calculate progress
  const progress = ((currentQuestionIndex + 1) / intakeQuestions.length) * 100;
  const requiredCount = intakeQuestions.filter((q) => q.isRequired).length;
  const requiredAnswered = intakeQuestions
    .filter((q) => q.isRequired)
    .filter((q) => responses[q.id]?.trim()).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <h1
              className="text-xl font-bold cursor-pointer hover:text-primary transition-colors"
              onClick={() => router.push("/dashboard")}
            >
              ExitClarity
            </h1>
            <div className="flex items-center gap-4">
              {isDev && (
                <div className="flex items-center gap-2">
                  {testCompanyName && (
                    <span className="text-xs text-muted-foreground">
                      Testing: <strong>{testCompanyName}</strong>
                    </span>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePrefillTestData}
                    className="text-xs"
                  >
                    {testCompanyName ? "Switch Company" : "Prefill Test Data"}
                  </Button>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push("/dashboard")}
              >
                Back to Dashboard
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                className="text-muted-foreground hover:text-foreground"
              >
                Sign Out
              </Button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-4">
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex justify-between mt-2">
              <p className="text-xs text-muted-foreground">
                Question {currentQuestionIndex + 1} of {intakeQuestions.length}
              </p>
              <p className="text-xs text-muted-foreground">
                {requiredAnswered}/{requiredCount} required answered
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading your responses...</p>
          </div>
        ) : (
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Category indicator */}
          {currentCategory && (
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded">
                {currentCategory.title}
              </span>
              <span className="text-xs text-muted-foreground">
                {currentCategory.description}
              </span>
            </div>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-xl">
                    {currentQuestion?.question}
                    {currentQuestion?.isRequired && (
                      <span className="text-destructive ml-1">*</span>
                    )}
                  </CardTitle>
                  <CardDescription className="mt-2">
                    {currentQuestion?.prompt}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={currentResponse}
                onChange={(e) =>
                  setResponses({
                    ...responses,
                    [currentQuestion.id]: e.target.value,
                  })
                }
                placeholder={currentQuestion?.placeholder}
                className="min-h-[250px] text-base"
              />
              <p className="text-xs text-muted-foreground text-right">
                Press{" "}
                <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">
                  Cmd
                </kbd>{" "}
                +{" "}
                <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">
                  Enter
                </kbd>{" "}
                to continue
              </p>

              {error && (
                <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
                  {error}
                </div>
              )}

              <div className="flex justify-between pt-4">
                <Button
                  variant="outline"
                  onClick={handleBack}
                  disabled={currentQuestionIndex === 0 || isProcessing}
                >
                  Back
                </Button>
                <Button onClick={handleNext} disabled={isProcessing}>
                  {isProcessing
                    ? "Processing..."
                    : currentQuestionIndex === intakeQuestions.length - 1
                    ? "Continue to Analysis"
                    : "Next"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Coming up next preview */}
          {currentQuestionIndex < intakeQuestions.length - 1 && (
            <div className="mt-8 flex items-start gap-3 text-muted-foreground">
              <span className="text-xs uppercase tracking-wide mt-0.5">Next</span>
              <span className="text-sm">
                {intakeQuestions[currentQuestionIndex + 1]?.question}
              </span>
            </div>
          )}

          {currentQuestionIndex === intakeQuestions.length - 1 && (
            <div className="mt-8 flex items-start gap-3 text-muted-foreground">
              <span className="text-xs uppercase tracking-wide mt-0.5">Then</span>
              <span className="text-sm">
                We'll analyze your responses and generate your M&A narrative
              </span>
            </div>
          )}
        </div>
        )}
      </main>
    </div>
  );
}
