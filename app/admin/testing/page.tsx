"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCompany } from "@/components/providers/company-provider";
import {
  Play,
  Eye,
  ExternalLink,
  Trash2,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ArrowRight,
} from "lucide-react";

// =============================================================================
// Types
// =============================================================================

interface BuyerCategorySummary {
  id: string;
  name: string;
  fitScore: number;
}

interface PreviewData {
  systemPrompt: string;
  userPrompt: string;
  systemPromptTokenEstimate: number;
  userPromptTokenEstimate: number;
  totalTokenEstimate: number;
  companyName?: string;
  categoryName?: string | null;
}

interface GenerateResult {
  success: boolean;
  stage: string;
  model?: string;
  duration: string;
  systemPrompt: string;
  userPrompt: string;
  systemPromptTokenEstimate: number;
  userPromptTokenEstimate: number;
  totalTokenEstimate: number;
  result: unknown;
}

interface StageInput {
  label: string;
  source: string;
  status: "found" | "missing";
  summary: string;
  items?: string[];
}

// =============================================================================
// Constants
// =============================================================================

const STAGES = [
  { value: "stage-2", label: "Stage 2: Buyer Categories" },
  { value: "stage-3a", label: "Stage 3A: Prep Roadmap" },
  { value: "stage-3b", label: "Stage 3B: Deal Structure" },
  { value: "stage-4a", label: "Stage 4A: Deep Dive / Value Drivers" },
  { value: "stage-4b", label: "Stage 4B: Decision Memo" },
];

const STAGE_TO_PAGE: Record<string, string> = {
  "stage-2": "/universe",
  "stage-3a": "/prep",
  "stage-3b": "/deal-structure",
  "stage-4a": "/universe",
  "stage-4b": "/memo",
};

const NEEDS_CATEGORY = new Set(["stage-3a", "stage-3b"]);

// =============================================================================
// Testing Page
// =============================================================================

