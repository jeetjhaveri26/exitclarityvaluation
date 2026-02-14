"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
  IntakeField,
} from "@/lib/intake-questions";
import { useCompany } from "@/components/providers/company-provider";
import { AppHeader } from "@/components/app-header";
import { LoadingSkeleton } from "@/components/loading-skeleton";

// Total steps: 1 (quick facts) + 5 (individual story questions) = 6 steps
const TOTAL_STEPS = 1 + step2Fields.length;

export default function IntakePage() {
  const router = useRouter();
  const { selectedCompany, refreshCompanies, loading: companyLoading } = useCompany();

  // Step 1 = quick facts, Steps 2-6 = individual story questions
  const [currentStep, setCurrentStep] = useState(1);
  const [responses, setResponses] = useState<{ [fieldId: string]: string }>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Guard: redirect to onboarding if no company is selected after loading
  useEffect(() => {
    if (!companyLoading && !selectedCompany) {
      router.push("/onboarding");
    }
  }, [companyLoading, selectedCompany, router]);

  // Load existing responses when company changes
  useEffect(() => {
    if (!selectedCompany?.id) return; // Don't fetch without a company
    const loadExistingResponses = async () => {
      setIsLoading(true);
      setResponses({});
      try {
        const response = await fetch(`/api/intake/response?companyId=${selectedCompany.id}`);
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
  }, [selectedCompany?.id]);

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
          companyId: selectedCompany?.id,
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

  // Helper: safely parse JSON response, handling 504 timeouts and non-JSON errors
  const safeParseResponse = async (response: Response, phase: string): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> => {
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      if (response.status === 504) {
        return { ok: false, error: `${phase} timed out. Please try again — your responses are saved.` };
      }
      return { ok: false, error: `Server error (${response.status}). Please try again.` };
    }
    const data = await response.json();
    if (!response.ok || !data.success) {
      return { ok: false, error: data.error || `${phase} failed. Please try again.` };
    }
    return { ok: true, data };
  };

  // Handle form completion — TWO-PHASE approach to avoid 504 timeouts:
  //   Phase 1: /api/intake/process — fast metadata save (<5s)
  //   Phase 2: /api/intake/generate — AI generation (separate 60s budget)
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
              companyId: selectedCompany?.id,
            }),
          });
        }
      });

      // Wait for all saves to complete
      await Promise.all(savePromises);
      console.log("[Intake] All responses saved before processing");

      // =====================================================================
      // PHASE 1: Fast metadata save (< 5 seconds)
      // =====================================================================
      console.log("[Intake] Phase 1: Processing metadata...");
      const processResponse = await fetch("/api/intake/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: selectedCompany?.id }),
      });

      const processResult = await safeParseResponse(processResponse, "Processing");
      if (!processResult.ok) {
        setError(processResult.error!);
        return;
      }

      const companyId = (processResult.data?.companyId as string) || selectedCompany?.id;
      console.log("[Intake] Phase 1 complete. Starting AI generation...");

      // =====================================================================
      // PHASE 2: AI generation (separate Vercel function = own 60s budget)
      // =====================================================================
      const generateResponse = await fetch("/api/intake/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId }),
      });

      const generateResult = await safeParseResponse(generateResponse, "Generation");
      if (!generateResult.ok) {
        setError(generateResult.error!);
        return;
      }

      console.log("[Intake] Phase 2 complete. Redirecting to universe...");
      await refreshCompanies();
      router.push("/universe");
    } catch (err) {
      // Distinguish between network errors and timeouts
      if (err instanceof TypeError && err.message.includes("fetch")) {
        setError("Connection lost. Please check your internet and try again.");
      } else {
        setError("Something went wrong during generation. Please try again — your responses are saved.");
      }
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

  // ================================================================
  // PROCESSING STATE — Full-page skeleton with progress bar
  // ================================================================
  if (isProcessing) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
        <AppHeader />
        <LoadingSkeleton
          message="Analyzing your company"
          subMessage="Building buyer categories based on your profile"
          variant="categories"
          isLoading={isProcessing}
          duration={45}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <AppHeader />

      {/* Progress bar */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[0.8125rem] text-muted-foreground">
              {currentStep === 1 ? "Quick Facts" : `Question ${currentStep - 1} of ${step2Fields.length}`}
            </p>
            <p className="text-[0.8125rem] text-muted-foreground">
              {Math.round(progress * 100)}% complete
            </p>
          </div>
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      </div>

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
                  <h2 className="font-semibold mb-1" style={{ fontSize: "1.75rem" }}>Quick Facts</h2>
                  <p className="text-base text-muted-foreground">
                    Just the basics — takes 30 seconds
                  </p>
                </div>

                <div className="space-y-4 sm:space-y-5">
                  {step1Fields.map((field) => (
                    <div key={field.id} className="space-y-2">
                      <Label htmlFor={field.id} className="text-base">
                        {field.label}
                        {field.isRequired && <span className="text-destructive ml-1">*</span>}
                      </Label>
                      {field.helperText && (
                        <p className="text-[0.8125rem] text-muted-foreground">{field.helperText}</p>
                      )}
                      {renderField(field)}
                    </div>
                  ))}
                </div>

                {error && (
                  <div className="p-3 text-sm rounded" style={{ color: "var(--amber)", background: "var(--amber-subtle)", border: "1px solid var(--ec-border)" }}>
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
                  <p className="text-[0.8125rem] text-muted-foreground mb-2">
                    Question {currentStep - 1} of {step2Fields.length}
                  </p>
                  <h2 className="font-semibold mb-2" style={{ fontSize: "1.75rem" }}>
                    {currentStoryField.label}
                  </h2>
                  {currentStoryField.helperText && (
                    <p className="text-base text-muted-foreground">
                      {currentStoryField.helperText}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {renderField(currentStoryField, true)}
                </div>

                {error && (
                  <div className="p-3 text-sm rounded" style={{ color: "var(--amber)", background: "var(--amber-subtle)", border: "1px solid var(--ec-border)" }}>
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
                      Generate Analysis →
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
