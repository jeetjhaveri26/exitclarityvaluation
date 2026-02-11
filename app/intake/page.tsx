"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  step1Fields,
  step2Fields,
  allFields,
  testCompanyProfiles,
  IntakeField,
} from "@/lib/intake-questions";

const isDev = process.env.NODE_ENV === "development";

// Total steps: 1 (quick facts) + 5 (individual story questions) = 6 steps
const TOTAL_STEPS = 1 + step2Fields.length;

export default function IntakePage() {
  const router = useRouter();

  // Step 1 = quick facts, Steps 2-6 = individual story questions
  const [currentStep, setCurrentStep] = useState(1);
  const [responses, setResponses] = useState<{ [fieldId: string]: string }>({});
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

  // Prefill with test data in dev mode - also saves to database
  const handlePrefillTestData = useCallback(async (companyName?: string) => {
    // If no company specified, use the first one
    const profile = companyName
      ? testCompanyProfiles.find(p => p.name === companyName) || testCompanyProfiles[0]
      : testCompanyProfiles[0];

    setResponses(profile.responses);
    setTestCompanyName(profile.name);

    // Save all responses to database
    for (const [fieldId, value] of Object.entries(profile.responses)) {
      if (value && value.trim()) {
        const field = allFields.find(f => f.id === fieldId);
        try {
          await fetch("/api/intake/response", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: fieldId,
              questionText: field?.label || fieldId,
              responseText: value,
            }),
          });
        } catch {
          // Silent fail
        }
      }
    }
    console.log(`[Dev] Loaded and saved ${profile.name} test data`);
  }, []);

  // Save a single response
  const saveResponse = async (fieldId: string, value: string) => {
    if (!value.trim()) return;

    try {
      const field = allFields.find(f => f.id === fieldId);
      await fetch("/api/intake/response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: fieldId,
          questionText: field?.label || fieldId,
          responseText: value,
        }),
      });
    } catch {
      // Silent fail - auto-save is background operation
    }
  };

  // Handle field value change
  const handleFieldChange = (fieldId: string, value: string) => {
    setResponses(prev => ({ ...prev, [fieldId]: value }));
    // Debounced save
    const timeoutId = setTimeout(() => saveResponse(fieldId, value), 1000);
    return () => clearTimeout(timeoutId);
  };

  // Check if Step 1 (quick facts) is complete
  const isStep1Complete = () => {
    return step1Fields.every(field => {
      if (!field.isRequired) return true;
      const value = responses[field.id];
      return value && value.trim() !== "";
    });
  };

  // Get current story question (for steps 2-6)
  const getCurrentStoryField = (): IntakeField | null => {
    if (currentStep === 1) return null;
    return step2Fields[currentStep - 2] || null;
  };

  // Check if current step is complete
  const isCurrentStepComplete = () => {
    if (currentStep === 1) {
      return isStep1Complete();
    }
    const field = getCurrentStoryField();
    if (!field) return false;
    const value = responses[field.id];
    return value && value.trim() !== "";
  };

  // Handle next step
  const handleNext = () => {
    if (!isCurrentStepComplete()) return;

    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(currentStep + 1);
      window.scrollTo(0, 0);
    }
  };

  // Handle previous step
  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo(0, 0);
    }
  };

  // Handle form completion
  const handleComplete = async () => {
    if (!isCurrentStepComplete()) return;

    setIsProcessing(true);
    setError(null);

    try {
      // CRITICAL: Save all responses before processing to avoid race condition
      // The debounced auto-save may not have completed yet
      const savePromises = Object.entries(responses).map(async ([fieldId, value]) => {
        if (value && value.trim()) {
          const field = allFields.find(f => f.id === fieldId);
          return fetch("/api/intake/response", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: fieldId,
              questionText: field?.label || fieldId,
              responseText: value,
            }),
          });
        }
      });

      // Wait for all saves to complete
      await Promise.all(savePromises);
      console.log("[Intake] All responses saved before processing");

      const response = await fetch("/api/intake/process", {
        method: "POST",
      });

      const data = await response.json();

      if (response.ok && data.success) {
        router.push("/universe"); // Skip rationale - go directly to buyer universe
      } else {
        setError(data.error || "Failed to process intake. Please try again.");
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  // Render a single field based on type
  const renderField = (field: IntakeField, isFullPage: boolean = false) => {
    const value = responses[field.id] || "";

    switch (field.type) {
      case "text-short":
        return (
          <Input
            value={value}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            placeholder={field.placeholder}
            className="h-11"
          />
        );

      case "text-paragraph":
        return (
          <Textarea
            value={value}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            placeholder={field.placeholder}
            className="min-h-[100px] resize-none"
          />
        );

      case "text-long":
        return (
          <Textarea
            value={value}
            onChange={(e) => handleFieldChange(field.id, e.target.value)}
            placeholder={field.placeholder}
            className={isFullPage ? "min-h-[250px] text-sm leading-relaxed" : "min-h-[180px] text-sm leading-relaxed"}
          />
        );

      case "currency":
        return (
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              $
            </span>
            <Input
              type="text"
              inputMode="numeric"
              value={value}
              onChange={(e) => {
                // Only allow numbers and commas
                const cleanValue = e.target.value.replace(/[^0-9,]/g, "");
                handleFieldChange(field.id, cleanValue);
              }}
              placeholder={field.placeholder}
              className="h-11 pl-7"
            />
          </div>
        );

      case "dropdown":
        return (
          <Select
            value={value}
            onValueChange={(val) => handleFieldChange(field.id, val)}
          >
            <SelectTrigger className="h-11">
              <SelectValue placeholder="Select..." />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      default:
        return null;
    }
  };

  // Calculate progress - only count filled fields
  const calculateProgress = () => {
    const totalFields = allFields.length;
    const filledFields = allFields.filter(f => responses[f.id]?.trim()).length;
    return filledFields / totalFields;
  };

  const progress = calculateProgress();
  const isLastStep = currentStep === TOTAL_STEPS;
  const currentStoryField = getCurrentStoryField();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-4">
            <h1
              className="text-lg sm:text-xl font-medium cursor-pointer hover:text-primary transition-colors"
              onClick={() => router.push("/dashboard")}
            >
              ExitClarity
            </h1>
            <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
              {isDev && (
                <div className="hidden sm:flex items-center gap-2">
                  <Select
                    value={testCompanyName || ""}
                    onValueChange={(name) => handlePrefillTestData(name)}
                  >
                    <SelectTrigger className="h-8 w-[180px] text-xs">
                      <SelectValue placeholder="Load test company..." />
                    </SelectTrigger>
                    <SelectContent>
                      {testCompanyProfiles.map((profile) => (
                        <SelectItem key={profile.name} value={profile.name}>
                          {profile.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button
                variant="outline"
                size="default"
                className="h-9 text-sm"
                onClick={() => router.push("/dashboard")}
              >
                Save & Exit
              </Button>
              <Button
                variant="ghost"
                size="default"
                onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                className="h-9 text-sm text-muted-foreground hover:text-foreground"
              >
                Sign Out
              </Button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-3 sm:mt-4">
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <div className="flex justify-between mt-2">
              <p className="text-xs text-muted-foreground">
                {currentStep === 1 ? "Quick Facts" : `Question ${currentStep - 1} of ${step2Fields.length}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {Math.round(progress * 100)}% complete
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
          <div className="max-w-2xl mx-auto">
            {/* Step 1: Quick Facts (all 4 fields on one page) */}
            {currentStep === 1 && (
              <div className="space-y-5 sm:space-y-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-semibold mb-1">Quick Facts</h2>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    Just the basics — takes 30 seconds
                  </p>
                </div>

                <div className="space-y-4 sm:space-y-5">
                  {step1Fields.map((field) => (
                    <div key={field.id} className="space-y-2">
                      <Label htmlFor={field.id} className="text-sm sm:text-base">
                        {field.label}
                        {field.isRequired && <span className="text-destructive ml-1">*</span>}
                      </Label>
                      {field.helperText && (
                        <p className="text-xs text-muted-foreground">{field.helperText}</p>
                      )}
                      {renderField(field)}
                    </div>
                  ))}
                </div>

                {error && (
                  <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded">
                    {error}
                  </div>
                )}

                <div className="flex justify-end pt-4">
                  <Button
                    onClick={handleNext}
                    disabled={!isStep1Complete()}
                    size="lg"
                    className="w-full sm:w-auto"
                  >
                    Continue →
                  </Button>
                </div>
              </div>
            )}

            {/* Steps 2-6: Individual story questions (one per page) */}
            {currentStep > 1 && currentStoryField && (
              <div className="space-y-5 sm:space-y-6">
                <div>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-2">
                    Question {currentStep - 1} of {step2Fields.length}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-semibold mb-2">
                    {currentStoryField.label}
                  </h2>
                  {currentStoryField.helperText && (
                    <p className="text-sm sm:text-base text-muted-foreground">
                      {currentStoryField.helperText}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {renderField(currentStoryField, true)}
                </div>

                {error && (
                  <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded">
                    {error}
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-4">
                  <Button variant="outline" onClick={handleBack} className="w-full sm:w-auto">
                    ← Back
                  </Button>
                  {isLastStep ? (
                    <Button
                      onClick={handleComplete}
                      disabled={isProcessing || !isCurrentStepComplete()}
                      size="lg"
                      className="w-full sm:w-auto"
                    >
                      {isProcessing ? "Generating..." : "Generate Analysis →"}
                    </Button>
                  ) : (
                    <Button
                      onClick={handleNext}
                      disabled={!isCurrentStepComplete()}
                      size="lg"
                      className="w-full sm:w-auto"
                    >
                      Continue →
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
