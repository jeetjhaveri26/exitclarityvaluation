"use client";

import { useState, useCallback, useRef } from "react";
import type { ValuationAssumptionYear, ValuationExtractionResult, ValuationAssumptionsResult } from "@/lib/ai-service";

// ============================================================
// CONSTANTS
// ============================================================

type Step = 1 | 2 | 3 | 4 | 5;

const CURRENCIES = ["USD", "GBP", "EUR", "CAD", "AUD", "INR", "SGD"] as const;
const BUSINESS_MODELS = [
  "SaaS / Subscription",
  "Professional Services",
  "Marketplace / Transactional",
  "E-commerce / Product",
  "Manufacturing / Distribution",
  "Other",
] as const;

const INTAKE_QUESTIONS = [
  {
    id: "company-description",
    label: "What does your company do and who are your customers?",
    helperText: "Product, business model, customer types, and revenue mix",
    placeholder: `Example: "We're a B2B SaaS that helps mid-market retailers optimize inventory. Customers are retail chains paying $50–200K/year. Revenue: 80% recurring SaaS, 20% services."`,
  },
  {
    id: "financial-profile",
    label: "What's your financial profile?",
    helperText: "Margins, burn, runway, unit economics, and funding history",
    placeholder: `Example: "Gross margin: 75%. EBITDA: -15%. Burn: $200K/month, 18 months runway. CAC payback: 14 months. LTV:CAC 4:1. Raised $8M total."`,
  },
  {
    id: "geography-and-market",
    label: "Where do you operate and what's your market position?",
    helperText: "Geography, TAM, competitive position, customer concentration",
    placeholder: `Example: "HQ in Austin. Revenue: 70% US, 20% UK, 10% Germany. TAM: $5B. We're #3 with ~2% share. Top 3 customers = 40% of revenue."`,
  },
  {
    id: "defensibility",
    label: "What makes your business hard to replicate?",
    helperText: "Patents, proprietary data, licenses, relationships, switching costs",
    placeholder: `Example: "2 granted patents on forecasting algorithms. 3 years of proprietary data from 50+ retailers. ERP integrations create 18-month switching costs."`,
  },
  {
    id: "why-exit-now",
    label: "Why are you considering an exit now?",
    helperText: "Founder energy, constraints, board dynamics, what would change your mind",
    placeholder: `Example: "5 years in, energy at 6/10. Model works but enterprise sales is brutal. Board supportive of strategic exit. Need an acquirer with existing distribution."`,
  },
];

const ASSUMPTION_LABELS: { key: keyof ValuationAssumptionYear; label: string; unit: string }[] = [
  { key: "revenueGrowthRate", label: "Revenue Growth Rate", unit: "%" },
  { key: "grossMarginPct", label: "Gross Margin", unit: "%" },
  { key: "rdPct", label: "R&D % of Revenue", unit: "%" },
  { key: "smPct", label: "Sales & Marketing % of Revenue", unit: "%" },
  { key: "gaPct", label: "G&A % of Revenue", unit: "%" },
  { key: "daPct", label: "D&A % of Revenue", unit: "%" },
  { key: "capexPct", label: "CapEx % of Revenue", unit: "%" },
  { key: "taxRate", label: "Tax Rate", unit: "%" },
  { key: "dso", label: "DSO (Days Sales Outstanding)", unit: "days" },
  { key: "dpo", label: "DPO (Days Payable Outstanding)", unit: "days" },
];

const HIST_LABELS = [
  { key: "revenue" as const, label: "Revenue" },
  { key: "cogs" as const, label: "Cost of Revenue (COGS)" },
  { key: "rd" as const, label: "R&D / Engineering" },
  { key: "sm" as const, label: "Sales & Marketing" },
  { key: "ga" as const, label: "G&A / Overhead" },
  { key: "da" as const, label: "D&A" },
  { key: "interestExpense" as const, label: "Interest Expense" },
  { key: "taxRate" as const, label: "Tax Rate (%)" },
  { key: "capex" as const, label: "CapEx" },
  { key: "cash" as const, label: "Cash (beginning of year)" },
  { key: "accountsReceivable" as const, label: "Accounts Receivable" },
  { key: "accountsPayable" as const, label: "Accounts Payable" },
  { key: "longTermDebt" as const, label: "Long-term Debt" },
];