export default function TestingPage() {
  const { selectedCompany } = useCompany();

  // Stage + category + model selection
  const [stage, setStage] = useState("stage-2");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [buyerCategories, setBuyerCategories] = useState<BuyerCategorySummary[]>([]);
  const [model, setModel] = useState<"sonnet" | "opus">("sonnet");

  // Preview (INPUT panel)
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [systemPromptExpanded, setSystemPromptExpanded] = useState(false);
  const [userPromptExpanded, setUserPromptExpanded] = useState(true);

  // Stage inputs (dependency visualization)
  const [stageInputs, setStageInputs] = useState<StageInput[]>([]);

  // Output (right panel)
  const [storedOutput, setStoredOutput] = useState<unknown>(null);
  const [hasStoredOutput, setHasStoredOutput] = useState(false);
  const [generateResult, setGenerateResult] = useState<GenerateResult | null>(null);

  // Loading states
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isLoadingGenerate, setIsLoadingGenerate] = useState(false);
  const [isLoadingOutput, setIsLoadingOutput] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ==================== Fetch stored output + categories ====================
  const fetchStoredOutput = useCallback(
    async (cId: string, stg: string, catId: string | null) => {
      setIsLoadingOutput(true);
      setError(null);
      try {
        const params = new URLSearchParams({ companyId: cId, stage: stg });
        if (catId) params.set("categoryId", catId);

        const res = await fetch(`/api/admin/testing?${params}`);
        const data = await res.json();

        if (res.ok) {
          setStoredOutput(data.storedOutput);
          setHasStoredOutput(data.hasOutput);
          setBuyerCategories(data.buyerCategories || []);
          // Auto-select first category if none selected
          if (!catId && data.buyerCategories?.length > 0) {
            setCategoryId(data.buyerCategories[0].id);
          }
        } else {
          setError(data.error || "Failed to load stored output");
        }
      } catch {
        setError("Network error loading stored output");
      } finally {
        setIsLoadingOutput(false);
      }
    },
    []
  );

  // ==================== Preview prompt ====================
  const fetchPreview = useCallback(
    async (cId: string, stg: string, catId: string | null) => {
      setIsLoadingPreview(true);
      try {
        const res = await fetch("/api/admin/testing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "preview-prompt",
            companyId: cId,
            stage: stg,
            categoryId: NEEDS_CATEGORY.has(stg) ? catId : undefined,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setPreviewData(data);
          if (data.stageInputs) setStageInputs(data.stageInputs);
          setSystemPromptExpanded(false);
          setUserPromptExpanded(true);
        }
      } catch {
        // Silent — input panel just stays empty
      } finally {
        setIsLoadingPreview(false);
      }
    },
    []
  );

  // Fetch stored output + auto-preview when company or stage changes
  useEffect(() => {
    if (!selectedCompany?.id) return;
    setPreviewData(null);
    setGenerateResult(null);
    setStoredOutput(null);
    setHasStoredOutput(false);
    setStageInputs([]);
    setCategoryId(null);
    // Fetch both in parallel — so you see input AND output on load
    fetchStoredOutput(selectedCompany.id, stage, null);
    fetchPreview(selectedCompany.id, stage, null);
  }, [selectedCompany?.id, stage, fetchStoredOutput, fetchPreview]);

  // Re-fetch when category changes (for stages that need it)
  useEffect(() => {
    if (!selectedCompany?.id) return;
    if (NEEDS_CATEGORY.has(stage) && categoryId) {
      fetchStoredOutput(selectedCompany.id, stage, categoryId);
      fetchPreview(selectedCompany.id, stage, categoryId);
    }
  }, [selectedCompany?.id, stage, categoryId, fetchStoredOutput, fetchPreview]);

  const handlePreview = async () => {
    if (!selectedCompany?.id) return;
    setError(null);
    await fetchPreview(selectedCompany.id, stage, categoryId);
  };

  // ==================== Generate ====================
  const handleGenerate = async () => {
    if (!selectedCompany?.id) return;

    setIsLoadingGenerate(true);
    setError(null);
    setGenerateResult(null);
    try {
      const res = await fetch("/api/admin/testing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          companyId: selectedCompany.id,
          stage,
          categoryId: NEEDS_CATEGORY.has(stage) ? categoryId : undefined,
          model,
        }),
      });
      const data = await res.json();
      // Always populate INPUT panel if prompts are returned (even on failure)
      if (data.systemPrompt && data.userPrompt) {
        setPreviewData({
          systemPrompt: data.systemPrompt,
          userPrompt: data.userPrompt,
          systemPromptTokenEstimate: data.systemPromptTokenEstimate,
          userPromptTokenEstimate: data.userPromptTokenEstimate,
          totalTokenEstimate: data.totalTokenEstimate,
        });
      }
      if (data.stageInputs) setStageInputs(data.stageInputs);
      if (res.ok) {
        setGenerateResult(data);
      } else {
        setError(data.error || "Generation failed");
      }
    } catch {
      setError("Network error during generation");
    } finally {
      setIsLoadingGenerate(false);
    }
  };

  // ==================== Clear output ====================
  const handleClear = async () => {
    if (!selectedCompany?.id) return;
    if (!confirm("Delete stored output for this stage? This cannot be undone.")) return;

    setIsClearing(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/testing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "clear-output",
          companyId: selectedCompany.id,
          stage,
          categoryId: NEEDS_CATEGORY.has(stage) ? categoryId : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStoredOutput(null);
        setHasStoredOutput(false);
        setGenerateResult(null);
        fetchStoredOutput(selectedCompany.id, stage, categoryId);
      } else {
        setError(data.error || "Clear failed");
      }
    } catch {
      setError("Network error");
    } finally {
      setIsClearing(false);
    }
  };

  // ==================== View page ====================
  const handleViewPage = () => {
    const path = STAGE_TO_PAGE[stage];
    if (path) {
      window.open(path, "_blank");
    }
  };

  // ==================== No company selected ====================
  if (!selectedCompany) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Company Selected</h2>
        <p className="text-muted-foreground">
          Select a company from the navbar to begin testing prompts.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-8">
      {/* Header + Controls */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Play className="h-6 w-6" />
            Prompt Testing
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Company: <span className="font-medium text-foreground">{selectedCompany.name}</span>
          </p>
        </div>
      </div>

      {/* Stage + Category + Model selectors */}
      <div className="flex gap-4 flex-wrap items-end">
        <div>
          <label className="text-xs text-muted-foreground block mb-1">Stage</label>
          <select
            className="border rounded px-3 py-2 text-sm bg-background min-w-[280px]"
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setCategoryId(null);
            }}
          >
            {STAGES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {NEEDS_CATEGORY.has(stage) && buyerCategories.length > 0 && (
          <div>
            <label className="text-xs text-muted-foreground block mb-1">
              Buyer Category
            </label>
            <select
              className="border rounded px-3 py-2 text-sm bg-background min-w-[280px]"
              value={categoryId || ""}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {buyerCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} (score: {cat.fitScore})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="text-xs text-muted-foreground block mb-1">Model</label>
          <select
            className="border rounded px-3 py-2 text-sm bg-background min-w-[180px]"
            value={model}
            onChange={(e) => setModel(e.target.value as "sonnet" | "opus")}
          >
            <option value="sonnet">Sonnet (fast, ~$0.02)</option>
            <option value="opus">Opus (quality, ~$0.37)</option>
          </select>
        </div>

        {NEEDS_CATEGORY.has(stage) && buyerCategories.length === 0 && !isLoadingOutput && (
          <p className="text-sm text-yellow-600">
            No buyer categories found. Run Stage 2 first.
          </p>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant="outline"
          onClick={handlePreview}
          disabled={isLoadingPreview || isLoadingGenerate}
        >
          {isLoadingPreview ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Eye className="h-4 w-4 mr-2" />
          )}
          Preview Input
        </Button>

        <Button
          onClick={handleGenerate}
          disabled={isLoadingGenerate || isLoadingPreview}
        >
          {isLoadingGenerate ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {model === "sonnet" ? "Generating (5-15s)..." : "Generating (60-120s)..."}
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Generate
            </>
          )}
        </Button>

        <Button variant="outline" onClick={handleViewPage}>
          <ExternalLink className="h-4 w-4 mr-2" />
          View Page
        </Button>

        <Button
          variant="destructive"
          size="sm"
          onClick={handleClear}
          disabled={isClearing || !hasStoredOutput}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Clear Output
        </Button>
      </div>

      {/* Stage Inputs — dependency chain visualization */}
      {stageInputs.length > 0 && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 mb-3">
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Stage Inputs
              </h3>
            </div>
            <div className="flex flex-wrap gap-3">
              {stageInputs.map((input) => (
                <div
                  key={input.label}
                  className={`flex items-start gap-2.5 px-3 py-2.5 rounded-lg border text-sm ${
                    input.status === "found"
                      ? "border-green-200 bg-green-50/50"
                      : "border-amber-200 bg-amber-50/50"
                  }`}
                >
                  {input.status === "found" ? (
                    <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium">{input.label}</span>
                      {input.source !== "intake" && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          ← {input.source}
                        </Badge>
                      )}
                    </div>
                    <div className={`text-xs mt-0.5 ${
                      input.status === "found" ? "text-green-700" : "text-amber-600"
                    }`}>
                      {input.summary}
                    </div>
                    {input.items && input.items.length > 0 && (
                      <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                        {input.items.map((item, i) => (
                          <li key={i} className="truncate max-w-[280px]">· {item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">
          {error}
        </div>
      )}

      {/* Two-panel layout */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* ==================== LEFT: INPUT PANEL ==================== */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">INPUT</h3>
              {previewData && (
                <Badge variant="secondary">
                  ~{previewData.totalTokenEstimate.toLocaleString()} tokens
                </Badge>
              )}
            </div>

            {!previewData && !isLoadingPreview && (
              <p className="text-muted-foreground text-sm py-8 text-center">
                Click &quot;Preview Input&quot; or &quot;Generate&quot; to see the full prompt.
              </p>
            )}

            {isLoadingPreview && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}

            {previewData && (
              <div className="space-y-3">
                {/* System Prompt */}
                <div className="border rounded">
                  <button
                    className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium hover:bg-muted/50"
                    onClick={() => setSystemPromptExpanded(!systemPromptExpanded)}
                  >
                    <span className="flex items-center gap-2">
                      System Prompt
                      <Badge variant="outline" className="text-xs">
                        ~{previewData.systemPromptTokenEstimate.toLocaleString()} tokens
                      </Badge>
                    </span>
                    {systemPromptExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {systemPromptExpanded && (
                    <pre className="px-3 pb-3 text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[400px] border-t bg-muted/30">
                      {previewData.systemPrompt}
                    </pre>
                  )}
                </div>

                {/* User Prompt */}
                <div className="border rounded">
                  <button
                    className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium hover:bg-muted/50"
                    onClick={() => setUserPromptExpanded(!userPromptExpanded)}
                  >
                    <span className="flex items-center gap-2">
                      User Prompt
                      <Badge variant="outline" className="text-xs">
                        ~{previewData.userPromptTokenEstimate.toLocaleString()} tokens
                      </Badge>
                    </span>
                    {userPromptExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  {userPromptExpanded && (
                    <pre className="px-3 pb-3 text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[400px] border-t bg-muted/30">
                      {previewData.userPrompt}
                    </pre>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ==================== RIGHT: OUTPUT PANEL ==================== */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">OUTPUT</h3>
              {generateResult?.duration && (
                <Badge variant="secondary">{generateResult.duration}</Badge>
              )}
            </div>

            {isLoadingOutput && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}

            {isLoadingGenerate && (
              <div className="flex items-center justify-center py-8">
                <div className="text-center space-y-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                  <p className="text-sm text-muted-foreground">
                    Generating with {model === "sonnet" ? "Sonnet" : "Opus"}... ({model === "sonnet" ? "5-15" : "60-120"} seconds)
                  </p>
                </div>
              </div>
            )}

            {/* Show generate result if available, otherwise show stored output */}
            {!isLoadingOutput && !isLoadingGenerate && (
              <>
                {generateResult?.result ? (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Badge>Fresh Result</Badge>
                      <Badge variant="outline" className="text-xs">
                        {generateResult.model === "sonnet" ? "Sonnet" : "Opus"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Generated in {generateResult.duration}
                      </span>
                    </div>
                    <pre className="bg-muted p-4 rounded text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[600px] border">
                      {JSON.stringify(generateResult.result, null, 2)}
                    </pre>
                  </div>
                ) : hasStoredOutput ? (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="secondary">Stored Output</Badge>
                    </div>
                    <pre className="bg-muted p-4 rounded text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[600px] border">
                      {JSON.stringify(storedOutput, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm py-8 text-center">
                    No output yet. Click &quot;Generate&quot; to run the AI call.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
