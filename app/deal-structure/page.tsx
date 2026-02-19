"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PlanningNav } from "@/components/planning-nav";
import { useCompany } from "@/components/providers/company-provider";
import { LoadingSkeleton } from "@/components/loading-skeleton";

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
  categoryName?: string;
}

interface Leverage {
  have: string[];
  against: string[];
  canBuild: string[];
}

interface CategoryDealData {
  id: string;
  name: string;
  fitScore: number;
  structures: StructureEntry[];
  tensions: Tension[];
  leverage: Leverage;
  mentorAdvice: string | null;
  tacticalAdvice: string | null;
  dealStructure: {
    cashEquitySplit: string;
    earnoutNorms: string;
    employmentTerms: string;
  };
}

interface DealStructureData {
  companyName: string;
  categories: CategoryDealData[];
  allTensions: Tension[];
  aggregatedLeverage: Leverage;
  hasData: boolean;
}

export default function DealStructurePage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DealStructureData | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    fetchDealStructure();
  }, [selectedCompany?.id]);

  const fetchDealStructure = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/deal-structure${params}`);
      const result = await response.json();
      if (response.ok && result.data) {
        setData(result.data);
        if (result.data.categories.length > 0) {
          setSelectedCategory(result.data.categories[0].id);
        }
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(result.error || "Failed to load deal structure");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
        <AppHeader />
        <PlanningNav />
        <LoadingSkeleton
          message="Analyzing deal structures"
          subMessage="Modeling terms and negotiation dynamics for each buyer type"
          variant="dealStructure"
          isLoading={isLoading}
        />
      </div>
    );
  }

  const activeCategory = data?.categories.find((c) => c.id === selectedCategory);

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <AppHeader />
      <PlanningNav />

      <div style={{ maxWidth: 880, margin: "0 auto", padding: "0 2rem 5rem" }}>
        {/* Page Header */}
        <div style={{ padding: "2rem 0 2rem", borderBottom: "1px solid #E4E4E7", marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, letterSpacing: "-0.03em", color: "#18181B", margin: 0 }}>
            Deal Structure
          </h1>
          <div style={{ fontSize: "0.9375rem", color: "#A1A1AA", marginTop: "0.25rem" }}>
            Expected deal terms by buyer type for {data?.companyName}
          </div>
        </div>

        {error && (
          <div style={{ padding: "0.875rem 1rem", background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 8, fontSize: "1rem", fontWeight: 500, color: "#52525B", marginBottom: "2rem" }}>
            {error}
          </div>
        )}

        {!data?.hasData && (
          <div style={{ padding: "2rem", background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 10, textAlign: "center" }}>
            <p style={{ fontSize: "1rem", color: "#A1A1AA", marginBottom: "1rem" }}>
              No deal structure data available yet. Click into a buyer category to generate the analysis.
            </p>
            <button
              onClick={() => router.push("/universe")}
              style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "0.9375rem", fontWeight: 600, color: "#FAFAFA", background: "#18181B", border: "none", padding: "0.625rem 1.25rem", borderRadius: 8, cursor: "pointer" }}
            >
              Go to Buyer Categories
            </button>
          </div>
        )}

        {data?.hasData && (
          <>
            {/* Category Tabs */}
            <div style={{ display: "flex", gap: "0.25rem", marginBottom: "2.75rem" }}>
              {data.categories.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    style={{
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: "0.875rem",
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? "#18181B" : "#A1A1AA",
                      background: isActive ? "#F4F4F3" : "none",
                      border: "none",
                      padding: "0.5rem 0.875rem",
                      borderRadius: 6,
                      cursor: "pointer",
                      transition: "all 0.15s",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                    }}
                    onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = "#52525B"; }}
                    onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = "#A1A1AA"; }}
                  >
                    {cat.name}
                    <span style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: "0.75rem",
                      fontWeight: 500,
                      color: isActive ? "#52525B" : "#A1A1AA",
                      opacity: 0.7,
                    }}>
                      {cat.fitScore}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeCategory && (
              <>
                {/* Deal Structure Card */}
                <div style={{ marginBottom: "2.75rem" }}>
                  <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
                    Expected Structure: {activeCategory.name}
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
                      const raw = activeCategory.structures[0]?.upfrontCashRange || activeCategory.dealStructure.cashEquitySplit || "Varies by deal";
                      const commaIdx = raw.indexOf(",");
                      const titleRaw = commaIdx > 0 ? raw.substring(0, commaIdx) : raw;
                      const title = titleRaw.replace(/\b[a-z]/g, (c) => c.toUpperCase());
                      const detail = commaIdx > 0 ? raw : null;
                      return (
                        <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", borderRight: "1px solid #F0F0F0" }}>
                          <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.06em", textTransform: "uppercase" as const, marginBottom: "0.625rem" }}>
                            Cash vs. Equity
                          </div>
                          <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                            {title}
                          </div>
                          <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", lineHeight: 1.5, marginTop: "0.5rem" }}>
                            {detail && <span>{detail}. </span>}
                            {activeCategory.structures[0]?.rationale}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Earnout */}
                    {(() => {
                      const likelihood = activeCategory.structures[0]?.earnoutLikelihood;
                      const earnoutTitle = likelihood
                        ? likelihood.charAt(0).toUpperCase() + likelihood.slice(1) + " Likelihood"
                        : "TBD";
                      // earnoutNorms may contain raw markdown — strip it for subtext
                      const rawNorms = activeCategory.dealStructure.earnoutNorms || "";
                      const cleanNorms = rawNorms.replace(/[⚠️*#]+/g, "").replace(/Earnout Likelihood:\s*/gi, "").replace(/^(High|Medium|Low)\s+/i, "").replace(/\s+/g, " ").trim();
                      const tacticalRaw = activeCategory.tacticalAdvice || "";
                      // Deduplicate: if cleanNorms is essentially the same as tacticalAdvice, only show one
                      const subtextParts: string[] = [];
                      if (cleanNorms && cleanNorms !== tacticalRaw) subtextParts.push(cleanNorms);
                      if (tacticalRaw) subtextParts.push(tacticalRaw);
                      const subtext = subtextParts.length > 0 ? subtextParts.join(" ") : null;
                      return (
                        <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", borderRight: "1px solid #F0F0F0" }}>
                          <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.06em", textTransform: "uppercase" as const, marginBottom: "0.625rem" }}>
                            Earnout
                          </div>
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
                      const raw = activeCategory.structures[0]?.retentionExpectation || activeCategory.dealStructure.employmentTerms || "Negotiated case-by-case";
                      const splitMatch = raw.match(/^(.+?\b(?:months?|years?)\b)(.*)/i);
                      const titleRaw = splitMatch ? splitMatch[1] : raw;
                      const title = titleRaw.replace(/\bmonth\b/gi, "Months").replace(/\byear\b/gi, "Years").replace(/\b[a-z]/g, (c) => c.toUpperCase());
                      const rest = splitMatch?.[2]?.replace(/^\s*(?:with|,)\s*/i, "").trim() || null;
                      return (
                        <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column" }}>
                          <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.06em", textTransform: "uppercase" as const, marginBottom: "0.625rem" }}>
                            Retention
                          </div>
                          <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                            {title}
                          </div>
                          <div style={{ fontSize: "0.8125rem", color: "#A1A1AA", lineHeight: 1.5, marginTop: "0.5rem" }}>
                            {rest && <span>{rest.charAt(0).toUpperCase() + rest.slice(1)}. </span>}
                            {activeCategory.mentorAdvice}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Tensions */}
                {activeCategory.tensions.length > 0 && (
                  <div style={{ marginBottom: "2.75rem" }}>
                    <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "-0.02em", color: "#18181B" }}>
                      Tensions to Navigate
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                      {[...activeCategory.tensions]
                        .sort((a, b) => a.rank - b.rank)
                        .map((tension, i) => (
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
                            {/* Numbered badge */}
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
                              {tension.rank}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", lineHeight: 1.4 }}>
                                  {tension.statement}
                                </div>
                                {tension.severity && (
                                  <span style={{
                                    fontSize: "0.6875rem",
                                    fontWeight: 600,
                                    padding: "0.1rem 0.375rem",
                                    borderRadius: 4,
                                    color: tension.severity.toLowerCase() === "high" ? "#A18343" : "#A1A1AA",
                                    background: tension.severity.toLowerCase() === "high" ? "rgba(161, 131, 67, 0.06)" : "#F4F4F3",
                                    textTransform: "uppercase" as const,
                                    letterSpacing: "0.03em",
                                  }}>
                                    {tension.severity}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: "0.875rem", color: "#A1A1AA", marginTop: "0.25rem", lineHeight: 1.5 }}>
                                {tension.whyItMatters}
                              </div>

                              {/* Options */}
                              {tension.options.length > 0 && (
                                <div style={{ marginTop: "0.625rem", paddingTop: "0.5rem", borderTop: "1px solid #F0F0F0" }}>
                                  <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#A1A1AA", marginBottom: "0.375rem", letterSpacing: "0.03em" }}>
                                    Options:
                                  </div>
                                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                                    {tension.options.map((opt, j) => (
                                      <div key={j} style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", fontSize: "0.8125rem", color: "#52525B", lineHeight: 1.5 }}>
                                        <span style={{ color: "#A1A1AA", flexShrink: 0, marginTop: "0.125rem" }}>&rarr;</span>
                                        <span>{opt}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
