"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { LoadingSkeleton } from "@/components/loading-skeleton";

interface ExampleBuyer {
  name: string;
  rationale: string;
  maActivity?: string;
}

interface StructureEntry {
  buyerType: string;
  upfrontCashRange: string;
  earnoutLikelihood: string;
  retentionExpectation: string;
  rationale: string;
}

interface Tension {
  statement: string;
  whyItMatters: string;
  options: string[];
  rank: number;
  severity?: string;
}

interface Leverage {
  have: string[];
  against: string[];
  canBuild: string[];
  leverageScore?: number;
  tacticalAdvice?: string;
}

interface PrepItem {
  action: string;
  priority: "high" | "medium" | "low";
  timeline: string;
  rationale: string;
  whyItMatters?: string;
  whatToBuild?: string;
  mentorTip?: string;
  improve?: string;
  targetGood?: string;
  targetMinimumViable?: string;
  currentState?: string | null;
  type?: string;
  buyerCategory?: string;
}

interface DealStructure {
  cashEquitySplit: string;
  earnoutNorms: string;
  employmentTerms: string;
}

interface DeepDiveData {
  categoryId: string;
  categoryName: string;
  companyName: string;
  fitScore: number;
  fitReasoning?: string;
  buyerThesis: string;
  dealStructure: DealStructure;
  structures: StructureEntry[];
  tensions: Tension[];
  leverage: Leverage;
  mentorAdvice: string | null;
  prepRoadmap: PrepItem[];
  recentDeals: Array<{ acquirer: string; target: string; date: string; rationale: string }>;
  strengths: string[];
  gaps: string[];
  exampleBuyers: ExampleBuyer[];
  description?: string;
}

function getFitLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

function getScoreBadgeStyle(score: number): React.CSSProperties {
  const base: React.CSSProperties = {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: "1.5rem",
    fontWeight: 600,
    width: 60,
    height: 60,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    flexShrink: 0,
  };
  if (score >= 75) {
    return { ...base, color: "#4D7C5B", background: "#F3F7F4", border: "1px solid rgba(77, 124, 91, 0.2)" };
  }
  if (score >= 60) {
    return { ...base, color: "#A18343", background: "#FAF7F1", border: "1px solid rgba(161, 131, 67, 0.2)" };
  }
  return { ...base, color: "#A1A1AA", background: "#F4F4F3", border: "1px solid #E4E4E7" };
}

function getFitPillStyle(score: number): React.CSSProperties {
  const base: React.CSSProperties = {
    display: "inline-block",
    fontSize: "0.8125rem",
    fontWeight: 600,
    padding: "0.2rem 0.625rem",
    borderRadius: 100,
    marginTop: "0.5rem",
  };
  if (score >= 75) {
    return { ...base, color: "#4D7C5B", background: "#F3F7F4" };
  }
  if (score >= 60) {
    return { ...base, color: "#A18343", background: "#FAF7F1" };
  }
  return { ...base, color: "#A1A1AA", background: "#F4F4F3" };
}

