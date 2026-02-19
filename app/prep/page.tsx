"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PlanningNav } from "@/components/planning-nav";
import { useCompany } from "@/components/providers/company-provider";
import { LoadingSkeleton } from "@/components/loading-skeleton";

interface PrepItem {
  buyerCategory: string;
  improve: string;
  action: string;
  whyItMatters: string;
  targetGood: string | null;
  targetMinimumViable: string | null;
  currentState: string | null;
  type: string;
  priority: string;
  timeline: string;
  whatToBuild: string | null;
  mentorTip: string | null;
}

interface CategoryPrep {
  id: string;
  name: string;
  fitScore: number;
  prepItems: PrepItem[];
}

interface PrepData {
  companyName: string;
  categories: CategoryPrep[];
  hasData: boolean;
}

type GroupMode = "priority" | "category";

const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };

function deduplicateItems(items: PrepItem[]): PrepItem[] {
  const seen = new Map<string, PrepItem>();
  for (const item of items) {
    const key = (item.improve || item.action)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s]/g, "");
    if (seen.has(key)) {
      const existing = seen.get(key)!;
      if (!existing.buyerCategory.includes(item.buyerCategory)) {
        existing.buyerCategory = `${existing.buyerCategory}, ${item.buyerCategory}`;
      }
      if (
        (priorityOrder[item.priority.toLowerCase()] ?? 2) <
        (priorityOrder[existing.priority.toLowerCase()] ?? 2)
      ) {
        existing.priority = item.priority;
      }
    } else {
      seen.set(key, { ...item });
    }
  }
  return Array.from(seen.values());
}

function getPriorityBadgeStyle(priority: string): React.CSSProperties {
  if (priority.toLowerCase() === "high") {
    return {
      fontSize: "0.75rem",
      fontWeight: 600,
      padding: "0.15rem 0.5rem",
      borderRadius: 4,
      color: "#A18343",
      background: "rgba(161, 131, 67, 0.06)",
      letterSpacing: "0.03em",
      textTransform: "uppercase",
    };
  }
  return {
    fontSize: "0.75rem",
    fontWeight: 600,
    padding: "0.15rem 0.5rem",
    borderRadius: 4,
    color: "#A1A1AA",
    background: "#F4F4F3",
    letterSpacing: "0.03em",
    textTransform: "uppercase",
  };
}

function getTypeBadgeStyle(type: string): React.CSSProperties {
  const t = type.toLowerCase();
  if (t === "strength" || t === "strengths") {
    return {
      fontSize: "0.75rem",
      fontWeight: 600,
      padding: "0.15rem 0.5rem",
      borderRadius: 4,
      color: "#4D7C5B",
      background: "rgba(77, 124, 91, 0.06)",
      letterSpacing: "0.03em",
    };
  }
  if (t === "gap" || t === "gaps") {
    return {
      fontSize: "0.75rem",
      fontWeight: 600,
      padding: "0.15rem 0.5rem",
      borderRadius: 4,
      color: "#A18343",
      background: "rgba(161, 131, 67, 0.06)",
      letterSpacing: "0.03em",
    };
  }
  return {
    fontSize: "0.75rem",
    fontWeight: 600,
    padding: "0.15rem 0.5rem",
    borderRadius: 4,
    color: "#A1A1AA",
    background: "#F4F4F3",
    letterSpacing: "0.03em",
  };
}

