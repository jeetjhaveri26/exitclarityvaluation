"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { useCompany } from "@/components/providers/company-provider";
import {
  Clock,
  Target,
  Lightbulb,
  Sparkles,
  Layers,
  ArrowUpDown,
  Download,
} from "lucide-react";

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

function getTypeBadgeStyle(type: string): string {
  switch (type) {
    case "Gap":
      return "bg-red-100 text-red-800 border-red-200";
    case "Strength":
      return "bg-green-100 text-green-800 border-green-200";
    case "Table Stakes":
      return "bg-gray-100 text-gray-700 border-gray-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

function getPriorityColor(priority: string): string {
  switch (priority.toLowerCase()) {
    case "high":
      return "border-red-300 text-red-700 bg-red-50";
    case "medium":
      return "border-amber-300 text-amber-700 bg-amber-50";
    case "low":
      return "border-green-300 text-green-700 bg-green-50";
    default:
      return "";
  }
}

const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };

/**
 * Deduplicate prep items that have very similar "improve" text across categories.
 * When duplicates are found, merge their buyerCategory fields.
 */
function deduplicateItems(items: PrepItem[]): PrepItem[] {
  const seen = new Map<string, PrepItem>();

  for (const item of items) {
    // Normalize: lowercase, trim, strip punctuation for matching
    const key = (item.improve || item.action)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s]/g, "");

    if (seen.has(key)) {
      // Merge: append buyer category if different
      const existing = seen.get(key)!;
      if (!existing.buyerCategory.includes(item.buyerCategory)) {
        existing.buyerCategory = `${existing.buyerCategory}, ${item.buyerCategory}`;
      }
      // Keep higher priority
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

function PrepItemCard({
  item,
  isExpanded,
  onToggle,
  showCategory,
}: {
  item: PrepItem;
  isExpanded: boolean;
  onToggle: () => void;
  showCategory: boolean;
}) {
  const hasDetails = item.whatToBuild || item.mentorTip || item.targetGood;

  return (
    <Card
      className={`transition-all ${hasDetails ? "cursor-pointer hover:border-primary/50" : ""}`}
      onClick={() => hasDetails && onToggle()}
    >
      <CardContent className="p-5">
        {/* Title — most prominent */}
        <div className="font-semibold text-[15px] leading-snug mb-2">
          {item.improve || item.action}
        </div>

        {/* Why It Matters */}
        {item.whyItMatters && (
          <p
            className={`text-sm text-muted-foreground leading-relaxed ${isExpanded ? "" : "line-clamp-2"}`}
          >
            {item.whyItMatters}
          </p>
        )}

        {/* Meta row — badges and timeline */}
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <Badge
            variant="outline"
            className={`text-[11px] ${getPriorityColor(item.priority)}`}
          >
            {item.priority.toUpperCase()}
          </Badge>
          <Badge
            variant="outline"
            className={`text-[11px] ${getTypeBadgeStyle(item.type)}`}
          >
            {item.type}
          </Badge>
          {item.timeline && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {item.timeline}
            </span>
          )}
          {showCategory && (
            <span className="text-xs text-muted-foreground/70 ml-auto">
              {item.buyerCategory}
            </span>
          )}
        </div>

        {/* Targets */}
        {(item.targetGood ||
          item.targetMinimumViable ||
          item.currentState) && (
          <div className="mt-4 p-3 bg-muted/30 rounded-lg border border-muted">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {item.targetGood && (
                <div>
                  <div className="text-[10px] font-semibold text-green-600 uppercase tracking-wider mb-0.5">
                    Target (Good)
                  </div>
                  <div className="text-xs text-foreground/80">
                    {item.targetGood}
                  </div>
                </div>
              )}
              {item.targetMinimumViable && (
                <div>
                  <div className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider mb-0.5">
                    Minimum Viable
                  </div>
                  <div className="text-xs text-foreground/80">
                    {item.targetMinimumViable}
                  </div>
                </div>
              )}
              {item.currentState && (
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
                    Current State
                  </div>
                  <div className="text-xs text-foreground/80">
                    {item.currentState}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Expanded Details */}
        {isExpanded && (
          <div className="mt-4 space-y-3">
            {item.whatToBuild && (
              <div className="p-3 bg-muted/30 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <Lightbulb className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-semibold">What to Build</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.whatToBuild}
                </p>
              </div>
            )}
            {item.mentorTip && (
              <div className="p-3 bg-muted/50 rounded-lg border">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-semibold">Mentor Tip</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.mentorTip}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function PrepRoadmapPage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PrepData | null>(null);
  const [groupMode, setGroupMode] = useState<GroupMode>("priority");
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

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

  // Collect all prep items across all categories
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

  // Deduplicated items sorted by priority
  const consolidatedItems = useMemo(() => {
    const deduped = deduplicateItems(allItems);
    return deduped.sort(
      (a, b) =>
        (priorityOrder[a.priority.toLowerCase()] ?? 2) -
        (priorityOrder[b.priority.toLowerCase()] ?? 2)
    );
  }, [allItems]);

  // Group items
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
      // Return in priority order
      const ordered: Array<{ label: string; items: PrepItem[] }> = [];
      for (const label of ["High Priority", "Medium Priority", "Low Priority"]) {
        if (groups[label]?.length) {
          ordered.push({ label, items: groups[label] });
        }
      }
      return ordered;
    } else {
      // Group by category
      const groups: Record<string, PrepItem[]> = {};
      // Use original (non-deduped) items for category grouping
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
      // Order by the category's fitScore (if we have it)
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

  // Summary counts
  const highCount = consolidatedItems.filter(
    (i) => i.priority.toLowerCase() === "high"
  ).length;
  const mediumCount = consolidatedItems.filter(
    (i) => i.priority.toLowerCase() === "medium"
  ).length;
  const lowCount = consolidatedItems.filter(
    (i) => i.priority.toLowerCase() === "low"
  ).length;

  const handleDownloadPDF = async () => {
    const { pdf } = await import("@react-pdf/renderer");
    const { PrepRoadmapPdf } = await import("@/lib/pdf/prep-roadmap-pdf");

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
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">
            Loading preparation roadmap...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        showBackButton
        backUrl="/universe"
        backLabel="Back to Buyer Categories"
      />

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-5 w-5 text-muted-foreground" />
              <h2 className="text-xl sm:text-2xl font-semibold">
                Prep Roadmap
              </h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Consolidated preparation actions across all buyer categories for{" "}
              {data?.companyName}
            </p>
          </div>

          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
              {error}
            </div>
          )}

          {!data?.hasData && (
            <Card>
              <CardContent className="p-6 text-center">
                <p className="text-muted-foreground">
                  No prep data available yet. Click into a buyer category to
                  generate the deep dive analysis first.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => router.push("/universe")}
                >
                  Go to Buyer Categories
                </Button>
              </CardContent>
            </Card>
          )}

          {data?.hasData && (
            <>
              {/* Summary Bar */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <Layers className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    {consolidatedItems.length} prep items
                  </span>
                </div>
                <Badge
                  variant="outline"
                  className="text-xs border-red-300 text-red-700 bg-red-50"
                >
                  {highCount} High
                </Badge>
                <Badge
                  variant="outline"
                  className="text-xs border-amber-300 text-amber-700 bg-amber-50"
                >
                  {mediumCount} Medium
                </Badge>
                {lowCount > 0 && (
                  <Badge
                    variant="outline"
                    className="text-xs border-green-300 text-green-700 bg-green-50"
                  >
                    {lowCount} Low
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground">
                  across {data.categories.length} categories
                </span>

                {/* Actions */}
                <div className="ml-auto flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setGroupMode(
                        groupMode === "priority" ? "category" : "priority"
                      );
                      setExpandedItem(null);
                    }}
                    className="text-xs gap-1.5"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    {groupMode === "priority"
                      ? "Group by Category"
                      : "Group by Priority"}
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleDownloadPDF}
                    className="text-xs gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Download </span>PDF
                  </Button>
                </div>
              </div>

              {/* Grouped Prep Items */}
              {groupedItems.map((group, groupIdx) => {
                const isHighPriority = group.label === "High Priority";
                return (
                  <div key={group.label} className={`space-y-4 ${groupIdx > 0 ? "mt-8" : ""}`}>
                    <div className={`flex items-baseline gap-3 pb-3 border-b-2 ${isHighPriority ? "border-red-200" : "border-muted"}`}>
                      <h3 className={`text-base font-bold tracking-tight ${isHighPriority ? "text-red-700" : "text-foreground"}`}>
                        {group.label.toUpperCase()}
                      </h3>
                      <span className="text-sm text-muted-foreground">
                        {group.items.length} {group.items.length === 1 ? "item" : "items"}
                      </span>
                    </div>
                    {group.items.map((item, i) => {
                      const key = `${group.label}-${i}`;
                      return (
                        <PrepItemCard
                          key={key}
                          item={item}
                          isExpanded={expandedItem === key}
                          onToggle={() =>
                            setExpandedItem(
                              expandedItem === key ? null : key
                            )
                          }
                          showCategory={groupMode === "priority"}
                        />
                      );
                    })}
                  </div>
                );
              })}

              {consolidatedItems.length === 0 && (
                <Card>
                  <CardContent className="p-6 text-center text-muted-foreground">
                    No prep items found. Click into buyer categories in the
                    Buyer Universe to generate the deep dive analysis.
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* Navigation Footer */}
          <Card className="border-2 border-muted">
            <CardContent className="p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs sm:text-sm text-muted-foreground">
                  Preparation actions are tailored per buyer category based on
                  what each buyer type evaluates.
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="default"
                    className="flex-1 sm:flex-none sm:h-9"
                    onClick={() => router.push("/universe")}
                  >
                    Buyer Categories
                  </Button>
                  <Button
                    variant="outline"
                    size="default"
                    className="flex-1 sm:flex-none sm:h-9"
                    onClick={() => router.push("/deal-structure")}
                  >
                    Deal Structure
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

    </div>
  );
}
