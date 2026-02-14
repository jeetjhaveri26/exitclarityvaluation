"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ReactFlow,
  Background,
  Controls,
  type Node,
  type Edge,
  Position,
  Handle,
  type NodeProps,
  MarkerType,
  useNodesState,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCompany } from "@/components/providers/company-provider";
import {
  AlertTriangle,
  Loader2,
  ExternalLink,
  Play,
  ChevronDown,
  ChevronUp,
  X,
  Database,
  Cpu,
  FileOutput,
  Layers,
  Search,
  ScrollText,
  RotateCcw,
  Braces,
} from "lucide-react";

// =============================================================================
// Types
// =============================================================================

interface IntakeField {
  id: string;
  label: string;
}

interface PipelineStatus {
  companyName: string;
  intake: { count: number; fields: IntakeField[] };
  founderContext: {
    exists: boolean;
    fields: {
      energyLevel: string | null;
      timeHorizon: string | null;
      financialNeeds: string | null;
      hasDealBreakers: boolean;
      hasDealPreferences: boolean;
    } | null;
  };
  buyerCategories: Array<{
    id: string;
    name: string;
    fitScore: number;
    strengths: string[];
    gaps: string[];
    hasDeepDive: boolean;
    hasPrepRoadmap: boolean;
    hasDealStructure: boolean;
  }>;
  memo: {
    exists: boolean;
    hasNarrative: boolean;
    hasGuidance: boolean;
  };
}

type NodeStatus = "completed" | "partial" | "pending";

// Shared data shapes for node props
interface BaseNodeData {
  label: string;
  status: NodeStatus;
  detail?: string;
  nodeId: string; // for detail panel lookups
  detailType?: string; // type param for the detail API
  detailEntityId?: string; // id param for the detail API
  onNodeClick?: (nodeId: string, detailType: string, entityId?: string) => void;
}

interface SourceNodeData extends BaseNodeData {
  icon: "database" | "user";
  fields?: string[];
}

interface StageNodeData extends BaseNodeData {
  stageBadge: string;
  stagePromptName?: string; // e.g. "STAGE_2_BUYER_CATEGORIES_PROMPT"
  masterPromptName?: string; // "MASTER_PROMPT"
  schemaName?: string; // e.g. "BuyerUniverseResponseSchema"
  promptHref?: string; // link to admin prompts page
  viewHref?: string;
  generateHref?: string;
  onNavigate?: (href: string) => void;
}

interface OutputNodeData extends BaseNodeData {
  items?: string[];
  viewHref?: string;
  onNavigate?: (href: string) => void;
}

interface SummaryNodeData extends BaseNodeData {
  count: number;
  names: string[];
  onSelectCategory?: (id: string) => void;
  categoryIds?: string[];
}

// =============================================================================
// Custom Node Components
// =============================================================================

function SourceNode({ data }: NodeProps) {
  const d = data as unknown as SourceNodeData;
  const bg =
    d.status === "completed"
      ? "bg-emerald-50 border-emerald-400"
      : "bg-neutral-50 border-neutral-200";
  const iconColor = d.status === "completed" ? "text-emerald-600" : "text-neutral-400";

  return (
    <div
      className={`rounded-lg border-2 px-3.5 py-2.5 w-[200px] shadow-sm cursor-pointer hover:shadow-md transition-shadow ${bg}`}
      onClick={() => d.onNodeClick?.(d.nodeId, d.detailType || "", d.detailEntityId)}
    >
      <Handle type="target" position={Position.Left} className="!bg-emerald-400 !w-2 !h-2" />
      <div className="flex items-center gap-2 mb-1">
        <Database className={`w-3.5 h-3.5 flex-shrink-0 ${iconColor}`} />
        <div className="text-[11px] font-semibold text-neutral-700 uppercase tracking-wide leading-tight">
          {d.label}
        </div>
      </div>
      {d.detail && (
        <div className="text-[10px] text-neutral-500 leading-tight ml-5.5">{d.detail}</div>
      )}
      {d.fields && d.fields.length > 0 && (
        <div className="mt-1 ml-5.5">
          {d.fields.slice(0, 3).map((f, i) => (
            <div key={i} className="text-[9px] text-neutral-400 truncate leading-relaxed">
              · {f}
            </div>
          ))}
          {d.fields.length > 3 && (
            <div className="text-[9px] text-neutral-400">+{d.fields.length - 3} more</div>
          )}
        </div>
      )}
      <div className="mt-1.5 flex items-center gap-1 text-[8px] text-blue-400 font-medium">
        <Search className="w-2 h-2" /> Click to inspect
      </div>
      <Handle type="source" position={Position.Right} className="!bg-emerald-400 !w-2 !h-2" />
    </div>
  );
}

