"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PlanningNav } from "@/components/planning-nav";
import { useCompany } from "@/components/providers/company-provider";
import { LoadingSkeleton } from "@/components/loading-skeleton";

interface CategoryOption {
  id: string;
  name: string;
  fitScore: number;
  description: string;
}

interface DecisionMemoCategory {
  name: string;
  fitScore: number;
  expectedStructure: string;
  timeline: string;
  keyStrength: string;
  keyRisk: string;
  fitAndLikelihood: string;
  speedAndStructure: string;
  whatYouGiveUp: string;
}

interface TradeoffEntry {
  priority: string;
  bestPath: string;
  why: string;
}

interface TensionEntry {
  tension: string;
  affectsCategories: string[];
  whyItMatters: string;
}

interface DecisionMemoData {
  companyName: string;
  executiveSummary: string;
  categories: DecisionMemoCategory[];
  closingSummary: string;
  tradeoffMatrix: TradeoffEntry[];
  tensionsToResolve: TensionEntry[];
  recommendation: string;
  nextSteps: string[];
}

function getScoreBadgeStyle(score: number): React.CSSProperties {
  const base: React.CSSProperties = {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: "0.9375rem",
    fontWeight: 600,
    minWidth: 38,
    height: 38,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    flexShrink: 0,
  };
  if (score >= 75) return { ...base, background: "rgba(77, 124, 91, 0.06)", color: "#4D7C5B" };
  if (score >= 60) return { ...base, background: "rgba(161, 131, 67, 0.06)", color: "#A18343" };
  return { ...base, background: "#F4F4F3", color: "#A1A1AA" };
}

/** Strip markdown formatting: **bold**, *italic*, unescaped emoji, etc. */
function renderPlainText(text: string): string {
  if (!text) return "";
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .trim();
}