export default function PrepRoadmapPage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PrepData | null>(null);
  const [groupMode, setGroupMode] = useState<GroupMode>("priority");
  const [expandedReadiness, setExpandedReadiness] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchPrep();
  }, [selectedCompany?.id]);

  const fetchPrep = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/prep${params}`);
      const result = await response.json();
      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        setData({ companyName: "", categories: [], hasData: false });
      } else {
        setError(result.error || "Failed to load prep roadmap");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const allItems = useMemo(() => {
    if (!data?.categories) return [];
    const items: PrepItem[] = [];
    for (const cat of data.categories) {
      for (const item of cat.prepItems) {
        items.push({ ...item, buyerCategory: item.buyerCategory || cat.name });
      }
    }
    return items;
  }, [data]);

  const consolidatedItems = useMemo(() => {
    const deduped = deduplicateItems(allItems);
    return deduped.sort(
      (a, b) =>
        (priorityOrder[a.priority.toLowerCase()] ?? 2) -
        (priorityOrder[b.priority.toLowerCase()] ?? 2)
    );
  }, [allItems]);

  const groupedItems = useMemo(() => {
    if (groupMode === "priority") {
      const groups: Record<string, PrepItem[]> = {};
      for (const item of consolidatedItems) {
        const key = item.priority.toLowerCase();
        const label =
          key === "high" ? "High Priority" : key === "medium" ? "Medium Priority" : "Low Priority";
        if (!groups[label]) groups[label] = [];
        groups[label].push(item);
      }
      const ordered: Array<{ label: string; items: PrepItem[] }> = [];
      for (const label of ["High Priority", "Medium Priority", "Low Priority"]) {
        if (groups[label]?.length) {
          ordered.push({ label, items: groups[label] });
        }
      }
      return ordered;
    } else {
      const groups: Record<string, PrepItem[]> = {};
      const sorted = [...allItems].sort(
        (a, b) =>
          (priorityOrder[a.priority.toLowerCase()] ?? 2) -
          (priorityOrder[b.priority.toLowerCase()] ?? 2)
      );
      for (const item of sorted) {
        const cats = item.buyerCategory.split(", ");
        for (const cat of cats) {
          if (!groups[cat]) groups[cat] = [];
          groups[cat].push(item);
        }
      }
      const catOrder = data?.categories.map((c) => c.name) || [];
      return Object.entries(groups)
        .sort(([a], [b]) => {
          const ai = catOrder.indexOf(a);
          const bi = catOrder.indexOf(b);
          return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
        })
        .map(([label, items]) => ({ label, items }));
    }
  }, [groupMode, consolidatedItems, allItems, data]);

  const highCount = consolidatedItems.filter((i) => i.priority.toLowerCase() === "high").length;
  const mediumCount = consolidatedItems.filter((i) => i.priority.toLowerCase() === "medium").length;

  const [pdfLoading, setPdfLoading] = useState(false);

  const handleDownloadPDF = async () => {
    if (pdfLoading) return;
    setPdfLoading(true);
    try {
      const { pdf } = await import("@react-pdf/renderer");
      const { PrepRoadmapPdf } = await import("@/lib/pdf/prep-roadmap-pdf");
      const lowCount = consolidatedItems.filter((i) => i.priority.toLowerCase() === "low").length;
      const pdfData = {
        companyName: data?.companyName || "ExitClarity",
        categoryCount: data?.categories.length || 0,
        items: consolidatedItems,
        highCount,
        mediumCount,
        lowCount,
      };
      const blob = await pdf(<PrepRoadmapPdf data={pdfData} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${data?.companyName || "ExitClarity"}_Prep_Roadmap.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("[Prep PDF] Download failed:", err);
      setError("PDF download failed. Please try again.");
    } finally {
      setPdfLoading(false);
    }
  };

  const toggleReadiness = (key: string) => {
    setExpandedReadiness((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
        <AppHeader />
        <PlanningNav />
        <LoadingSkeleton
          message="Building your preparation roadmap"
          subMessage="Identifying gaps and priorities across all buyer categories"
          variant="prep"
          isLoading={isLoading}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#FAFAFA" }}>
      <AppHeader />
      <PlanningNav />

      <div style={{ maxWidth: 880, margin: "0 auto", padding: "0 2rem 5rem" }}>
        {/* Page Header */}
        <div style={{ padding: "2rem 0 2rem", borderBottom: "1px solid #E4E4E7", marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, letterSpacing: "-0.03em", color: "#18181B", margin: 0 }}>
            Prep Roadmap
          </h1>
          <div style={{ fontSize: "0.9375rem", color: "#A1A1AA", marginTop: "0.25rem" }}>
            Consolidated preparation actions across all buyer categories for {data?.companyName}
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
              No prep data available yet. Click into a buyer category to generate the deep dive analysis first.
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
            {/* Stats Row */}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem", marginBottom: "2.75rem" }}>
              <span style={{ fontSize: "0.875rem", color: "#A1A1AA" }}>
                {consolidatedItems.length} prep items
              </span>
              <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "0.15rem 0.5rem", borderRadius: 4, color: "#A18343", background: "rgba(161, 131, 67, 0.06)" }}>
                {highCount} High
              </span>
              <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "0.15rem 0.5rem", borderRadius: 4, color: "#A1A1AA", background: "#F4F4F3" }}>
                {mediumCount} Medium
              </span>
              <span style={{ fontSize: "0.8125rem", color: "#A1A1AA" }}>
                across {data.categories.length} categories
              </span>

              <div style={{ marginLeft: "auto", display: "flex", gap: "0.5rem" }}>
                <button
                  onClick={() => {
                    setGroupMode(groupMode === "priority" ? "category" : "priority");
                    setExpandedReadiness(new Set());
                  }}
                  style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: "0.8125rem",
                    fontWeight: 500,
                    color: "#A1A1AA",
                    background: "none",
                    border: "1px solid #E4E4E7",
                    padding: "0.375rem 0.75rem",
                    borderRadius: 6,
                    cursor: "pointer",
                    transition: "color 0.15s",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = "#52525B"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "#A1A1AA"; }}
                >
                  {groupMode === "priority" ? "Group by Category" : "Group by Priority"}
                </button>
                <button
                  onClick={handleDownloadPDF}
                  style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    color: "#FAFAFA",
                    background: "#18181B",
                    border: "none",
                    padding: "0.5rem 1rem",
                    borderRadius: 8,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.375rem",
                    transition: "opacity 0.15s",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.85"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
                >
                  {pdfLoading ? "Generating..." : "↓ PDF"}
                </button>
              </div>
            </div>

            {/* Grouped Items */}
            {groupedItems.map((group) => (
              <div key={group.label} style={{ marginBottom: "2.75rem" }}>
                {/* Group Header */}
                <div style={{
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "#A1A1AA",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  marginBottom: "0.625rem",
                }}>
                  {group.label}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {group.items.map((item, i) => {
                    const cardKey = `${group.label}-${i}`;
                    const isHigh = item.priority.toLowerCase() === "high";
                    const hasReadiness = item.targetGood || item.targetMinimumViable || item.currentState;
                    const isReadinessOpen = expandedReadiness.has(cardKey);

                    return (
                      <div
                        key={cardKey}
                        style={{
                          padding: "1rem 1.25rem",
                          borderRadius: 8,
                          background: "#FFFFFF",
                          borderTop: "1px solid #E4E4E7",
                          borderRight: "1px solid #E4E4E7",
                          borderBottom: "1px solid #E4E4E7",
                          borderLeft: isHigh ? "3px solid #4D7C5B" : "1px solid #E4E4E7",
                        }}
                      >
                        {/* Title */}
                        <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#18181B", marginBottom: "0.375rem" }}>
                          {item.improve || item.action}
                        </div>

                        {/* Description */}
                        {item.whyItMatters && (
                          <p style={{ fontSize: "0.875rem", color: "#A1A1AA", lineHeight: 1.5, margin: 0 }}>
                            {item.whyItMatters}
                          </p>
                        )}

                        {/* Meta row: badges + timeline + category */}
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", marginTop: "0.625rem" }}>
                          <span style={getPriorityBadgeStyle(item.priority)}>
                            {item.priority.toUpperCase()}
                          </span>
                          <span style={getTypeBadgeStyle(item.type)}>
                            {item.type}
                          </span>
                          {item.timeline && (
                            <span style={{ fontSize: "0.75rem", color: "#A1A1AA" }}>
                              {item.timeline}
                            </span>
                          )}
                          {groupMode === "priority" && (
                            <span style={{ fontSize: "0.75rem", color: "#A1A1AA", marginLeft: "auto" }}>
                              {item.buyerCategory}
                            </span>
                          )}
                        </div>

                        {/* Readiness levels toggle */}
                        {hasReadiness && (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleReadiness(cardKey);
                              }}
                              style={{
                                fontFamily: "'DM Sans', sans-serif",
                                fontSize: "0.75rem",
                                fontWeight: 500,
                                color: "#A1A1AA",
                                background: "none",
                                border: "none",
                                padding: "0.375rem 0",
                                marginTop: "0.5rem",
                                cursor: "pointer",
                                transition: "color 0.15s",
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = "#52525B"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = "#A1A1AA"; }}
                            >
                              {isReadinessOpen ? "Hide readiness levels \u25B4" : "Show readiness levels \u25BE"}
                            </button>

                            {isReadinessOpen && (
                              <div style={{
                                marginTop: "0.5rem",
                                padding: "0.875rem 1rem",
                                background: "#F4F4F3",
                                borderRadius: 8,
                                display: "grid",
                                gridTemplateColumns: "1fr 1fr 1fr",
                                gap: "1rem",
                              }}>
                                {item.targetGood && (
                                  <div>
                                    <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#4D7C5B", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "0.25rem" }}>
                                      Target (Good)
                                    </div>
                                    <div style={{ fontSize: "0.8125rem", color: "#52525B", lineHeight: 1.5 }}>
                                      {item.targetGood}
                                    </div>
                                  </div>
                                )}
                                {item.targetMinimumViable && (
                                  <div>
                                    <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A18343", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "0.25rem" }}>
                                      Minimum Viable
                                    </div>
                                    <div style={{ fontSize: "0.8125rem", color: "#52525B", lineHeight: 1.5 }}>
                                      {item.targetMinimumViable}
                                    </div>
                                  </div>
                                )}
                                {item.currentState && (
                                  <div>
                                    <div style={{ fontSize: "0.6875rem", fontWeight: 600, color: "#A1A1AA", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "0.25rem" }}>
                                      Current State
                                    </div>
                                    <div style={{ fontSize: "0.8125rem", color: "#52525B", lineHeight: 1.5 }}>
                                      {item.currentState}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {consolidatedItems.length === 0 && (
              <div style={{ padding: "2rem", background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 10, textAlign: "center", color: "#A1A1AA" }}>
                No prep items found. Click into buyer categories in the Buyer Universe to generate the deep dive analysis.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