function StageNode({ data }: NodeProps) {
  const d = data as unknown as StageNodeData;
  const bg =
    d.status === "completed"
      ? "bg-blue-50 border-blue-400"
      : d.status === "partial"
        ? "bg-blue-50/60 border-blue-300"
        : "bg-white border-neutral-200";
  const badge =
    d.status === "completed"
      ? "bg-blue-500 text-white"
      : d.status === "partial"
        ? "bg-blue-200 text-blue-700"
        : "bg-neutral-100 text-neutral-400";

  return (
    <div
      className={`rounded-xl border-2 px-3.5 py-3 w-[210px] shadow-md cursor-pointer hover:shadow-lg transition-shadow ${bg}`}
      onClick={() => d.onNodeClick?.(d.nodeId, d.detailType || "", d.detailEntityId)}
    >
      <Handle type="target" position={Position.Left} className="!bg-blue-400 !w-2.5 !h-2.5" />
      <div className="flex items-center gap-2 mb-0.5">
        <Cpu className="w-3 h-3 text-blue-400 flex-shrink-0" />
        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${badge}`}>
          {d.stageBadge}
        </span>
        <div className="text-[12px] font-semibold text-neutral-800 leading-tight">{d.label}</div>
      </div>
      {d.detail && (
        <div className="text-[10px] text-neutral-500 leading-snug ml-5">{d.detail}</div>
      )}
      {/* Prompt references */}
      {(d.masterPromptName || d.stagePromptName) && (
        <div className="mt-1.5 ml-5 space-y-0.5">
          {d.masterPromptName && (
            <button
              className="flex items-center gap-1 text-[8px] text-purple-400 hover:text-purple-600 font-medium transition-colors truncate max-w-[170px]"
              onClick={(e) => {
                e.stopPropagation();
                if (d.promptHref) d.onNavigate?.(d.promptHref);
              }}
              title={d.masterPromptName}
            >
              <ScrollText className="w-2 h-2 flex-shrink-0" />
              <span className="truncate">{d.masterPromptName}</span>
            </button>
          )}
          {d.stagePromptName && (
            <button
              className="flex items-center gap-1 text-[8px] text-purple-600 hover:text-purple-800 font-medium transition-colors truncate max-w-[170px]"
              onClick={(e) => {
                e.stopPropagation();
                if (d.promptHref) d.onNavigate?.(d.promptHref);
              }}
              title={d.stagePromptName}
            >
              <ScrollText className="w-2 h-2 flex-shrink-0" />
              <span className="truncate">{d.stagePromptName}</span>
            </button>
          )}
          {d.schemaName && (
            <div
              className="flex items-center gap-1 text-[8px] text-amber-500 font-medium truncate max-w-[170px]"
              title={`Output schema: ${d.schemaName}`}
            >
              <Braces className="w-2 h-2 flex-shrink-0" />
              <span className="truncate">{d.schemaName}</span>
            </div>
          )}
        </div>
      )}
      {/* Action row */}
      <div className="mt-2 pt-1.5 border-t border-blue-100/60 flex items-center gap-3 ml-5">
        {d.viewHref && d.status !== "pending" && (
          <button
            className="flex items-center gap-1 text-[9px] text-neutral-500 hover:text-blue-600 font-medium transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              d.onNavigate?.(d.viewHref!);
            }}
          >
            <ExternalLink className="w-2.5 h-2.5" /> View
          </button>
        )}
        {d.generateHref && (
          <button
            className="flex items-center gap-1 text-[9px] text-blue-500 hover:text-blue-700 font-medium transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              d.onNavigate?.(d.generateHref!);
            }}
          >
            <Play className="w-2.5 h-2.5" /> Generate
          </button>
        )}
      </div>
      <Handle type="source" position={Position.Right} className="!bg-blue-400 !w-2.5 !h-2.5" />
    </div>
  );
}


function OutputNode({ data }: NodeProps) {
  const d = data as unknown as OutputNodeData;
  const [expanded, setExpanded] = useState(false);
  const hasItems = d.items && d.items.length > 0;
  const showToggle = hasItems && d.items!.length > 2;

  const bg =
    d.status === "completed"
      ? "bg-emerald-50 border-emerald-300"
      : d.status === "partial"
        ? "bg-amber-50 border-amber-300"
        : "bg-neutral-50 border-neutral-200";
  const iconColor =
    d.status === "completed"
      ? "text-emerald-500"
      : d.status === "partial"
        ? "text-amber-500"
        : "text-neutral-400";

  const visibleItems = expanded ? d.items! : d.items?.slice(0, 2);
  const hiddenCount = (d.items?.length || 0) - 2;

  return (
    <div
      className={`rounded-lg border-2 px-3.5 py-2.5 w-[200px] shadow-sm cursor-pointer hover:shadow-md transition-shadow ${bg}`}
      onClick={() => d.onNodeClick?.(d.nodeId, d.detailType || "", d.detailEntityId)}
    >
      <Handle type="target" position={Position.Left} className="!bg-neutral-400 !w-2 !h-2" />
      <div className="flex items-center gap-2 mb-0.5">
        <FileOutput className={`w-3 h-3 flex-shrink-0 ${iconColor}`} />
        <div className="text-[11px] font-semibold text-neutral-600 uppercase tracking-wide leading-tight flex-1">
          {d.label}
        </div>
      </div>
      {d.detail && (
        <div className="text-[10px] text-neutral-500 leading-tight ml-5">{d.detail}</div>
      )}
      {/* Expandable items */}
      {hasItems && (
        <div className="mt-1.5 ml-5">
          <ul className="space-y-0">
            {visibleItems!.map((item, i) => (
              <li key={i} className="text-[9px] text-neutral-500 truncate leading-relaxed">
                · {item}
              </li>
            ))}
          </ul>
          {showToggle && (
            <button
              className="flex items-center gap-0.5 text-[9px] text-blue-500 hover:text-blue-700 mt-0.5 font-medium"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-2.5 h-2.5" /> Collapse
                </>
              ) : (
                <>
                  <ChevronDown className="w-2.5 h-2.5" /> +{hiddenCount} more
                </>
              )}
            </button>
          )}
        </div>
      )}
      {/* View link */}
      {d.viewHref && d.status !== "pending" && (
        <div className="mt-1.5 pt-1 border-t border-neutral-200/50 ml-5">
          <button
            className="flex items-center gap-1 text-[9px] text-neutral-500 hover:text-blue-600 font-medium transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              d.onNavigate?.(d.viewHref!);
            }}
          >
            <ExternalLink className="w-2.5 h-2.5" /> View page
          </button>
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-neutral-400 !w-2 !h-2" />
    </div>
  );
}

function SummaryNode({ data }: NodeProps) {
  const d = data as unknown as SummaryNodeData;
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-lg border-2 border-dashed border-neutral-300 bg-neutral-50/60 px-3.5 py-2.5 w-[200px] shadow-sm">
      <Handle type="target" position={Position.Left} className="!bg-neutral-300 !w-2 !h-2" />
      <div className="flex items-center gap-2 mb-0.5">
        <Layers className="w-3 h-3 text-neutral-400 flex-shrink-0" />
        <div className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wide leading-tight">
          {d.label}
        </div>
      </div>
      <div className="text-[10px] text-neutral-400 leading-tight ml-5">
        {d.count} other exit route{d.count !== 1 ? "s" : ""}
      </div>
      {/* Mini selector */}
      {d.names.length > 0 && (
        <div className="mt-1.5 ml-5">
          <button
            className="flex items-center gap-0.5 text-[9px] text-blue-500 hover:text-blue-700 font-medium"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(!open);
            }}
          >
            {open ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
            Switch category
          </button>
          {open && (
            <ul className="mt-1 space-y-0.5">
              {d.names.map((name, i) => (
                <li key={i}>
                  <button
                    className="text-[9px] text-blue-500 hover:text-blue-700 hover:underline truncate block max-w-full text-left"
                    onClick={(e) => {
                      e.stopPropagation();
                      d.onSelectCategory?.(d.categoryIds?.[i] || "");
                      setOpen(false);
                    }}
                  >
                    → {name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-neutral-300 !w-2 !h-2" />
    </div>
  );
}

// =============================================================================
// Detail Panel — Side panel for inspecting node data
// =============================================================================

interface DetailPanelProps {
  companyId: string;
  nodeId: string;
  detailType: string;
  entityId?: string;
  onClose: () => void;
  onNavigate: (href: string) => void;
}

interface DetailEntry {
  label: string;
  value: string | number | boolean | null;
}

function DetailPanel({ companyId, nodeId, detailType, entityId, onClose, onNavigate }: DetailPanelProps) {
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [entries, setEntries] = useState<DetailEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Resizable panel — use refs during drag for performance, only commit on mouseup
  const [panelWidth, setPanelWidth] = useState(420);
  const isResizingRef = useRef(false);
  const resizeStartX = useRef(0);
  const resizeStartWidth = useRef(420);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return;
      const delta = resizeStartX.current - e.clientX;
      const newWidth = Math.max(320, Math.min(800, resizeStartWidth.current + delta));
      // Direct DOM mutation during drag for smooth performance
      if (panelRef.current) {
        panelRef.current.style.width = `${newWidth}px`;
      }
    };

    const handleMouseUp = () => {
      if (!isResizingRef.current) return;
      isResizingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      // Commit final width to state
      if (panelRef.current) {
        setPanelWidth(panelRef.current.offsetWidth);
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    resizeStartX.current = e.clientX;
    resizeStartWidth.current = panelRef.current?.offsetWidth || panelWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  useEffect(() => {
    if (!detailType) return;
    setLoading(true);
    setError(null);
    setEntries([]);

    const params = new URLSearchParams({ type: detailType, companyId });
    if (entityId) params.set("id", entityId);

    fetch(`/api/admin/flow/detail?${params.toString()}`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to fetch");
        return r.json();
      })
      .then((resp) => {
        setTitle(resp.title || detailType);
        const d = resp.data;

        if (!d) {
          setEntries([{ label: "Status", value: "No data yet" }]);
          return;
        }

        if (Array.isArray(d)) {
          setEntries(
            d.slice(0, 30).map((item: Record<string, unknown>, idx: number) => ({
              label: (item.question as string) || (item.name as string) || (item.field as string) || (item.action as string) || `Item ${idx + 1}`,
              value: (item.answer as string) || (item.summary as string) || (item.rationale as string) || JSON.stringify(item),
            })),
          );
        } else if (typeof d === "string") {
          setEntries([{ label: "Content", value: d }]);
        } else if (typeof d === "object") {
          const flat: DetailEntry[] = [];
          for (const [key, val] of Object.entries(d as Record<string, unknown>)) {
            if (val === null || val === undefined) continue;
            if (typeof val === "object") {
              flat.push({ label: key, value: JSON.stringify(val, null, 2) });
            } else {
              flat.push({ label: key, value: val as string | number | boolean });
            }
          }
          setEntries(flat);
        }
      })
      .catch((err) => {
        setError(err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [detailType, companyId, entityId]);

  // Map node types to view/generate hrefs
  const viewHrefMap: Record<string, string> = {
    intake: "/intake",
    categories: "/universe",
    category: entityId ? `/universe/${entityId}` : "/universe",
    "prep-roadmap": "/prep",
    "deal-structure": "/deal-structure",
    thesis: entityId ? `/universe/${entityId}` : "/universe",
    memo: "/memo",
  };
  const generateHrefMap: Record<string, string> = {
    categories: "/admin/testing?stage=stage-2",
    category: "/admin/testing?stage=stage-2",
    "prep-roadmap": "/admin/testing?stage=stage-3a",
    "deal-structure": "/admin/testing?stage=stage-3b",
    memo: "/admin/testing?stage=stage-4b",
  };

  const hasActions = viewHrefMap[detailType] || generateHrefMap[detailType];

  return (
    <div
      ref={panelRef}
      className="fixed top-0 right-0 h-full bg-white border-l shadow-xl z-50 flex flex-col animate-in slide-in-from-right-full duration-200"
      style={{ width: panelWidth }}
    >
      {/* Resize handle */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1.5 hover:w-2 bg-transparent hover:bg-blue-400/50 cursor-col-resize transition-colors z-10"
        onMouseDown={handleResizeStart}
      />

      {/* Header + actions row */}
      <div className="px-4 py-3 border-b bg-neutral-50 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-800">{title || nodeId}</h3>
            <p className="text-[10px] text-neutral-400 uppercase tracking-wide">{detailType}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-neutral-200 rounded transition-colors"
          >
            <X className="w-4 h-4 text-neutral-500" />
          </button>
        </div>
        {/* Action buttons — now at top */}
        {hasActions && (
          <div className="flex items-center gap-2">
            {viewHrefMap[detailType] && (
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 border rounded-md hover:bg-white transition-colors"
                onClick={() => onNavigate(viewHrefMap[detailType])}
              >
                <ExternalLink className="w-3 h-3" /> View page
              </button>
            )}
            {generateHrefMap[detailType] && (
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 border border-blue-200 rounded-md hover:bg-blue-50 transition-colors"
                onClick={() => onNavigate(generateHrefMap[detailType])}
              >
                <Play className="w-3 h-3" /> Generate
              </button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-neutral-400" />
          </div>
        )}
        {error && <p className="text-xs text-red-500">{error}</p>}
        {!loading &&
          !error &&
          entries.map((entry, i) => (
            <div key={i} className="border-b border-neutral-100 pb-2">
              <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wide mb-0.5">
                {entry.label}
              </div>
              <div className="text-[11px] text-neutral-700 whitespace-pre-wrap break-words leading-relaxed">
                {typeof entry.value === "boolean"
                  ? entry.value
                    ? "Yes"
                    : "No"
                  : entry.value === null
                    ? "—"
                    : String(entry.value).length > 500
                      ? String(entry.value).slice(0, 500) + "..."
                      : String(entry.value)}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

// =============================================================================
// Prompt-to-Stage mapping
// =============================================================================

const STAGE_PROMPT_MAP: Record<string, { name: string; file: string; schema: string }> = {
  "stage-2": { name: "STAGE_2_BUYER_CATEGORIES_PROMPT", file: "lib/prompts/index.ts", schema: "BuyerUniverseResponseSchema" },
  "stage-3a": { name: "STAGE_3A_PREP_PROMPT", file: "lib/prompts/index.ts", schema: "PrepRoadmapResponseSchema" },
  "thesis": { name: "STAGE_4A_VALUE_PROMPT", file: "lib/prompts/index.ts", schema: "CategoryDeepDiveResponseSchema" },
  "stage-3b": { name: "STAGE_3B_DEAL_PROMPT", file: "lib/prompts/index.ts", schema: "DealStructureCoachingResponseSchema" },
  "stage-4a": { name: "STAGE_4A_VALUE_PROMPT", file: "lib/prompts/index.ts", schema: "CategoryDeepDiveResponseSchema" },
  "stage-4b": { name: "STAGE_4B_MARKET_PROMPT", file: "lib/prompts/index.ts", schema: "ExitDecisionMemoResponseSchema" },
};

// =============================================================================
// Build Nodes & Edges — Left-to-Right data lineage
// =============================================================================

function buildFlowGraph(
  status: PipelineStatus | null,
  selectedCategoryId: string | null,
  handlers: {
    onNodeClick: (nodeId: string, detailType: string, entityId?: string) => void;
    onNavigate: (href: string) => void;
    onSelectCategory: (id: string) => void;
  },
): { nodes: Node[]; edges: Edge[] } {
  if (!status) return { nodes: [], edges: [] };

  const { onNodeClick, onNavigate, onSelectCategory } = handlers;

  // Statuses
  const intakeStatus: NodeStatus = status.intake.count > 0 ? "completed" : "pending";
  const founderStatus: NodeStatus = status.founderContext.exists ? "completed" : "pending";
  const catCount = status.buyerCategories.length;
  const stage2Status: NodeStatus = catCount > 0 ? "completed" : "pending";

  const selectedCat = status.buyerCategories.find((c) => c.id === selectedCategoryId);
  const otherCats = status.buyerCategories.filter((c) => c.id !== selectedCategoryId);

  // Per-category statuses (selected)
  const selThesisStatus: NodeStatus = selectedCat?.hasDeepDive ? "completed" : "pending";
  const selPrepStatus: NodeStatus = selectedCat?.hasPrepRoadmap ? "completed" : "pending";
  const selDealStatus: NodeStatus = selectedCat?.hasDealStructure ? "completed" : "pending";

  const memoStatus: NodeStatus = status.memo.exists ? "completed" : "pending";

  // Aggregate statuses for stage 4
  const allPrepCount = status.buyerCategories.filter((c) => c.hasPrepRoadmap).length;
  const allDealCount = status.buyerCategories.filter((c) => c.hasDealStructure).length;
  const allThesisCount = status.buyerCategories.filter((c) => c.hasDeepDive).length;
  const s4InputStatus: NodeStatus =
    allPrepCount === catCount && allDealCount === catCount && allThesisCount === catCount && catCount > 0
      ? "completed"
      : allPrepCount > 0 || allDealCount > 0 || allThesisCount > 0
        ? "partial"
        : "pending";

  // Layout: 7 columns, left-to-right
  const COL = [0, 280, 560, 840, 1120, 1400, 1680];
  const ROW_CENTER = 200;
  const ROW_GAP = 140;

  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // ── Column 0: Sources ──
  nodes.push(
    {
      id: "intake",
      type: "sourceNode",
      position: { x: COL[0], y: ROW_CENTER - ROW_GAP * 0.5 },
      data: {
        label: "Intake Responses",
        status: intakeStatus,
        detail: `${status.intake.count} fields`,
        nodeId: "intake",
        detailType: "intake",
        icon: "database",
        fields: status.intake.fields.slice(0, 5).map((f) => f.label),
        onNodeClick,
      } satisfies SourceNodeData,
    },
    {
      id: "founder",
      type: "sourceNode",
      position: { x: COL[0], y: ROW_CENTER + ROW_GAP * 0.8 },
      data: {
        label: "Founder Context",
        status: founderStatus,
        detail: founderStatus === "completed" ? "Provided" : "Optional",
        nodeId: "founder",
        detailType: "founder-context",
        icon: "user",
        fields: status.founderContext.fields
          ? [
              `Energy: ${status.founderContext.fields.energyLevel || "—"}`,
              `Horizon: ${status.founderContext.fields.timeHorizon || "—"}`,
              `Financial: ${status.founderContext.fields.financialNeeds || "—"}`,
            ]
          : undefined,
        onNodeClick,
      } satisfies SourceNodeData,
    },
  );

  // ── Column 1: Stage 2 ──
  nodes.push({
    id: "stage-2",
    type: "stageNode",
    position: { x: COL[1], y: ROW_CENTER },
    data: {
      label: "Buyer Universe",
      status: stage2Status,
      stageBadge: "S2",
      detail: catCount > 0 ? `${catCount} categories` : "Not yet run",
      nodeId: "stage-2",
      detailType: "categories",
      masterPromptName: "MASTER_PROMPT",
      stagePromptName: STAGE_PROMPT_MAP["stage-2"].name,
      schemaName: STAGE_PROMPT_MAP["stage-2"].schema,
      promptHref: "/admin/prompts",
      viewHref: "/universe",
      generateHref: "/admin/testing?stage=stage-2",
      onNodeClick,
      onNavigate,
    } satisfies StageNodeData,
  });

  // ── Column 2: S2 Outputs (selected category + others) ──
  if (selectedCat) {
    nodes.push({
      id: `cat-${selectedCat.id}`,
      type: "outputNode",
      position: { x: COL[2], y: ROW_CENTER - ROW_GAP * 0.5 },
      data: {
        label: selectedCat.name,
        status: "completed",
        detail: `Fit: ${selectedCat.fitScore} · ${selectedCat.gaps.length} gaps`,
        nodeId: `cat-${selectedCat.id}`,
        detailType: "category",
        detailEntityId: selectedCat.id,
        items: [
          ...selectedCat.strengths.slice(0, 2).map((s) => `✓ ${s}`),
          ...selectedCat.gaps.slice(0, 2).map((g) => `△ ${g}`),
        ],
        viewHref: `/universe/${selectedCat.id}`,
        onNodeClick,
        onNavigate,
      } satisfies OutputNodeData,
    });
  }

  if (otherCats.length > 0) {
    nodes.push({
      id: "other-cats",
      type: "summaryNode",
      position: { x: COL[2], y: ROW_CENTER + ROW_GAP * 0.8 },
      data: {
        label: "Other Categories",
        status: "completed",
        count: otherCats.length,
        names: otherCats.map((c) => `${c.name} (${c.fitScore})`),
        categoryIds: otherCats.map((c) => c.id),
        nodeId: "other-cats",
        onSelectCategory,
      } satisfies SummaryNodeData,
    });
  }

  // ── Column 3: Stage 3 (per selected category) ──
  if (selectedCat) {
    nodes.push(
      {
        id: "stage-3a",
        type: "stageNode",
        position: { x: COL[3], y: ROW_CENTER - ROW_GAP },
        data: {
          label: "Prep Roadmap",
          status: selPrepStatus,
          stageBadge: "S3A",
          detail: selPrepStatus === "completed" ? "Ready" : "Not yet run",
          nodeId: "stage-3a",
          detailType: "prep-roadmap",
          detailEntityId: selectedCat.id,
          masterPromptName: "MASTER_PROMPT",
          stagePromptName: STAGE_PROMPT_MAP["stage-3a"].name,
          schemaName: STAGE_PROMPT_MAP["stage-3a"].schema,
          promptHref: "/admin/prompts",
          viewHref: "/prep",
          generateHref: "/admin/testing?stage=stage-3a",
          onNodeClick,
          onNavigate,
        } satisfies StageNodeData,
      },
      {
        id: "thesis",
        type: "stageNode",
        position: { x: COL[3], y: ROW_CENTER },
        data: {
          label: "Deep Dive Thesis",
          status: selThesisStatus,
          stageBadge: "S3",
          detail: selThesisStatus === "completed" ? "Ready" : "Not yet run",
          nodeId: "thesis",
          detailType: "thesis",
          detailEntityId: selectedCat.id,
          masterPromptName: "MASTER_PROMPT",
          stagePromptName: STAGE_PROMPT_MAP["thesis"].name,
          schemaName: STAGE_PROMPT_MAP["thesis"].schema,
          promptHref: "/admin/prompts",
          viewHref: `/universe/${selectedCat.id}`,
          onNodeClick,
          onNavigate,
        } satisfies StageNodeData,
      },
      {
        id: "stage-3b",
        type: "stageNode",
        position: { x: COL[3], y: ROW_CENTER + ROW_GAP },
        data: {
          label: "Deal Structure",
          status: selDealStatus,
          stageBadge: "S3B",
          detail: selDealStatus === "completed" ? "Ready" : "Not yet run",
          nodeId: "stage-3b",
          detailType: "deal-structure",
          detailEntityId: selectedCat.id,
          masterPromptName: "MASTER_PROMPT",
          stagePromptName: STAGE_PROMPT_MAP["stage-3b"].name,
          schemaName: STAGE_PROMPT_MAP["stage-3b"].schema,
          promptHref: "/admin/prompts",
          viewHref: "/deal-structure",
          generateHref: "/admin/testing?stage=stage-3b",
          onNodeClick,
          onNavigate,
        } satisfies StageNodeData,
      },
    );
  }

  // ── Column 4: Stage 3 Outputs ──
  if (selectedCat) {
    nodes.push(
      {
        id: "prep-out",
        type: "outputNode",
        position: { x: COL[4], y: ROW_CENTER - ROW_GAP },
        data: {
          label: "Prep Roadmap",
          status: selPrepStatus,
          detail: selPrepStatus === "completed" ? "Action items ready" : "Empty",
          nodeId: "prep-out",
          detailType: "prep-roadmap",
          detailEntityId: selectedCat.id,
          viewHref: "/prep",
          onNodeClick,
          onNavigate,
        } satisfies OutputNodeData,
      },
      {
        id: "thesis-out",
        type: "outputNode",
        position: { x: COL[4], y: ROW_CENTER },
        data: {
          label: "Buyer Thesis",
          status: selThesisStatus,
          detail: selThesisStatus === "completed" ? "Thesis written" : "Empty",
          nodeId: "thesis-out",
          detailType: "thesis",
          detailEntityId: selectedCat.id,
          onNodeClick,
          onNavigate,
        } satisfies OutputNodeData,
      },
      {
        id: "deal-out",
        type: "outputNode",
        position: { x: COL[4], y: ROW_CENTER + ROW_GAP },
        data: {
          label: "Deal Structure",
          status: selDealStatus,
          detail: selDealStatus === "completed" ? "Analysis ready" : "Empty",
          nodeId: "deal-out",
          detailType: "deal-structure",
          detailEntityId: selectedCat.id,
          viewHref: "/deal-structure",
          onNodeClick,
          onNavigate,
        } satisfies OutputNodeData,
      },
    );
  }

  // ── Column 5: Stage 4 ──
  nodes.push(
    {
      id: "stage-4a",
      type: "stageNode",
      position: { x: COL[5], y: ROW_CENTER - ROW_GAP * 0.5 },
      data: {
        label: "Value Drivers",
        status: s4InputStatus,
        stageBadge: "S4A",
        detail: `${allPrepCount}/${catCount} roadmaps aggregated`,
        nodeId: "stage-4a",
        detailType: "memo",
        masterPromptName: "MASTER_PROMPT",
        stagePromptName: STAGE_PROMPT_MAP["stage-4a"].name,
        schemaName: STAGE_PROMPT_MAP["stage-4a"].schema,
        promptHref: "/admin/prompts",
        onNodeClick,
        onNavigate,
      } satisfies StageNodeData,
    },
    {
      id: "stage-4b",
      type: "stageNode",
      position: { x: COL[5], y: ROW_CENTER + ROW_GAP * 0.5 },
      data: {
        label: "Market Context",
        status: memoStatus,
        stageBadge: "S4B",
        detail: memoStatus === "completed" ? "Generated" : "Not yet run",
        nodeId: "stage-4b",
        detailType: "memo",
        masterPromptName: "MASTER_PROMPT",
        stagePromptName: STAGE_PROMPT_MAP["stage-4b"].name,
        schemaName: STAGE_PROMPT_MAP["stage-4b"].schema,
        promptHref: "/admin/prompts",
        viewHref: "/memo",
        generateHref: "/admin/testing?stage=stage-4b",
        onNodeClick,
        onNavigate,
      } satisfies StageNodeData,
    },
  );

  // ── Column 6: Final output ──
  nodes.push({
    id: "memo",
    type: "outputNode",
    position: { x: COL[6], y: ROW_CENTER },
    data: {
      label: "Board-Ready Memo",
      status: memoStatus,
      detail: memoStatus === "completed" ? "Ready for PDF" : "Pending",
      nodeId: "memo",
      detailType: "memo",
      viewHref: "/memo",
      onNodeClick,
      onNavigate,
    } satisfies OutputNodeData,
  });

  // ── Edges ──
  const dim = { stroke: "#cbd5e1", strokeWidth: 1.5 };
  const lit = { stroke: "#3b82f6", strokeWidth: 2 };
  const marker = { type: MarkerType.ArrowClosed, width: 10, height: 10, color: "#94a3b8" };
  const markerLit = { type: MarkerType.ArrowClosed, width: 10, height: 10, color: "#3b82f6" };

  function mkEdge(
    id: string,
    source: string,
    target: string,
    active: boolean,
    label?: string,
  ): Edge {
    return {
      id,
      source,
      target,
      type: "smoothstep",
      style: active ? lit : dim,
      animated: active,
      markerEnd: active ? markerLit : marker,
      label,
      labelStyle: { fontSize: 8, fill: "#94a3b8", fontWeight: 500 },
      labelBgStyle: { fill: "white", fillOpacity: 0.9 },
      labelBgPadding: [4, 2] as [number, number],
    };
  }

  const intakeOk = intakeStatus === "completed";
  const founderOk = founderStatus === "completed";
  const s2Ok = stage2Status === "completed";

  // Sources → Stage 2
  edges.push(mkEdge("e-intake-s2", "intake", "stage-2", intakeOk, "all fields"));

  // Stage 2 → Selected category
  if (selectedCat) {
    edges.push(mkEdge("e-s2-sel", "stage-2", `cat-${selectedCat.id}`, s2Ok));
  }
  // Stage 2 → Other cats
  if (otherCats.length > 0) {
    edges.push(mkEdge("e-s2-others", "stage-2", "other-cats", s2Ok));
  }

  // Selected category → Stage 3 (with partial reuse labels)
  if (selectedCat) {
    edges.push(
      mkEdge("e-cat-3a", `cat-${selectedCat.id}`, "stage-3a", s2Ok, "name + gaps[]"),
      mkEdge("e-cat-thesis", `cat-${selectedCat.id}`, "thesis", s2Ok, "full category"),
      mkEdge("e-cat-3b", `cat-${selectedCat.id}`, "stage-3b", s2Ok, "name"),
    );

    // Intake → Stage 3 (ctx reuse)
    edges.push(
      mkEdge("e-intake-3a", "intake", "stage-3a", intakeOk, "ctx"),
      mkEdge("e-intake-3b", "intake", "stage-3b", intakeOk, "ctx"),
    );

    // Founder → Stage 3B
    edges.push(mkEdge("e-founder-3b", "founder", "stage-3b", founderOk, "preferences"));

    // Stage 3 → Outputs
    edges.push(
      mkEdge("e-3a-out", "stage-3a", "prep-out", selPrepStatus === "completed"),
      mkEdge("e-thesis-out", "thesis", "thesis-out", selThesisStatus === "completed"),
      mkEdge("e-3b-out", "stage-3b", "deal-out", selDealStatus === "completed"),
    );

    // S3 Outputs → Stage 4
    edges.push(
      mkEdge("e-prep-s4a", "prep-out", "stage-4a", selPrepStatus === "completed", "all cats aggregated"),
      mkEdge("e-deal-memo", "deal-out", "memo", selDealStatus === "completed"),
      mkEdge("e-thesis-memo", "thesis-out", "memo", selThesisStatus === "completed"),
      mkEdge("e-prep-memo", "prep-out", "memo", selPrepStatus === "completed"),
    );
  }

  // Intake → Stage 4B
  edges.push(mkEdge("e-intake-4b", "intake", "stage-4b", intakeOk, "ctx"));

  // Stage 4 → Memo
  edges.push(
    mkEdge("e-4a-memo", "stage-4a", "memo", s4InputStatus !== "pending"),
    mkEdge("e-4b-memo", "stage-4b", "memo", memoStatus === "completed", "market + timing"),
  );

  return { nodes, edges };
}

// =============================================================================
// Flow Page
// =============================================================================

const nodeTypes = {
  sourceNode: SourceNode,
  stageNode: StageNode,
  outputNode: OutputNode,
  summaryNode: SummaryNode,
};

// =============================================================================
// Saved positions helpers
// =============================================================================

type PositionMap = Record<string, { x: number; y: number }>;

function applyPositions(nodes: Node[], saved: PositionMap | null): Node[] {
  if (!saved) return nodes;
  return nodes.map((n) => {
    const pos = saved[n.id];
    return pos ? { ...n, position: { x: pos.x, y: pos.y } } : n;
  });
}

function extractPositions(nodes: Node[]): PositionMap {
  const map: PositionMap = {};
  for (const n of nodes) {
    map[n.id] = { x: n.position.x, y: n.position.y };
  }
  return map;
}

// =============================================================================
// FlowPage
// =============================================================================

export default function FlowPage() {
  const { selectedCompany } = useCompany();
  const router = useRouter();

  const [status, setStatus] = useState<PipelineStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Category selection
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // Detail panel
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelNodeId, setPanelNodeId] = useState("");
  const [panelDetailType, setPanelDetailType] = useState("");
  const [panelEntityId, setPanelEntityId] = useState<string | undefined>();

  // Saved positions
  const [savedPositions, setSavedPositions] = useState<PositionMap | null>(null);
  const [positionsLoaded, setPositionsLoaded] = useState(false);

  // Controlled nodes state for drag persistence
  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState([] as Node[]);
  const [flowEdges, setFlowEdges] = useState<Edge[]>([]);

  // Save timer ref for debouncing
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDraggingRef = useRef(false);

  // Fetch pipeline status
  const fetchStatus = useCallback(async (companyId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/flow?companyId=${companyId}`);
      if (!res.ok) {
        setError("Failed to load pipeline status");
        return;
      }
      const data: PipelineStatus = await res.json();
      setStatus(data);
      // Auto-select first category
      if (data.buyerCategories.length > 0 && !selectedCategoryId) {
        setSelectedCategoryId(data.buyerCategories[0].id);
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }, [selectedCategoryId]);

  // Fetch saved layout
  const fetchLayout = useCallback(async (companyId: string) => {
    try {
      const res = await fetch(`/api/admin/flow/layout?companyId=${companyId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.positions) {
          setSavedPositions(data.positions as PositionMap);
        }
      }
    } catch {
      // Ignore — fall back to defaults
    } finally {
      setPositionsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchStatus(selectedCompany.id);
      fetchLayout(selectedCompany.id);
    } else {
      setLoading(false);
      setPositionsLoaded(true);
    }
  }, [selectedCompany?.id, fetchStatus, fetchLayout]);

  // Handlers
  const handleNavigate = useCallback(
    (href: string) => router.push(href),
    [router],
  );

  const handleNodeClick = useCallback(
    (nodeId: string, detailType: string, entityId?: string) => {
      if (!detailType) return;
      setPanelNodeId(nodeId);
      setPanelDetailType(detailType);
      setPanelEntityId(entityId);
      setPanelOpen(true);
    },
    [],
  );

  const handleSelectCategory = useCallback((id: string) => {
    setSelectedCategoryId(id);
    setPanelOpen(false);
  }, []);

  // Build graph and apply saved positions
  const defaultGraph = useMemo(
    () =>
      buildFlowGraph(status, selectedCategoryId, {
        onNodeClick: handleNodeClick,
        onNavigate: handleNavigate,
        onSelectCategory: handleSelectCategory,
      }),
    [status, selectedCategoryId, handleNodeClick, handleNavigate, handleSelectCategory],
  );

  // When graph or saved positions change, update flow nodes
  useEffect(() => {
    if (!positionsLoaded) return;
    const positioned = applyPositions(defaultGraph.nodes, savedPositions);
    setFlowNodes(positioned);
    setFlowEdges(defaultGraph.edges);
  }, [defaultGraph, savedPositions, positionsLoaded, setFlowNodes]);

  // Save positions after drag ends (debounced)
  const savePositions = useCallback(
    (currentNodes: Node[]) => {
      if (!selectedCompany?.id) return;
      const positions = extractPositions(currentNodes);

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        fetch("/api/admin/flow/layout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ companyId: selectedCompany.id, positions }),
        }).catch(() => {
          // Silent fail
        });
        setSavedPositions(positions);
      }, 800);
    },
    [selectedCompany?.id],
  );

  // Intercept node changes to detect drag-end and save
  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);

      // Detect drag
      for (const change of changes) {
        if (change.type === "position" && change.dragging === true) {
          isDraggingRef.current = true;
        }
        if (change.type === "position" && change.dragging === false && isDraggingRef.current) {
          isDraggingRef.current = false;
          // Use a micro-delay to let React Flow update nodes state
          setTimeout(() => {
            setFlowNodes((current) => {
              savePositions(current);
              return current;
            });
          }, 50);
        }
      }
    },
    [onNodesChange, savePositions, setFlowNodes],
  );

  // Reset layout
  const handleResetLayout = useCallback(async () => {
    if (!selectedCompany?.id) return;
    setSavedPositions(null);
    // Delete from DB
    await fetch("/api/admin/flow/layout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: selectedCompany.id, positions: {} }),
    }).catch(() => {});
    // Reset to defaults
    setFlowNodes(defaultGraph.nodes);
  }, [selectedCompany?.id, defaultGraph.nodes, setFlowNodes]);

  // Category selector options
  const categoryOptions = status?.buyerCategories || [];
  const selectedCatName = categoryOptions.find((c) => c.id === selectedCategoryId)?.name;

  if (!selectedCompany) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Company Selected</h2>
        <p className="text-muted-foreground">
          Select a company from the navbar to view the pipeline.
        </p>
      </div>
    );
  }

  if (loading || !positionsLoaded) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto text-center space-y-4 py-16">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto" />
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold">Pipeline Flow</h2>
          <p className="text-muted-foreground text-sm mt-1">
            Data lineage for{" "}
            <span className="font-medium text-foreground">
              {status?.companyName || selectedCompany.name}
            </span>
            . Click any node to inspect. Drag to rearrange (auto-saved).
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Reset layout button */}
          <button
            className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-700 border rounded-md px-2.5 py-1.5 hover:bg-neutral-50 transition-colors"
            onClick={handleResetLayout}
            title="Reset node positions to default"
          >
            <RotateCcw className="w-3 h-3" /> Reset layout
          </button>

          {/* Category selector */}
          {categoryOptions.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground font-medium">Exit route:</label>
              <select
                className="text-sm border rounded-md px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200"
                value={selectedCategoryId || ""}
                onChange={(e) => handleSelectCategory(e.target.value)}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} (fit: {cat.fitScore})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 text-xs text-muted-foreground flex-wrap">
        <div className="flex items-center gap-1.5">
          <Database className="w-3 h-3 text-emerald-500" /> Source
        </div>
        <div className="flex items-center gap-1.5">
          <Cpu className="w-3 h-3 text-blue-500" /> AI Stage
        </div>
        <div className="flex items-center gap-1.5">
          <FileOutput className="w-3 h-3 text-neutral-500" /> Output
        </div>
        <div className="flex items-center gap-1.5">
          <Layers className="w-3 h-3 text-neutral-400" /> Summary
        </div>
        <div className="flex items-center gap-1.5">
          <ScrollText className="w-3 h-3 text-purple-500" /> Prompt
        </div>
        <div className="flex items-center gap-1.5">
          <Braces className="w-3 h-3 text-amber-500" /> Schema
        </div>
        <div className="border-l pl-4 ml-1 flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Done
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Partial
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-neutral-300" /> Pending
          </div>
        </div>
        <div className="border-l pl-4 ml-1 flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <svg width="20" height="8">
              <line x1="0" y1="4" x2="20" y2="4" stroke="#3b82f6" strokeWidth="2" strokeDasharray="3 2" />
            </svg>
            Active
          </div>
          <div className="flex items-center gap-1.5">
            <svg width="20" height="8">
              <line x1="0" y1="4" x2="20" y2="4" stroke="#cbd5e1" strokeWidth="1.5" />
            </svg>
            Inactive
          </div>
        </div>
      </div>

      {/* Tracing indicator */}
      {selectedCatName && (
        <div className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-md inline-block">
          Tracing exit route: <span className="font-semibold">{selectedCatName}</span>
        </div>
      )}

      {/* React Flow canvas */}
      <div
        className="border rounded-xl bg-white"
        style={{ height: "calc(100vh - 340px)", minHeight: 500 }}
      >
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          onNodesChange={handleNodesChange}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.12 }}
          nodesDraggable={true}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{ type: "smoothstep" }}
          minZoom={0.25}
          maxZoom={1.5}
        >
          <Background color="#f1f5f9" gap={24} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      {/* Detail panel overlay */}
      {panelOpen && selectedCompany?.id && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/10 z-40"
            onClick={() => setPanelOpen(false)}
          />
          <DetailPanel
            companyId={selectedCompany.id}
            nodeId={panelNodeId}
            detailType={panelDetailType}
            entityId={panelEntityId}
            onClose={() => setPanelOpen(false)}
            onNavigate={(href) => {
              setPanelOpen(false);
              handleNavigate(href);
            }}
          />
        </>
      )}
    </div>
  );
}