export default function CategoryDeepDivePage() {
  const router = useRouter();
  const params = useParams();
  const categoryId = params.categoryId as string;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DeepDiveData | null>(null);
  const [generatingStartedAt, setGeneratingStartedAt] = useState<number | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Loading message that changes over time
  const getLoadingMessage = () => {
    if (!generatingStartedAt) return "Researching buyer category";
    const elapsed = (Date.now() - generatingStartedAt) / 1000;
    if (elapsed < 60) return "Generating deep dive...";
    if (elapsed < 120) return "Still working... this can take a minute for complex companies";
    return "Almost there...";
  };

  const getLoadingSubMessage = () => {
    if (!generatingStartedAt) return "Loading your analysis";
    const elapsed = (Date.now() - generatingStartedAt) / 1000;
    if (elapsed < 60) return "Building strategic analysis, deal structure, and prep roadmap";
    if (elapsed < 120) return "Running multiple AI models in parallel";
    return "Finalizing your deep dive analysis";
  };

  // Poll GET until data appears, generation fails, or timeout
  const startPolling = () => {
    if (pollRef.current) return; // already polling
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/universe/${categoryId}`);
        if (!res.ok) return; // keep polling on transient errors
        const result = await res.json();
        if (result.data) {
          // Data is ready!
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setData(result.data);
          setIsLoading(false);
          setGeneratingStartedAt(null);
        } else if (result.generationFailed) {
          // Server marked generation as failed — stop polling, show retry
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setError("Generation failed. Please try again.");
          setIsLoading(false);
          setGeneratingStartedAt(null);
        }
        // If generating or needsGeneration, keep polling
      } catch {
        // Network error during poll — keep polling silently
      }
    }, 2000);
  };

  // Cleanup polling on unmount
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
    if (categoryId) {
      fetchDeepDive();
    }
  }, [categoryId]);

  const triggerGeneration = () => {
    setGeneratingStartedAt(Date.now());
    // Fire POST to trigger generation — don't await, it runs to completion on Vercel
    // but the client connection may timeout. Polling detects the result.
    fetch(`/api/universe/${categoryId}`, { method: "POST" })
      .then((res) => {
        if (!res.ok && res.status !== 408) {
          // Non-timeout server error (401, 404, 500) — POST definitively failed
          // Don't stop polling immediately though; the __FAILED__ sentinel
          // will be detected by the next poll cycle
          console.warn(`[Deep Dive] POST returned ${res.status}`);
        }
      })
      .catch(() => {
        // Network timeout or disconnect — this is expected on Vercel.
        // Generation may still be running server-side. Keep polling.
      });
    startPolling();
  };

  const retryGeneration = async () => {
    setError(null);
    setIsLoading(true);
    // Delete the failed record so POST can create a fresh one
    try {
      await fetch(`/api/universe/${categoryId}/reset`, { method: "POST" });
    } catch {
      // If reset fails, POST will see the __FAILED__ record and skip —
      // the user would need to refresh. This is a rare edge case.
    }
    triggerGeneration();
  };

  const fetchDeepDive = async () => {
    try {
      const response = await fetch(`/api/universe/${categoryId}`);
      const result = await response.json();

      if (response.ok && result.data) {
        // Deep dive already exists — render immediately
        setData(result.data);
        setIsLoading(false);
      } else if (response.ok && result.generating) {
        // Generation already in progress (another tab or previous attempt)
        setGeneratingStartedAt(Date.now());
        startPolling();
      } else if (response.ok && result.generationFailed) {
        // Previous generation failed — show retry
        setError("Generation failed. Please try again.");
        setIsLoading(false);
      } else if (response.ok && result.needsGeneration) {
        // No deep dive yet — fire generation and start polling
        triggerGeneration();
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(result.error || "Failed to load deep dive");
        setIsLoading(false);
      }
    } catch {
      setError("Network error. Please try again.");
      setIsLoading(false);
    }
  };

  const [pdfLoading, setPdfLoading] = useState(false);

  const handleDownloadPDF = async () => {
    if (!data || pdfLoading) return;
    setPdfLoading(true);
    try {
      const { pdf } = await import("@react-pdf/renderer");
      const { DeepDivePdf } = await import("@/lib/pdf/deep-dive-pdf");

      const thesis = parseBuyerThesis(data.buyerThesis || "");
      const pdfData = {
        categoryName: data.categoryName,
        companyName: data.companyName,
        fitScore: data.fitScore,
        description: data.description,
        buyerThesis: {
          acquisitionCase: thesis.acquisitionCase,
          whyThisCategory: thesis.whyThisCategory,
        },
        strengths: data.strengths || [],
        gaps: data.gaps || [],
        exampleBuyers: (data.exampleBuyers || []) as ExampleBuyer[],
        dealStructure: data.dealStructure || {
          cashEquitySplit: "",
          earnoutNorms: "",
          employmentTerms: "",
        },
        structures: data.structures || [],
        tensions: data.tensions || [],
        leverage: data.leverage || { have: [], against: [], canBuild: [], tacticalAdvice: undefined },
        mentorAdvice: data.mentorAdvice,
        prepRoadmap: data.prepRoadmap || [],
      };

      const blob = await pdf(<DeepDivePdf data={pdfData} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${data.companyName || "ExitClarity"}_${data.categoryName || "DeepDive"}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("[Deep Dive PDF] Download failed:", err);
      setError("PDF download failed. Please try again.");
    } finally {
      setPdfLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
        <AppHeader />
        <LoadingSkeleton
          message={getLoadingMessage()}
          subMessage={getLoadingSubMessage()}
          variant="deepDive"
          isLoading={isLoading}
        />
      </div>
    );
  }

  // Parse data
  const thesisSections = parseBuyerThesis(data?.buyerThesis || "");
  const thesisText = [thesisSections.acquisitionCase, thesisSections.whyThisCategory]
    .filter(Boolean)
    .join(" ");
  const sortedTensions = [...(data?.tensions || [])].sort((a, b) => a.rank - b.rank);
  const highPrepItems = (data?.prepRoadmap || []).filter((p) => p.priority === "high");
  const otherPrepItems = (data?.prepRoadmap || []).filter((p) => p.priority !== "high");
  const leverageHave = data?.leverage?.have || [];
  const leverageAgainst = data?.leverage?.against || [];
  const leverageScore = data?.leverage?.leverageScore ?? 50;
  const fitScore = data?.fitScore ?? 0;

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <div className="no-print">
        <AppHeader />
      </div>

      <div style={{ maxWidth: 880, margin: "0 auto", padding: "0 2rem 5rem" }}>
        {/* ================================================================
            PAGE HEADER
            ================================================================ */}
        <div style={{
          padding: "2rem 0 2rem",
          borderBottom: "1px solid #E4E4E7",
          marginBottom: "2.5rem",
        }}>
          {/* Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "1rem", fontSize: "0.875rem" }}>
            <button
              onClick={() => router.push("/universe")}
              style={{
                color: "#A1A1AA",
                textDecoration: "none",
                cursor: "pointer",
                border: "none",
                background: "none",
                fontSize: "0.875rem",
                fontFamily: "'DM Sans', sans-serif",
                padding: 0,
                transition: "color 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "#52525B"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "#A1A1AA"; }}
            >
              &larr; All Categories
            </button>
          </div>

          {/* Main header row */}
          <div style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "2rem",
          }}>
            {/* Title group: score badge + title + fit pill */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem", flex: 1 }}>
              <div style={getScoreBadgeStyle(fitScore)}>
                {fitScore}
              </div>
              <div>
                <h1 style={{
                  fontSize: "1.75rem",
                  fontWeight: 700,
                  letterSpacing: "-0.03em",
                  lineHeight: 1.25,
                  color: "#18181B",
                  margin: 0,
                }}>
                  {data?.categoryName}
                </h1>
                <span style={getFitPillStyle(fitScore)}>
                  {getFitLabel(fitScore)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0, marginTop: "0.5rem" }}>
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

        {/* Error display */}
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
            justifyContent: "space-between",
            gap: "1rem",
          }}>
            <span>{error}</span>
            {error.includes("try again") && (
              <button
                onClick={retryGeneration}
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

        {/* ================================================================
            1. STRATEGIC THESIS
            ================================================================ */}
        <div style={{ marginBottom: "2.75rem" }}>
          <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
            Strategic Thesis
          </div>
          <div style={{
            background: "#FFFFFF",
            border: "1px solid #E4E4E7",
            borderRadius: 10,
            padding: "1.5rem 1.75rem",
          }}>
            <p style={{ fontSize: "1.0625rem", color: "#52525B", lineHeight: 1.75, margin: 0 }}>
              {thesisText || data?.fitReasoning || "No thesis available."}
            </p>
          </div>
        </div>

        {/* ================================================================
            2. BUYER SIGNALS — TWO COLUMNS
            ================================================================ */}
        {((data?.strengths?.length ?? 0) > 0 || (data?.gaps?.length ?? 0) > 0) && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Buyer Signals
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              {/* What They'd Value */}
              <div>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  marginBottom: "0.75rem",
                  paddingBottom: "0.5rem",
                  borderBottom: "1px solid #F0F0F0",
                }}>
                  <div style={{
                    fontSize: "1rem",
                    width: 24,
                    height: 24,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 6,
                    fontWeight: 600,
                    flexShrink: 0,
                    color: "#4D7C5B",
                    background: "#F3F7F4",
                  }}>
                    &#x2197;
                  </div>
                  <span style={{
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    color: "#A1A1AA",
                    letterSpacing: "0.03em",
                    textTransform: "uppercase" as const,
                  }}>
                    What They&apos;d Value
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                  {(data?.strengths || []).map((item, i) => (
                    <div key={i} style={{
                      padding: "0.875rem 1rem",
                      borderRadius: 8,
                      fontSize: "0.9375rem",
                      lineHeight: 1.55,
                      color: "#52525B",
                      background: "#F3F7F4",
                    }}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              {/* What They'd Probe */}
              <div>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  marginBottom: "0.75rem",
                  paddingBottom: "0.5rem",
                  borderBottom: "1px solid #F0F0F0",
                }}>
                  <div style={{
                    fontSize: "1rem",
                    width: 24,
                    height: 24,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 6,
                    fontWeight: 600,
                    flexShrink: 0,
                    color: "#A18343",
                    background: "#FAF7F1",
                  }}>
                    &#x2198;
                  </div>
                  <span style={{
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    color: "#A1A1AA",
                    letterSpacing: "0.03em",
                    textTransform: "uppercase" as const,
                  }}>
                    What They&apos;d Probe
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                  {(data?.gaps || []).map((item, i) => (
                    <div key={i} style={{
                      padding: "0.875rem 1rem",
                      borderRadius: 8,
                      fontSize: "0.9375rem",
                      lineHeight: 1.55,
                      color: "#52525B",
                      background: "#FAF7F1",
                    }}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            3. LEVERAGE POSITION
            ================================================================ */}
        {(leverageHave.length > 0 || leverageAgainst.length > 0) && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Your Leverage Position
            </div>

            {/* Leverage bar */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "1rem",
              padding: "1.25rem 1.5rem",
              background: "#FFFFFF",
              border: "1px solid #E4E4E7",
              borderRadius: 10,
              marginBottom: "1.25rem",
            }}>
              <span style={{
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "#A1A1AA",
                whiteSpace: "nowrap",
                letterSpacing: "0.03em",
                textTransform: "uppercase" as const,
              }}>Low</span>
              <div style={{ flex: 1, height: 10, background: "#F4F4F3", borderRadius: 100, position: "relative" }}>
                <div style={{
                  height: "100%",
                  borderRadius: 100,
                  background: "linear-gradient(90deg, #A18343 0%, #4D7C5B 100%)",
                  width: `${leverageScore}%`,
                }} />
              </div>
              <span style={{
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "#A1A1AA",
                whiteSpace: "nowrap",
                letterSpacing: "0.03em",
                textTransform: "uppercase" as const,
              }}>High</span>
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "#18181B",
                whiteSpace: "nowrap",
              }}>{leverageScore} / 100</span>
            </div>

            {/* Leverage grid — two columns with vertical divider */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 0,
              background: "#FFFFFF",
              border: "1px solid #E4E4E7",
              borderRadius: 10,
              overflow: "hidden",
            }}>
              {/* Working For You */}
              <div style={{ padding: "1.25rem 1.5rem", borderRight: "1px solid #F0F0F0" }}>
                <div style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "#A1A1AA",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase" as const,
                  marginBottom: "0.875rem",
                  paddingBottom: "0.5rem",
                  borderBottom: "1px solid #F0F0F0",
                }}>
                  Working For You
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                  {leverageHave.map((item, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "0.625rem", fontSize: "0.9375rem", lineHeight: 1.5, color: "#52525B" }}>
                      <span style={{ fontWeight: 700, fontSize: "1rem", flexShrink: 0, marginTop: "-0.0625rem", lineHeight: 1.5, color: "#4D7C5B" }}>+</span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Working Against You */}
              <div style={{ padding: "1.25rem 1.5rem" }}>
                <div style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "#A1A1AA",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase" as const,
                  marginBottom: "0.875rem",
                  paddingBottom: "0.5rem",
                  borderBottom: "1px solid #F0F0F0",
                }}>
                  Working Against You
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                  {leverageAgainst.map((item, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "0.625rem", fontSize: "0.9375rem", lineHeight: 1.5, color: "#52525B" }}>
                      <span style={{ fontWeight: 700, fontSize: "1rem", flexShrink: 0, marginTop: "-0.0625rem", lineHeight: 1.5, color: "#A18343" }}>&ndash;</span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ──────── Section Divider ──────── */}
        <div style={{ height: 1, background: "#F0F0F0", marginBottom: "2.75rem" }} />

        {/* ================================================================
            4. DEAL STRUCTURE — Three-cell card
            ================================================================ */}
        <div style={{ marginBottom: "2.75rem" }}>
          <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
            Deal Structure
          </div>
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 0,
            background: "#FFFFFF",
            border: "1px solid #E4E4E7",
            borderRadius: 10,
            overflow: "hidden",
          }}>
            {/* Cash vs. Equity */}
            {(() => {
              const raw = data?.structures?.[0]?.upfrontCashRange || "Varies";
              const commaIdx = raw.indexOf(",");
              const titleRaw = commaIdx > 0 ? raw.substring(0, commaIdx) : raw;
              const title = titleRaw.replace(/\b[a-z]/g, (c) => c.toUpperCase());
              const detail = commaIdx > 0 ? raw : null;
              return (
                <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", borderRight: "1px solid #F0F0F0" }}>
                  <div style={{
                    fontSize: "0.6875rem",
                    fontWeight: 600,
                    color: "#A1A1AA",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase" as const,
                    marginBottom: "0.625rem",
                  }}>Cash vs. Equity</div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                    {title}
                  </div>
                  <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", lineHeight: 1.5, marginTop: "0.5rem" }}>
                    {detail && <span>{detail}. </span>}
                    {data?.structures?.[0]?.rationale}
                  </div>
                </div>
              );
            })()}

            {/* Earnout */}
            {(() => {
              const likelihood = data?.structures?.[0]?.earnoutLikelihood;
              const earnoutTitle = likelihood
                ? likelihood.charAt(0).toUpperCase() + likelihood.slice(1) + " Likelihood"
                : "TBD";
              // Use tacticalAdvice directly. For old DB data where it's missing,
              // fall back to earnoutNorms with the "⚠️ **Earnout Likelihood:** High" prefix stripped.
              const subtext = data?.leverage?.tacticalAdvice
                || (() => {
                  const raw = data?.dealStructure?.earnoutNorms || "";
                  // Strip everything before and including the double newline (old format: "{prefix}\n\n{content}")
                  const nlIdx = raw.indexOf("\n\n");
                  return nlIdx >= 0 ? raw.substring(nlIdx + 2).trim() : raw.replace(/[⚠️*#]+/g, "").replace(/Earnout Likelihood:\s*(High|Medium|Low)\s*/gi, "").trim();
                })()
                || null;
              return (
                <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", borderRight: "1px solid #F0F0F0" }}>
                  <div style={{
                    fontSize: "0.6875rem",
                    fontWeight: 600,
                    color: "#A1A1AA",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase" as const,
                    marginBottom: "0.625rem",
                  }}>Earnout</div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                    {earnoutTitle}
                  </div>
                  {subtext && (
                    <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", lineHeight: 1.5, marginTop: "0.5rem" }}>
                      {subtext}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Retention */}
            {(() => {
              const raw = data?.structures?.[0]?.retentionExpectation || "TBD";
              const splitMatch = raw.match(/^(.+?\b(?:months?|years?)\b)(.*)/i);
              const titleRaw = splitMatch ? splitMatch[1] : raw;
              const title = titleRaw.replace(/\bmonth\b/gi, "Months").replace(/\byear\b/gi, "Years").replace(/\b[a-z]/g, (c) => c.toUpperCase());
              const rest = splitMatch?.[2]?.replace(/^\s*(?:with|,)\s*/i, "").trim() || null;
              return (
                <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column" }}>
                  <div style={{
                    fontSize: "0.6875rem",
                    fontWeight: 600,
                    color: "#A1A1AA",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase" as const,
                    marginBottom: "0.625rem",
                  }}>Retention</div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                    {title}
                  </div>
                  <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", lineHeight: 1.5, marginTop: "0.5rem" }}>
                    {rest && <span>{rest.charAt(0).toUpperCase() + rest.slice(1)}. </span>}
                    {data?.mentorAdvice}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* ================================================================
            5. TENSIONS TO NAVIGATE
            ================================================================ */}
        {sortedTensions.length > 0 && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Tensions to Navigate
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {sortedTensions.map((tension, i) => (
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
                  {/* Amber numbered badge */}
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
                      {tension.statement}
                    </div>
                    <div style={{ fontSize: "0.875rem", color: "#A1A1AA", marginTop: "0.25rem", lineHeight: 1.5 }}>
                      {tension.whyItMatters}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ──────── Section Divider ──────── */}
        <div style={{ height: 1, background: "#F0F0F0", marginBottom: "2.75rem" }} />

        {/* ================================================================
            6. EXAMPLE BUYERS — Three-column grid
            ================================================================ */}
        {data?.exampleBuyers && data.exampleBuyers.length > 0 && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Example Buyers
            </div>
            <div style={{
              display: "grid",
              gridTemplateColumns: data.exampleBuyers.length >= 3 ? "1fr 1fr 1fr" : data.exampleBuyers.length === 2 ? "1fr 1fr" : "1fr",
              gap: "0.75rem",
            }}>
              {(data.exampleBuyers as ExampleBuyer[]).map((buyer, i) => (
                <div key={i} style={{
                  padding: "1.125rem 1.25rem",
                  background: "#FFFFFF",
                  border: "1px solid #E4E4E7",
                  borderRadius: 8,
                }}>
                  <div style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.5rem", color: "#18181B" }}>
                    {buyer.name}
                  </div>
                  <div style={{ fontSize: "0.875rem", color: "#52525B", lineHeight: 1.5 }}>
                    {buyer.rationale}
                  </div>
                  {buyer.maActivity && (
                    <div style={{ fontSize: "0.75rem", color: "#A1A1AA", fontStyle: "italic", marginTop: "0.25rem", lineHeight: 1.4 }}>
                      {buyer.maActivity}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================
            7. PREPARATION ROADMAP
            ================================================================ */}
        {(highPrepItems.length > 0 || otherPrepItems.length > 0) && (
          <div style={{ marginBottom: "2.75rem" }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
              Preparation Roadmap
            </div>

            {/* High Priority */}
            {highPrepItems.length > 0 && (
              <div style={{ marginBottom: "1.5rem" }}>
                <div style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "#A1A1AA",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase" as const,
                  marginBottom: "0.625rem",
                }}>
                  High Priority
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {highPrepItems.map((item, i) => (
                    <div key={i} style={{
                      padding: "1rem 1.25rem",
                      borderRadius: 8,
                      borderLeft: "3px solid #4D7C5B",
                      background: "#FFFFFF",
                      borderTop: "1px solid #E4E4E7",
                      borderRight: "1px solid #E4E4E7",
                      borderBottom: "1px solid #E4E4E7",
                    }}>
                      <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>
                        {item.improve || item.action}
                      </div>
                      <div style={{ fontSize: "0.875rem", color: "#A1A1AA", marginTop: "0.25rem", lineHeight: 1.5 }}>
                        {item.whyItMatters || item.rationale}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Additional */}
            {otherPrepItems.length > 0 && (
              <div>
                <div style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "#A1A1AA",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase" as const,
                  marginBottom: "0.625rem",
                }}>
                  Additional
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {otherPrepItems.map((item, i) => (
                    <div key={i} style={{
                      padding: "1rem 1.25rem",
                      borderRadius: 8,
                      borderLeft: "3px solid #E4E4E7",
                      background: "#F4F4F3",
                    }}>
                      <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>
                        {item.improve || item.action}
                      </div>
                      <div style={{ fontSize: "0.875rem", color: "#A1A1AA", marginTop: "0.25rem", lineHeight: 1.5 }}>
                        {item.whyItMatters || item.rationale}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ──────── Section Divider ──────── */}
        <div style={{ height: 1, background: "#F0F0F0", marginBottom: "2.75rem" }} />

        {/* ================================================================
            8. MENTOR ADVICE
            ================================================================ */}
        {data?.mentorAdvice && (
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
                  background: "rgba(161, 131, 67, 0.1)",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1rem",
                }}>
                  &#x1F4A1;
                </div>
                <div style={{ fontSize: "0.875rem", fontWeight: 700, color: "#A18343" }}>
                  Mentor Advice
                </div>
              </div>
              <p style={{ fontSize: "1rem", color: "#52525B", lineHeight: 1.75, margin: 0 }}>
                {data.mentorAdvice}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================
            FOOTER BAR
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
            Deep dive complete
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
              All Categories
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

        {/* ================================================================
            WHAT'S NEXT?
            ================================================================ */}
        <div className="no-print" style={{ marginTop: "2.5rem", textAlign: "center" }}>
          <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "0.25rem", color: "#18181B" }}>
            What&apos;s next?
          </div>
          <div style={{ fontSize: "0.875rem", color: "#A1A1AA", marginBottom: "1.25rem" }}>
            You&apos;ve explored {data?.categoryName}. Keep going.
          </div>
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.625rem",
            maxWidth: 600,
            margin: "0 auto",
          }}>
            <div
              onClick={() => router.push("/prep")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.875rem",
                padding: "1rem 1.125rem",
                background: "#F4F4F3",
                borderRadius: 8,
                textDecoration: "none",
                color: "inherit",
                cursor: "pointer",
                textAlign: "left",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#EBEBEA"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "#F4F4F3"; }}
            >
              <div style={{
                width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
                background: "#FFFFFF", borderRadius: 8, fontSize: "0.875rem", flexShrink: 0,
              }}>&#x1F4CB;</div>
              <div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>Prepare for this buyer</div>
                <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", marginTop: "0.125rem" }}>Full prep roadmap across all categories</div>
              </div>
            </div>

            <div
              onClick={() => router.push("/deal-structure")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.875rem",
                padding: "1rem 1.125rem",
                background: "#F4F4F3",
                borderRadius: 8,
                textDecoration: "none",
                color: "inherit",
                cursor: "pointer",
                textAlign: "left",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#EBEBEA"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "#F4F4F3"; }}
            >
              <div style={{
                width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
                background: "#FFFFFF", borderRadius: 8, fontSize: "0.875rem", flexShrink: 0,
              }}>&#x2696;&#xFE0F;</div>
              <div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>Understand the deal</div>
                <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", marginTop: "0.125rem" }}>Compare deal structures across buyers</div>
              </div>
            </div>

            <div
              onClick={() => router.push("/universe")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.875rem",
                padding: "1rem 1.125rem",
                background: "#F4F4F3",
                borderRadius: 8,
                textDecoration: "none",
                color: "inherit",
                cursor: "pointer",
                textAlign: "left",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#EBEBEA"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "#F4F4F3"; }}
            >
              <div style={{
                width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
                background: "#FFFFFF", borderRadius: 8, fontSize: "0.875rem", flexShrink: 0,
              }}>&#x1F50D;</div>
              <div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>Explore another buyer</div>
                <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", marginTop: "0.125rem" }}>Browse all buyer categories</div>
              </div>
            </div>

            <div
              onClick={() => router.push("/memo")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.875rem",
                padding: "1rem 1.125rem",
                background: "#F4F4F3",
                borderRadius: 8,
                textDecoration: "none",
                color: "inherit",
                cursor: "pointer",
                textAlign: "left",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#EBEBEA"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "#F4F4F3"; }}
            >
              <div style={{
                width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
                background: "#FFFFFF", borderRadius: 8, fontSize: "0.875rem", flexShrink: 0,
              }}>&#x1F4CA;</div>
              <div>
                <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B" }}>Compare &amp; Decide</div>
                <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", marginTop: "0.125rem" }}>Side-by-side comparison memo</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Parse the markdown buyer thesis into sections for display
function parseBuyerThesis(thesis: string): {
  acquisitionCase: string;
  whyThisCategory: string;
  constraintFlip: string;
  whatTheyBuy: string[];
  bottomLine: string;
} {
  const sections: Record<string, string> = {};
  const normalizedText = thesis.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const parts = normalizedText.split(/^##\s+/gm);

  for (const part of parts) {
    if (!part.trim()) continue;
    const lines = part.split("\n");
    const header = lines[0].trim().toLowerCase();
    const content = lines
      .slice(1)
      .join("\n")
      .trim()
      .replace(/\*\*/g, "");

    if (header.includes("acquisition case")) {
      sections.acquisitionCase = content;
    } else if (header.includes("why") && header.includes("specifically")) {
      sections.whyThisCategory = content;
    } else if (header.includes("constraint")) {
      sections.constraintFlip = content;
    } else if (header.includes("what they")) {
      sections.whatTheyBuy = content;
    } else if (header.includes("bottom line")) {
      sections.bottomLine = content;
    }
  }

  // Combine acquisition case with constraint flip for a richer narrative
  let fullCase = sections.acquisitionCase || "";
  if (sections.constraintFlip) {
    fullCase += (fullCase ? "\n\n" : "") + sections.constraintFlip;
  }

  return {
    acquisitionCase: fullCase,
    whyThisCategory: sections.whyThisCategory || "",
    constraintFlip: sections.constraintFlip || "",
    whatTheyBuy: sections.whatTheyBuy
      ? sections.whatTheyBuy.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.replace(/^-\s*/, ""))
      : [],
    bottomLine: sections.bottomLine || "",
  };
}
