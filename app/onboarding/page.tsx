"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowRight, FileText } from "lucide-react";
import { useCompany } from "@/components/providers/company-provider";

export default function Onboarding() {
  const router = useRouter();
  const { refreshCompanies, setSelectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/company/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "My Company",
        }),
      });

      if (response.ok) {
        const newCompany = await response.json();
        // Refresh the company list and set the new company as selected
        // BEFORE navigating to intake, so selectedCompany.id is available
        await refreshCompanies();
        setSelectedCompany({
          id: newCompany.id,
          name: newCompany.name,
          sector: newCompany.sector || null,
          stage: newCompany.stage || null,
          currentStep: newCompany.currentStep || "intake",
          createdAt: newCompany.createdAt,
          _count: { buyerCategories: 0 },
        });
        router.push("/intake");
      } else {
        const data = await response.json();
        setError(data.error || "Failed to start");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const steps = [
    { num: 1, label: "Tell Story" },
    { num: 2, label: "See Thesis" },
    { num: 3, label: "Explore Buyers" },
    { num: 4, label: "Get Memo" },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-xl font-bold">ExitClarity</h1>
        </div>
      </header>

      {/* Main Content - Centered */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-8">
        <div className="w-full max-w-4xl">
          <div className="flex flex-col md:flex-row items-center gap-8 sm:gap-12 md:gap-20">
            {/* Left: Content */}
            <div className="flex-1 text-center md:text-left">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-3">
                Build Your M&A Narrative
              </h2>
              <p className="text-base sm:text-lg text-slate-600 mb-6 sm:mb-8">
                15 minutes to a complete acquisition thesis and buyer analysis
              </p>

              {/* Simple Flow - Numbers on top, labels below */}
              <div className="flex items-start justify-center md:justify-start gap-3 sm:gap-5 mb-8 sm:mb-10">
                {steps.map((step, index) => (
                  <div key={step.num} className="flex items-center">
                    <div className="flex flex-col items-center">
                      <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-900 text-white text-sm sm:text-base font-semibold flex items-center justify-center mb-1.5 sm:mb-2">
                        {step.num}
                      </span>
                      <span className="text-xs sm:text-sm text-slate-600 font-medium whitespace-nowrap">
                        {step.label}
                      </span>
                    </div>
                    {index < steps.length - 1 && (
                      <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 mx-2 sm:mx-4 mt-0" />
                    )}
                  </div>
                ))}
              </div>

              {/* CTA */}
              {error && (
                <div className="mb-4 p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <Button
                onClick={handleStart}
                size="lg"
                className="w-full sm:w-auto px-8 sm:px-10 py-5 sm:py-6 text-base"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Starting...
                  </>
                ) : (
                  <>
                    Start Your Intake
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>

              <p className="text-sm text-slate-500 mt-4">
                Free · Private · No account required
              </p>
            </div>

            {/* Right: Visual Preview of Deliverable - Hidden on mobile */}
            <div className="hidden sm:block flex-shrink-0">
              <div className="relative">
                {/* Mock Document */}
                <div className="w-56 sm:w-64 bg-slate-900 rounded-xl p-4 sm:p-5 text-white shadow-2xl">
                  <div className="flex items-center gap-2 mb-4">
                    <FileText className="w-4 h-4 text-slate-400" />
                    <span className="text-sm text-slate-300 font-medium">Your M&A Memo</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="text-[11px] text-slate-500 uppercase tracking-wide mb-1">Acquisition Thesis</div>
                      <div className="h-2.5 bg-slate-700 rounded w-full"></div>
                      <div className="h-2.5 bg-slate-700 rounded w-4/5 mt-1.5"></div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 uppercase tracking-wide mb-1">Buyer Universe</div>
                      <div className="flex gap-1.5">
                        <div className="h-8 bg-slate-800 rounded flex-1 flex items-center justify-center">
                          <span className="text-xs text-emerald-400 font-semibold">92</span>
                        </div>
                        <div className="h-8 bg-slate-800 rounded flex-1 flex items-center justify-center">
                          <span className="text-xs text-blue-400 font-semibold">87</span>
                        </div>
                        <div className="h-8 bg-slate-800 rounded flex-1 flex items-center justify-center">
                          <span className="text-xs text-slate-400 font-semibold">74</span>
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 uppercase tracking-wide mb-1">Deal Structure</div>
                      <div className="h-2.5 bg-slate-700 rounded w-full"></div>
                      <div className="h-2.5 bg-slate-700 rounded w-3/5 mt-1.5"></div>
                    </div>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-700">
                    <div className="text-xs text-slate-500">PDF-ready · Shareable</div>
                  </div>
                </div>
                {/* Decorative shadow/glow */}
                <div className="absolute -inset-4 bg-slate-900/10 rounded-2xl -z-10 blur-xl"></div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