const STEP_LABELS = ["Setup", "Company Background", "Upload Documents", "Processing", "Review & Download"];

// ============================================================
// MAIN PAGE
// ============================================================

export default function ValuationPage() {
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [companyName, setCompanyName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [businessModel, setBusinessModel] = useState("");

  // Step 2
  const [intakeAnswers, setIntakeAnswers] = useState<Record<string, string>>({});

  // Step 3
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 4
  const [processingStatus, setProcessingStatus] = useState("");

  // Step 5
  const [historicalData, setHistoricalData] = useState<ValuationExtractionResult | null>(null);
  const [assumptions, setAssumptions] = useState<ValuationAssumptionsResult | null>(null);
  const [expandedRationale, setExpandedRationale] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // ── Handlers ──────────────────────────────────────────────

  const handleSetupContinue = () => {
    if (!businessModel) { setError("Please select a business model."); return; }
    setError(null);
    setStep(2);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => f.name));
      return [...prev, ...selected.filter((f) => !existing.has(f.name))];
    });
    setError(null);
  };

  const handleRemoveFile = (name: string) => setFiles((prev) => prev.filter((f) => f.name !== name));

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files);
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => f.name));
      return [...prev, ...dropped.filter((f) => !existing.has(f.name))];
    });
  }, []);

  const handleUploadAndGenerate = async () => {
    if (files.length === 0) { setError("Please upload at least one financial document."); return; }
    setError(null);
    setStep(4);
    setProcessingStatus("Uploading and reading your documents…");

    const formData = new FormData();
    formData.append("companyName", companyName || "My Company");
    formData.append("currency", currency);
    formData.append("businessModel", businessModel);
    formData.append("intakeAnswers", JSON.stringify(intakeAnswers));
    files.forEach((f) => formData.append("files", f));

    try {
      setProcessingStatus("AI is reading your financials and extracting historical data…");
      const res = await fetch("/api/valuation/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Something went wrong. Please try again."); setStep(3); return; }
      setHistoricalData(data.historicalData);
      setAssumptions(data.aiAssumptions);
      setStep(5);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setStep(3);
    }
  };

  const handleAssumptionChange = (yearIdx: number, key: keyof ValuationAssumptionYear, value: string) => {
    if (!assumptions) return;
    const num = parseFloat(value);
    if (isNaN(num)) return;
    setAssumptions((prev) => {
      if (!prev) return prev;
      return { ...prev, years: prev.years.map((yr, i) => i === yearIdx ? { ...yr, [key]: num } : yr) };
    });
  };

  const handleDownload = async () => {
    if (!assumptions || !historicalData) return;
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch("/api/valuation/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assumptions, historicalData, companyName: companyName || "My Company", currency }),
      });
      if (!res.ok) { const data = await res.json(); setError(data.error || "Download failed."); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(companyName || "Company").replace(/\s+/g, "_")}_5Year_Model.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      setError("Download failed. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="min-h-screen bg-[#FAFAFA]">

      {/* ── Top bar ── */}
      <div className="border-b border-gray-200 bg-white px-8 h-14 flex items-center">
        <span className="text-[15px] font-semibold text-gray-900 tracking-tight">ExitClarity</span>
        <span className="mx-3 text-gray-300">/</span>
        <span className="text-[15px] text-gray-500">5-Year Valuation Model</span>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10">

        {/* ── Step indicator ── */}
        <div className="flex items-start gap-0 mb-10">
          {STEP_LABELS.map((label, i) => {
            const stepNum = (i + 1) as Step;
            const isActive = step === stepNum;
            const isDone = step > stepNum;
            return (
              <div key={label} className="flex items-center flex-1">
                <div className="flex flex-col items-center gap-1.5 flex-1">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors
                    ${isDone ? "bg-gray-900 text-white" : isActive ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-400"}`}>
                    {isDone ? "✓" : stepNum}
                  </div>
                  <span className={`text-[11px] text-center leading-tight ${isActive ? "text-gray-900 font-medium" : isDone ? "text-gray-500" : "text-gray-400"}`}>
                    {label}
                  </span>
                </div>
                {i < STEP_LABELS.length - 1 && (
                  <div className={`h-px flex-1 mt-[-14px] mx-1 ${isDone ? "bg-gray-900" : "bg-gray-200"}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* ── Error banner ── */}
        {error && (
          <div className="mb-6 flex items-start gap-3 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            <span className="text-red-500 text-sm flex-1">{error}</span>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 text-sm leading-none mt-0.5">✕</button>
          </div>
        )}

        {/* ── STEP 1: Setup ── */}
        {step === 1 && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Model Setup</h2>
            <p className="text-sm text-gray-500 mb-7">Tell us the basics before we read your documents.</p>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Company Name</label>
                <input
                  type="text"
                  className="w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Inc"
                />
                <p className="mt-1.5 text-xs text-gray-400">Used to label your Excel file.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Reporting Currency</label>
                <select
                  className="w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Business Model</label>
                <select
                  className="w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
                  value={businessModel}
                  onChange={(e) => setBusinessModel(e.target.value)}
                >
                  <option value="">Select a business model…</option>
                  {BUSINESS_MODELS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <p className="mt-1.5 text-xs text-gray-400">Helps AI calibrate margin benchmarks and growth rate expectations.</p>
              </div>
            </div>

            <div className="mt-8">
              <button
                onClick={handleSetupContinue}
                disabled={!businessModel}
                className="bg-gray-900 text-white text-sm font-medium px-6 py-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Company Background ── */}
        {step === 2 && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Company Background</h2>
            <p className="text-sm text-gray-500 mb-7">
              Help the AI understand your business before it builds the model.
              The more context you provide, the more accurate the projections will be.
            </p>

            <div className="space-y-7">
              {INTAKE_QUESTIONS.map((q) => (
                <div key={q.id}>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">{q.label}</label>
                  <p className="text-xs text-gray-400 mb-2">{q.helperText}</p>
                  <textarea
                    rows={3}
                    className="w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent resize-y"
                    value={intakeAnswers[q.id] || ""}
                    onChange={(e) => setIntakeAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder={q.placeholder}
                  />
                </div>
              ))}
            </div>

            <div className="mt-8 flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="border border-gray-200 text-gray-700 text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-gray-50 transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={() => { setError(null); setStep(3); }}
                className="bg-gray-900 text-white text-sm font-medium px-6 py-2.5 rounded-lg hover:bg-gray-800 transition-colors"
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Upload Documents ── */}
        {step === 3 && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Upload Financial Documents</h2>
            <p className="text-sm text-gray-500 mb-6">
              Upload any combination of P&L, balance sheet, management accounts, revenue workings,
              or cost schedules for the last 1–3 years.{" "}
              <span className="font-medium text-gray-700">Supported: PDF, Excel (.xlsx/.xls), CSV</span>
            </p>

            {/* Drop zone */}
            <div
              className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="text-3xl mb-3">📄</div>
              <p className="text-sm text-gray-700 font-medium">
                Drag & drop files here, or <span className="text-gray-900 underline underline-offset-2">browse</span>
              </p>
              <p className="text-xs text-gray-400 mt-1">PDF, Excel, CSV · Max 20MB total</p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.xlsx,.xls,.csv,.txt"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>

            {/* File list */}
            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                {files.map((f) => (
                  <div key={f.name} className="flex items-center gap-3 px-4 py-2.5 bg-gray-50 rounded-lg border border-gray-100">
                    <span className="text-base">{f.name.endsWith(".pdf") ? "📄" : f.name.endsWith(".csv") ? "📊" : "📗"}</span>
                    <span className="flex-1 text-sm text-gray-800 truncate">{f.name}</span>
                    <span className="text-xs text-gray-400">{(f.size / 1024).toFixed(0)} KB</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRemoveFile(f.name); }}
                      className="text-gray-400 hover:text-gray-700 text-sm leading-none ml-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="border border-gray-200 text-gray-700 text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-gray-50 transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={handleUploadAndGenerate}
                disabled={files.length === 0}
                className="bg-gray-900 text-white text-sm font-medium px-6 py-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Generate Model →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Processing ── */}
        {step === 4 && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
            {/* Spinner */}
            <div className="flex justify-center mb-6">
              <div className="w-10 h-10 border-2 border-gray-900 border-t-transparent rounded-full animate-spin" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Building Your 5-Year Model</h2>
            <p className="text-sm text-gray-600 mb-3">{processingStatus}</p>
            <p className="text-xs text-gray-400">
              This typically takes 30–60 seconds. AI is reading your documents,
              extracting historical financials, and generating 5-year projections.
            </p>
          </div>
        )}

        {/* ── STEP 5: Review & Download ── */}
        {step === 5 && historicalData && assumptions && (
          <div className="space-y-6">

            {/* Historical Data */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Extracted Historical Data</h2>
              <p className="text-sm text-gray-500 mb-5">Review what AI extracted from your documents before downloading.</p>

              {historicalData.extractionSummary && (
                <div className="flex gap-3 bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 mb-5 text-sm text-blue-800">
                  <span>ℹ️</span>
                  <p className="leading-relaxed">{historicalData.extractionSummary}</p>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-48">Line Item</th>
                      {historicalData.years.map((yr) => (
                        <th key={yr.label} className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{yr.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {HIST_LABELS.map(({ key, label }) => (
                      <tr key={key} className="hover:bg-gray-50">
                        <td className="py-2.5 px-3 text-gray-700">{label}</td>
                        {historicalData.years.map((yr) => (
                          <td key={yr.label} className="py-2.5 px-3 text-right font-mono text-gray-800">
                            {yr[key] !== null && yr[key] !== undefined
                              ? typeof yr[key] === "number" && key !== "taxRate"
                                ? (yr[key] as number).toLocaleString()
                                : `${yr[key]}${key === "taxRate" ? "%" : ""}`
                              : <span className="text-gray-300">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Projection Assumptions */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-1">5-Year Projection Assumptions</h2>
              <p className="text-sm text-gray-500 mb-5">
                AI-generated assumptions based on your historical data and company profile.
                Edit any value — changes will be reflected in the downloaded model.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-56">Assumption</th>
                      {assumptions.years.map((yr) => (
                        <th key={yr.year} className="text-center py-2.5 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Year {yr.year}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {ASSUMPTION_LABELS.map(({ key, label, unit }) => (
                      <tr key={key} className="hover:bg-gray-50">
                        <td className="py-2 px-3 text-gray-700">
                          {label}
                          <span className="text-xs text-gray-400 ml-1">({unit})</span>
                        </td>
                        {assumptions.years.map((yr, i) => (
                          <td key={yr.year} className="py-2 px-2 text-center">
                            <input
                              type="number"
                              className="w-20 text-center border border-gray-200 rounded-md px-2 py-1 text-sm font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                              value={yr[key] as number}
                              step={key === "dso" || key === "dpo" ? 1 : 0.1}
                              onChange={(e) => handleAssumptionChange(i, key, e.target.value)}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Overall rationale */}
              {assumptions.overallRationale && (
                <div className="mt-6 bg-gray-50 rounded-lg px-5 py-4 border border-gray-100">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">AI Modeling Notes</p>
                  <p className="text-sm text-gray-700 leading-relaxed">{assumptions.overallRationale}</p>
                </div>
              )}

              {/* Per-year rationale (collapsible) */}
              {assumptions.years.length > 0 && (
                <div className="mt-4 space-y-1">
                  {assumptions.years.map((yr) => (
                    <div key={yr.year} className="border border-gray-100 rounded-lg overflow-hidden">
                      <button
                        className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 text-left"
                        onClick={() => setExpandedRationale(expandedRationale === yr.year ? null : yr.year)}
                      >
                        <span className="font-medium">Year {yr.year} Rationale</span>
                        <span className="text-gray-400 text-xs">{expandedRationale === yr.year ? "▲" : "▼"}</span>
                      </button>
                      {expandedRationale === yr.year && (
                        <div className="px-4 pb-3 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3 bg-gray-50">
                          {yr.rationale}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Download card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Download Excel Model</h2>
              <p className="text-sm text-gray-500 mb-5">
                Fully editable Excel file with 4 sheets and live formulas. Change any assumption
                in the Assumptions sheet and all three statements update automatically.
              </p>

              <div className="flex flex-wrap gap-2 mb-6">
                {["📊 Income Statement", "🏦 Balance Sheet", "💵 Cash Flow Statement", "⚡ Live Excel Formulas"].map((pill) => (
                  <span key={pill} className="text-xs font-medium bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full">{pill}</span>
                ))}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="bg-gray-900 text-white text-sm font-medium px-6 py-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {downloading ? "Generating…" : "⬇ Download Excel Model (.xlsx)"}
                </button>
                <button
                  onClick={() => { setFiles([]); setStep(3); }}
                  className="text-sm text-gray-500 px-4 py-2.5 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  ← Upload Different Documents
                </button>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