export default function MemoPage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [memo, setMemo] = useState<{
    companyName: string;
    generatedAt: string;
    decisionMemo: DecisionMemoData | null;
  } | null>(null);
  const [generatingStartedAt, setGeneratingStartedAt] = useState<number | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const getLoadingMessage = () => {
    if (!generatingStartedAt) return "Preparing your decision memo";
    const elapsed = (Date.now() - generatingStartedAt) / 1000;
    if (elapsed < 60) return "Generating decision memo...";
    if (elapsed < 120) return "Still working... comparing buyer categories";
    return "Almost there...";
  };

  const getLoadingSubMessage = () => {
    if (!generatingStartedAt) return "Loading your memo";
    const elapsed = (Date.now() - generatingStartedAt) / 1000;
    if (elapsed < 60) return "Comparing your top buyer categories side by side";
    if (elapsed < 120) return "Building tradeoff analysis and recommendations";
    return "Finalizing your decision memo";
  };

  // Poll GET /api/memo until memo data appears or generation fails
  const startMemoPolling = () => {
    if (pollRef.current) return;
    pollRef.current = setInterval(async () => {
      try {
        const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
        const res = await fetch(`/api/memo${params}`);
        if (!res.ok) return; // keep polling on transient errors
        const result = await res.json();
        if (result.memo?.decisionMemo) {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          if (result.categories) setCategories(result.categories);
          setMemo(result.memo);
          setIsLoading(false);
          setIsGenerating(false);
          setGeneratingStartedAt(null);
        } else if (result.generationFailed) {
          // Server marked generation as failed — stop polling, show retry
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          if (result.categories) setCategories(result.categories);
          setError("Memo generation failed. Please try again.");
          setIsLoading(false);
          setIsGenerating(false);
          setGeneratingStartedAt(null);
        }
        // If generating, keep polling
      } catch {
        // Network error during poll — keep polling
      }
    }, 2000);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, []);

  // Force re-render for loading message updates
  useEffect(() => {
    if (!generatingStartedAt) return;
    const timer = setInterval(() => setGeneratingStartedAt((v) => v), 10000);
    return () => clearInterval(timer);
  }, [generatingStartedAt]);

  useEffect(() => {
    fetchMemo();
  }, [selectedCompany?.id]);

  const triggerMemoGeneration = (categoryIds: string[]) => {
    setIsGenerating(true);
    setGeneratingStartedAt(Date.now());
    // Fire POST — don't await, it runs to completion on Vercel
    // but client connection may timeout. Polling detects the result.
    fetch("/api/memo/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryIds,
        companyId: selectedCompany?.id,
      }),
    })
      .then((res) => {
        if (!res.ok && res.status !== 408) {
          console.warn(`[Memo] POST returned ${res.status}`);
        }
      })
      .catch(() => {
        // Network timeout — expected on Vercel. Keep polling.
      });
    startMemoPolling();
  };

  const retryMemoGeneration = async () => {
    setError(null);
    setIsLoading(true);
    // Reset the failed memo so POST can recreate it
    try {
      await fetch("/api/memo/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: selectedCompany?.id }),
      });
    } catch {
      // If reset fails, POST will overwrite __FAILED__ via upsert anyway
    }
    if (categories.length >= 2) {
      const topIds = categories.slice(0, 3).map((c) => c.id);
      triggerMemoGeneration(topIds);
    } else {
      setError("Need at least 2 buyer categories.");
      setIsLoading(false);
    }
  };

  const fetchMemo = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/memo${params}`);
      const data = await response.json();

      if (data.categories) {
        setCategories(data.categories);
      }

      if (response.ok && data.memo?.decisionMemo) {
        setMemo(data.memo);
        setIsLoading(false);
      } else if (response.ok && data.generating) {
        // Generation already in progress (another tab or previous attempt)
        setIsGenerating(true);
        setGeneratingStartedAt(Date.now());
        startMemoPolling();
      } else if (response.ok && data.generationFailed) {
        // Previous generation failed — show retry
        setError("Memo generation failed. Please try again.");
        setIsLoading(false);
      } else if (
        (response.ok && data.memo?.isLegacy) ||
        (response.status === 404 && data.needsGeneration)
      ) {
        // Auto-generate with top 3 categories
        if (data.categories && data.categories.length >= 2) {
          const topIds = data.categories.slice(0, 3).map((c: CategoryOption) => c.id);
          triggerMemoGeneration(topIds);
        } else if (response.status === 404 && !data.categories?.length) {
          router.push("/universe");
        } else {
          setError("Need at least 2 buyer categories. Generate deep dives first.");
          setIsLoading(false);
        }
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(data.error || "Failed to load memo");
        setIsLoading(false);
      }
    } catch {
      setError("Network error. Please try again.");
      setIsLoading(false);
    }
  };

  const [pdfLoading, setPdfLoading] = useState(false);

  const handleDownloadPDF = async () => {
    if (!memo?.decisionMemo || pdfLoading) return;
    setPdfLoading(true);
    try {
      const { pdf } = await import("@react-pdf/renderer");
      const { DecisionMemoPdf } = await import("@/lib/pdf/decision-memo-pdf");
      const dm = memo.decisionMemo;
      const pdfData = {
        companyName: dm.companyName,
        executiveSummary: dm.executiveSummary,
        categories: dm.categories,
        closingSummary: dm.closingSummary,
        tradeoffMatrix: dm.tradeoffMatrix,
        tensionsToResolve: dm.tensionsToResolve,
        recommendation: dm.recommendation,
        nextSteps: dm.nextSteps,
      };
      const blob = await pdf(<DecisionMemoPdf data={pdfData} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${dm.companyName || "ExitClarity"}_Decision_Memo.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("[Memo PDF] Download failed:", err);
      setError("PDF download failed. Please try again.");
    } finally {
      setPdfLoading(false);
    }
  };

  // Filter next steps to remove marketing CTAs
  const filteredNextSteps = useMemo(() => {
    if (!memo?.decisionMemo?.nextSteps) return [];
    return memo.decisionMemo.nextSteps.filter(
      (step) => !step.toLowerCase().includes("contact help@") && !step.toLowerCase().includes("exitvelocity")
    );
  }, [memo]);

  // Loading / generating state
  if (isLoading || isGenerating) {
    return (
      <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
        <AppHeader />
        <PlanningNav />
        <LoadingSkeleton
          message={getLoadingMessage()}
          subMessage={getLoadingSubMessage()}
          variant="memo"
          isLoading={isLoading || isGenerating}
        />
      </div>
    );
  }

  // If no memo, show error state
  if (!memo?.decisionMemo) {
    return (
      <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
        <AppHeader />
        <PlanningNav />
        <div style={{ maxWidth: 880, margin: "0 auto", padding: "2.5rem 2rem 5rem", textAlign: "center" }}>
          {error && (
            <div style={{
              padding: "0.875rem 1rem",
              background: "#FFFFFF",
              border: "1px solid #E4E4E7",
              borderRadius: 8,
              fontSize: "1rem",
              fontWeight: 500,
              color: "#52525B",
              marginBottom: "2rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "1rem",
            }}>
              <span>{error}</span>
              {error.includes("try again") && (
                <button
                  onClick={retryMemoGeneration}
                  style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    color: "#FAFAFA",
                    background: "#18181B",
                    border: "none",
                    padding: "0.5rem 1rem",
                    borderRadius: 6,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  Retry
                </button>
              )}
            </div>
          )}
          <p style={{ fontSize: "1rem", color: "#A1A1AA", marginBottom: "1rem" }}>
            Could not load or generate the decision memo. Make sure you have at least 2 buyer categories with deep dives.
          </p>
          <button
            onClick={() => router.push("/universe")}
            style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.9375rem", fontWeight: 600, color: "#FAFAFA", background: "#18181B", border: "none", padding: "0.625rem 1.25rem", borderRadius: 8, cursor: "pointer" }}
          >
            Go to Buyer Categories
          </button>
        </div>
      </div>
    );
  }

  const dm = memo.decisionMemo;
  const maxFitScore = Math.max(...dm.categories.map((c) => c.fitScore));

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <div className="no-print">
        <AppHeader />
        <PlanningNav />
      </div>

      <div style={{ maxWidth: 880, margin: "0 auto", padding: "0 2rem 5rem" }}>
        {/* Page Header */}
        <div style={{
          padding: "2rem 0 2rem",
          borderBottom: "1px solid #E4E4E7",
          marginBottom: "2.5rem",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.3, color: "#18181B", margin: 0 }}>
              Exit Path Decision Memo
            </h1>
            <div style={{ fontSize: "0.9375rem", color: "#A1A1AA", marginTop: "0.25rem" }}>
              Comparing {dm.categories.length} buyer categories for {dm.companyName}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.5rem" }}>
            <button
              onClick={handleDownloadPDF}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.9375rem",
                fontWeight: 600,
                color: "#FAFAFA",
                background: "#18181B",
                border: "none",
                padding: "0.625rem 1.25rem",
                borderRadius: 8,
                cursor: "pointer",
                transition: "opacity 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.85"; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
            >
              {pdfLoading ? "Generating..." : "↓ Download PDF"}
            </button>
          </div>
        </div>

        {error && (
          <div style={{ padding: "0.875rem 1rem", background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 8, fontSize: "1rem", fontWeight: 500, color: "#52525B", marginBottom: "2rem" }}>
            {error}
          </div>
        )}

        {/* ================================================================
            EXECUTIVE SUMMARY
            ================================================================ */}
        <div style={{ marginBottom: "2.75rem" }}>
          <div style={{
            background: "#FFFFFF",
            border: "1px solid #E4E4E7",
            borderRadius: 10,
            padding: "1.5rem 1.75rem",
          }}>
            <div style={{
              fontSize: "0.6875rem",
              fontWeight: 600,
              color: "#A1A1AA",
              letterSpacing: "0.06em",
              textTransform: "uppercase" as const,
              marginBottom: "0.625rem",
            }}>
              Executive Summary
            </div>
            <p style={{ fontSize: "1.0625rem", color: "#52525B", lineHeight: 1.75, margin: 0 }}>
              {renderPlainText(dm.executiveSummary)}
            </p>
          </div>
        </div>

        {/* ================================================================
            COMPARISON CARDS
            ================================================================ */}
        <div style={{ marginBottom: "2.75rem" }}>
          <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
            Paths Under Consideration
          </div>
          <div style={{
            display: "grid",
            gridTemplateColumns: dm.categories.length === 2 ? "1fr 1fr" : "repeat(3, 1fr)",
            gap: "0.75rem",
          }}>
            {dm.categories.map((cat, i) => {
              const isRecommended = cat.fitScore === maxFitScore;
              return (
                <div
                  key={i}
                  style={{
                    background: "#FFFFFF",
                    border: isRecommended ? "2px solid rgba(77, 124, 91, 0.2)" : "1px solid #E4E4E7",
                    borderRadius: 10,
                    padding: "1.25rem 1.375rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: 0,
                    position: "relative",
                  }}
                >
                  {/* Recommended badge */}
                  {isRecommended && (
                    <span style={{
                      position: "absolute",
                      top: "-0.5rem",
                      right: "1rem",
                      fontSize: "0.6875rem",
                      fontWeight: 600,
                      color: "#4D7C5B",
                      background: "#F3F7F4",
                      padding: "0.125rem 0.5rem",
                      borderRadius: 4,
                      letterSpacing: "0.03em",
                      textTransform: "uppercase" as const,
                    }}>
                      Recommended
                    </span>
                  )}

                  {/* Header: name + score */}
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.75rem", marginBottom: "1rem" }}>
                    <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.35, flex: 1 }}>
                      {cat.name}
                    </div>
                    <div style={getScoreBadgeStyle(cat.fitScore)}>
                      {cat.fitScore}
                    </div>
                  </div>

                  {/* Details */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", paddingTop: "0.875rem", borderTop: "1px solid #F0F0F0" }}>
                    {/* Deal */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
                      <span style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>Deal</span>
                      <span style={{ fontSize: "0.875rem", color: "#52525B", lineHeight: 1.45 }}>{renderPlainText(cat.expectedStructure)}</span>
                    </div>

                    {/* Timeline */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
                      <span style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>Timeline</span>
                      <span style={{ fontSize: "0.875rem", color: "#52525B", lineHeight: 1.45 }}>{renderPlainText(cat.timeline)}</span>
                    </div>

                    {/* Strength */}
                    <div style={{ fontSize: "0.8125rem", lineHeight: 1.45, display: "flex", alignItems: "flex-start", gap: "0.375rem", color: "#4D7C5B" }}>
                      <span style={{ fontWeight: 700, flexShrink: 0 }}>+</span>
                      <span>{renderPlainText(cat.keyStrength)}</span>
                    </div>

                    {/* Risk */}
                    <div style={{ fontSize: "0.8125rem", lineHeight: 1.45, display: "flex", alignItems: "flex-start", gap: "0.375rem", color: "#A18343" }}>
                      <span style={{ fontWeight: 700, flexShrink: 0 }}>&ndash;</span>
                      <span>{renderPlainText(cat.keyRisk)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section divider */}
        <div style={{ height: 1, background: "#F0F0F0", marginBottom: "2.75rem" }} />

        {/* ================================================================
            DECISION FRAMEWORK TABLE
            ================================================================ */}
        {dm.tradeoffMatrix.length > 0 && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Decision Framework
            </div>
            <div style={{
              background: "#FFFFFF",
              border: "1px solid #E4E4E7",
              borderRadius: 10,
              overflow: "hidden",
            }}>
              {/* Table header */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "28% 38% 34%",
                background: "#F4F4F3",
                borderBottom: "1px solid #E4E4E7",
              }}>
                <div style={{ padding: "0.875rem 1.25rem", fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>
                  If You Prioritize...
                </div>
                <div style={{ padding: "0.875rem 1.25rem", fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>
                  Best Path
                </div>
                <div style={{ padding: "0.875rem 1.25rem", fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.05em", textTransform: "uppercase" as const }}>
                  Why
                </div>
              </div>
              {/* Rows */}
              {dm.tradeoffMatrix.map((row, i) => {
                // Find the category to link to deep dive
                const matchedCat = categories.find((c) => c.name === row.bestPath);
                return (
                  <div
                    key={i}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "28% 38% 34%",
                      borderBottom: i < dm.tradeoffMatrix.length - 1 ? "1px solid #F0F0F0" : "none",
                    }}
                  >
                    <div style={{ padding: "1rem 1.25rem", fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.5 }}>
                      {renderPlainText(row.priority)}
                    </div>
                    <div style={{ padding: "1rem 1.25rem", fontSize: "0.9375rem", lineHeight: 1.5 }}>
                      {matchedCat ? (
                        <button
                          onClick={() => router.push(`/universe/${matchedCat.id}`)}
                          style={{
                            fontFamily: "'DM Sans', sans-serif",
                            fontSize: "0.9375rem",
                            fontWeight: 500,
                            color: "#4D7C5B",
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            textDecoration: "none",
                            textAlign: "left",
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.textDecoration = "underline"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.textDecoration = "none"; }}
                        >
                          {renderPlainText(row.bestPath)}
                        </button>
                      ) : (
                        <span style={{ color: "#4D7C5B", fontWeight: 500 }}>{renderPlainText(row.bestPath)}</span>
                      )}
                    </div>
                    <div style={{ padding: "1rem 1.25rem", fontSize: "0.875rem", color: "#A1A1AA", lineHeight: 1.5 }}>
                      {renderPlainText(row.why)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================
            KEY TENSIONS TO RESOLVE
            ================================================================ */}
        {dm.tensionsToResolve.length > 0 && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Key Tensions to Resolve
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {dm.tensionsToResolve.map((t, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "1rem",
                    padding: "1.125rem 1.25rem",
                    background: "#FFFFFF",
                    border: "1px solid #E4E4E7",
                    borderRadius: 8,
                    borderLeft: "3px solid #A18343",
                  }}
                >
                  <div style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    color: "#A18343",
                    background: "rgba(161, 131, 67, 0.06)",
                    width: 28,
                    height: 28,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 6,
                    flexShrink: 0,
                    marginTop: "0.0625rem",
                  }}>
                    {i + 1}
                  </div>
                  <div>
                    <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                      {renderPlainText(t.tension)}
                    </div>
                    <div style={{ fontSize: "0.875rem", color: "#A1A1AA", marginTop: "0.25rem", lineHeight: 1.5 }}>
                      {renderPlainText(t.whyItMatters)}
                    </div>
                    {t.affectsCategories.length > 0 && (
                      <div style={{ fontSize: "0.75rem", color: "#A1A1AA", marginTop: "0.375rem", fontStyle: "italic" }}>
                        Affects: {t.affectsCategories.join(", ")}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section divider */}
        <div style={{ height: 1, background: "#F0F0F0", marginBottom: "2.75rem" }} />

        {/* ================================================================
            RECOMMENDATION
            ================================================================ */}
        {dm.recommendation && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{
              background: "#F9F7F2",
              border: "1px solid #EDE8DC",
              borderRadius: 12,
              padding: "1.75rem 2rem",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "0.875rem" }}>
                <div style={{
                  width: 32,
                  height: 32,
                  background: "rgba(77, 124, 91, 0.1)",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1rem",
                  color: "#4D7C5B",
                }}>
                  &#x2713;
                </div>
                <div style={{ fontSize: "0.875rem", fontWeight: 700, color: "#4D7C5B" }}>
                  Recommendation
                </div>
              </div>
              <p style={{ fontSize: "1rem", color: "#52525B", lineHeight: 1.75, margin: 0 }}>
                {renderPlainText(dm.recommendation)}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================
            NEXT STEPS
            ================================================================ */}
        {filteredNextSteps.length > 0 && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Next Steps
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {filteredNextSteps.map((step, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", fontSize: "0.9375rem", color: "#52525B", lineHeight: 1.5 }}>
                  <span style={{ color: "#4D7C5B", fontSize: "1rem", marginTop: "0.125rem", flexShrink: 0 }}>&rarr;</span>
                  <span>{renderPlainText(step)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================
            FOOTER
            ================================================================ */}
        <div className="no-print" style={{
          marginTop: "3rem",
          padding: "1.5rem 0",
          borderTop: "1px solid #E4E4E7",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}>
          <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>
            Decision memo ready
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button
              onClick={() => router.push("/universe")}
              style={{
                fontSize: "0.875rem",
                fontWeight: 500,
                color: "#A1A1AA",
                textDecoration: "none",
                cursor: "pointer",
                border: "none",
                background: "none",
                fontFamily: "'DM Sans', sans-serif",
                transition: "color 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "#52525B"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "#A1A1AA"; }}
            >
              Buyer Categories
            </button>
            <button
              onClick={handleDownloadPDF}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.9375rem",
                fontWeight: 600,
                color: "#FAFAFA",
                background: "#18181B",
                border: "none",
                padding: "0.625rem 1.25rem",
                borderRadius: 8,
                cursor: "pointer",
                transition: "opacity 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.85"; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
            >
              {pdfLoading ? "Generating..." : "↓ Download PDF"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
