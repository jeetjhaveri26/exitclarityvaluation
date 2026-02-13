"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AppHeader } from "@/components/app-header";
import { useCompany } from "@/components/providers/company-provider";
import {
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Mail,
  Scale,
} from "lucide-react";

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

function getFitScoreColor(score: number): string {
  if (score >= 80) return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (score >= 60) return "bg-blue-100 text-blue-800 border-blue-200";
  return "bg-gray-100 text-gray-700 border-gray-200";
}

function getFitScoreLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

export default function MemoPage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Category selection state
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showSelection, setShowSelection] = useState(false);

  // Decision memo data
  const [memo, setMemo] = useState<{
    companyName: string;
    generatedAt: string;
    decisionMemo: DecisionMemoData | null;
  } | null>(null);

  useEffect(() => {
    fetchMemo();
  }, [selectedCompany?.id]);

  const fetchMemo = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/memo${params}`);
      const data = await response.json();

      // Always capture categories for re-generation
      if (data.categories) {
        setCategories(data.categories);
      }

      if (response.ok && data.memo?.decisionMemo) {
        setMemo(data.memo);
      } else if (response.ok && data.memo?.isLegacy) {
        // Legacy memo — show selection UI to regenerate
        setShowSelection(true);
      } else if (response.status === 404 && data.needsGeneration) {
        setShowSelection(true);
        if (data.categories) {
          setCategories(data.categories);
          // Pre-select top categories
          const preSelected = data.categories.slice(0, 3).map((c: CategoryOption) => c.id);
          setSelectedIds(new Set(preSelected));
        }
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(data.error || "Failed to load memo");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCategory = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };

  const generateMemo = async () => {
    if (selectedIds.size < 2) {
      setError("Please select at least 2 buyer categories to compare.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setShowSelection(false);

    try {
      const response = await fetch("/api/memo/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryIds: Array.from(selectedIds),
          companyId: selectedCompany?.id,
        }),
      });

      const data = await response.json();

      if (response.ok && data.memo?.decisionMemo) {
        setMemo(data.memo);
      } else {
        setError(data.error || "Failed to generate memo");
        setShowSelection(true);
      }
    } catch {
      setError("Network error. Please try again.");
      setShowSelection(true);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = () => {
    setShowSelection(true);
    setMemo(null);
  };

  const handleDownloadPDF = async () => {
    const html2pdfLib = (await import("html2pdf.js")).default;

    const opt = {
      margin: 0,
      image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" as const },
    };

    // Cover page is always page 1
    const coverPage = document.querySelector(".pdf-cover-page") as HTMLElement;
    if (!coverPage) return;

    coverPage.classList.add("pdf-export-page");
    await new Promise((resolve) => setTimeout(resolve, 50));

    const pdfInstance: any = await html2pdfLib()
      .set(opt)
      .from(coverPage)
      .toPdf()
      .get("pdf");

    coverPage.classList.remove("pdf-export-page");

    // Gather all content sections for dynamic pagination
    const sections = document.querySelectorAll("[data-pdf-section]");
    if (sections.length === 0) {
      pdfInstance.save(
        `${memo?.companyName || "ExitClarity"}_Decision_Memo.pdf`
      );
      return;
    }

    // Page dimensions in px (at 96 DPI: 8.5in = 816px, 11in = 1056px)
    const PAGE_W = 816;
    const PAGE_H = 1056;
    const PADDING = 58; // 0.6in padding
    const FOOTER_H = 50;
    const CONTENT_H = PAGE_H - 2 * PADDING - FOOTER_H;

    // Build pages dynamically by measuring section heights
    const pageContainer = document.createElement("div");
    pageContainer.style.cssText = `
      position: absolute; left: -9999px; top: 0;
      width: ${PAGE_W}px; background: white;
      font-family: inherit;
    `;
    document.body.appendChild(pageContainer);

    const measureWrapper = document.createElement("div");
    measureWrapper.style.cssText = `
      width: ${PAGE_W - 2 * PADDING}px;
      padding: 0;
    `;
    pageContainer.appendChild(measureWrapper);

    // Measure each section's height
    const sectionHeights: number[] = [];
    const sectionClones: HTMLElement[] = [];
    sections.forEach((section) => {
      const clone = section.cloneNode(true) as HTMLElement;
      clone.style.position = "static";
      clone.style.visibility = "hidden";
      measureWrapper.appendChild(clone);
      sectionHeights.push(clone.offsetHeight);
      measureWrapper.removeChild(clone);
      sectionClones.push(clone);
    });

    // Distribute sections across pages
    const pages: HTMLElement[][] = [];
    let currentPage: HTMLElement[] = [];
    let currentHeight = 0;

    for (let i = 0; i < sectionClones.length; i++) {
      const sectionH = sectionHeights[i];
      const isHeader = sectionClones[i].getAttribute("data-pdf-section") === "header";

      if (currentHeight + sectionH > CONTENT_H && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        currentHeight = 0;
      }

      // Orphan prevention: if this is a header, check if next section fits
      if (isHeader && i + 1 < sectionClones.length) {
        const nextH = sectionHeights[i + 1];
        const remainingAfterHeader = CONTENT_H - currentHeight - sectionH;
        if (remainingAfterHeader < Math.min(100, nextH)) {
          if (currentPage.length > 0) {
            pages.push(currentPage);
            currentPage = [];
            currentHeight = 0;
          }
        }
      }

      currentPage.push(sectionClones[i]);
      currentHeight += sectionH;
    }
    if (currentPage.length > 0) {
      pages.push(currentPage);
    }

    // Render each dynamically-built page
    for (let p = 0; p < pages.length; p++) {
      const pageDiv = document.createElement("div");
      pageDiv.className = "pdf-page pdf-export-page";
      pageDiv.style.cssText = `
        width: 8.5in; height: 11in; min-height: 11in; max-height: 11in;
        margin: 0; padding: 0.6in; border: none; border-radius: 0;
        box-sizing: border-box; overflow: hidden;
        background: white; display: flex; flex-direction: column;
        position: absolute; left: -9999px; top: 0;
      `;

      const contentDiv = document.createElement("div");
      contentDiv.className = "pdf-content";
      contentDiv.style.flex = "1";

      for (const section of pages[p]) {
        const liveClone = section.cloneNode(true) as HTMLElement;
        liveClone.style.visibility = "visible";
        contentDiv.appendChild(liveClone);
      }

      pageDiv.appendChild(contentDiv);

      const footer = document.createElement("div");
      footer.className = "pdf-page-footer";
      footer.innerHTML = `
        <span class="pdf-brand-small">Exit<span style="font-weight:400">Clarity</span></span>
        <span>Decision Memo</span>
        <span>Page ${p + 2}</span>
      `;
      pageDiv.appendChild(footer);

      document.body.appendChild(pageDiv);
      await new Promise((resolve) => setTimeout(resolve, 50));

      pdfInstance.addPage();
      const canvas = (await html2pdfLib()
        .set(opt)
        .from(pageDiv)
        .toCanvas()
        .get("canvas")) as HTMLCanvasElement;

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      pdfInstance.addImage(imgData, "JPEG", 0, 0, 8.5, 11);

      document.body.removeChild(pageDiv);
    }

    // Cleanup
    document.body.removeChild(pageContainer);

    pdfInstance.save(
      `${memo?.companyName || "ExitClarity"}_Decision_Memo.pdf`
    );
  };

  if (isLoading || isGenerating) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">
            {isGenerating
              ? "Generating your Decision Memo..."
              : "Loading..."}
          </p>
        </div>
      </div>
    );
  }

  // CATEGORY SELECTION VIEW
  if (showSelection || !memo?.decisionMemo) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader
          showBackButton
          backUrl="/universe"
          backLabel="Back to Buyer Categories"
        />

        <main className="container mx-auto px-4 py-8">
          <div className="max-w-3xl mx-auto space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Scale className="h-5 w-5 text-muted-foreground" />
                <h2 className="text-xl sm:text-2xl font-semibold">
                  Decision Memo
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Select 2-3 buyer categories to compare in a board-ready
                decision document.
              </p>
            </div>

            {error && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-3">
              {categories.map((cat) => {
                const isSelected = selectedIds.has(cat.id);
                return (
                  <Card
                    key={cat.id}
                    className={`cursor-pointer transition-all ${
                      isSelected
                        ? "border-2 border-primary bg-primary/5"
                        : "hover:border-primary/50"
                    }`}
                    onClick={() => toggleCategory(cat.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-muted-foreground/30"
                          }`}
                        >
                          {isSelected && (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">
                              {cat.name}
                            </span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full border ${getFitScoreColor(
                                cat.fitScore
                              )}`}
                            >
                              {cat.fitScore}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {cat.description}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                {selectedIds.size} of {Math.min(3, categories.length)} selected
                (min 2, max 3)
              </span>
              <Button
                onClick={generateMemo}
                disabled={selectedIds.size < 2}
              >
                Generate Decision Memo
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // DECISION MEMO DOCUMENT VIEW
  const dm = memo.decisionMemo;

  return (
    <div className="min-h-screen bg-background">
      {/* Web-only header */}
      <div className="no-print">
        <AppHeader
          showBackButton
          backUrl="/universe"
          backLabel="Back to Buyer Categories"
        />
      </div>

      {/* Action bar */}
      <div className="no-print border-b bg-muted/30">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-4 w-4" />
              <span>Exit Path Decision Memo</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={handleRegenerate}
              >
                Regenerate
              </Button>
              <Button
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={handleDownloadPDF}
              >
                <Download className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Download </span>PDF
              </Button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="no-print container mx-auto px-4 py-4">
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
            {error}
          </div>
        </div>
      )}

      {/* PDF DOCUMENT */}
      <div className="pdf-document">
        {/* PAGE 1: Cover Page */}
        <div className="pdf-page pdf-cover-page">
          <div className="pdf-cover-header">
            <div className="pdf-brand">
              Exit<span className="font-normal">Clarity</span>
            </div>
          </div>
          <div className="pdf-cover-content">
            <h1 className="pdf-cover-title">
              Exit Path
              <br />
              Decision Memo
            </h1>
            <div className="pdf-cover-company">{dm.companyName}</div>
          </div>
          <div className="pdf-cover-summary-section">
            <div className="pdf-cover-section-label">EXECUTIVE SUMMARY</div>
            <p className="pdf-cover-summary">{dm.executiveSummary}</p>
          </div>
          <div className="pdf-page-footer pdf-cover-page-footer">
            <span className="pdf-brand-small">
              Exit<span className="font-normal">Clarity</span>
            </span>
            <span>Decision Memo</span>
            <span>Page 1</span>
          </div>
        </div>

        {/* ============================================ */}
        {/* CONTENT SECTIONS — dynamically paginated at PDF export */}
        {/* ============================================ */}
        <div className="pdf-sections-container">
          {/* Section: Comparison header */}
          <div data-pdf-section="header" className="pdf-page-header pdf-section-block">
            <h2>Buyer Categories Under Consideration</h2>
            <p className="pdf-subtitle">
              {dm.categories.length} paths compared side by side
            </p>
          </div>

          {/* Section: Comparison Table */}
          <div data-pdf-section="content" className="pdf-section-block">
            <div className="dm-table-wrapper">
              <table className="dm-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Fit</th>
                    <th>Expected Structure</th>
                    <th>Timeline</th>
                    <th>Key Strength</th>
                    <th>Key Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {dm.categories.map((cat, i) => (
                    <tr key={i}>
                      <td className="dm-table-name">{cat.name}</td>
                      <td>
                        <span
                          className={`dm-fit-pill ${getFitScoreColor(
                            cat.fitScore
                          )}`}
                        >
                          {cat.fitScore}
                        </span>
                      </td>
                      <td>{cat.expectedStructure}</td>
                      <td>{cat.timeline}</td>
                      <td>{cat.keyStrength}</td>
                      <td>{cat.keyRisk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: Tradeoffs header */}
          <div data-pdf-section="header" className="pdf-page-header pdf-section-block" style={{ marginTop: "2rem" }}>
            <h2>What You Get vs. What You Give Up</h2>
            <p className="pdf-subtitle">Detailed comparison by category</p>
          </div>

          {/* Section: Each category tradeoff */}
          {dm.categories.map((cat, i) => (
            <div key={i} data-pdf-section="content" className="dm-tradeoff-section pdf-section-block">
              <div className="dm-tradeoff-header">
                <span className="dm-tradeoff-label">Category {String.fromCharCode(65 + i)}</span>
                <h3 className="dm-tradeoff-name">{cat.name}</h3>
              </div>

              <div className="dm-tradeoff-grid">
                <div className="dm-tradeoff-item">
                  <div className="dm-tradeoff-item-header">
                    <TrendingUp className="pdf-icon-small" style={{ color: "#16a34a" }} />
                    <span>Fit & Likelihood</span>
                  </div>
                  <p className="pdf-text-small">{cat.fitAndLikelihood}</p>
                </div>
                <div className="dm-tradeoff-item">
                  <div className="dm-tradeoff-item-header">
                    <Scale className="pdf-icon-small" style={{ color: "#2563eb" }} />
                    <span>Speed & Structure</span>
                  </div>
                  <p className="pdf-text-small">{cat.speedAndStructure}</p>
                </div>
                <div className="dm-tradeoff-item dm-tradeoff-give-up">
                  <div className="dm-tradeoff-item-header">
                    <TrendingDown className="pdf-icon-small" style={{ color: "#dc2626" }} />
                    <span>What You Give Up</span>
                  </div>
                  <p className="pdf-text-small">{cat.whatYouGiveUp}</p>
                </div>
              </div>
            </div>
          ))}

          {/* Section: Closing Summary */}
          {dm.closingSummary && (
            <div data-pdf-section="content" className="pdf-section-block">
              <div className="dm-closing-summary">
                <p className="pdf-text">{dm.closingSummary}</p>
              </div>
            </div>
          )}

          {/* Section: Decision Framework header */}
          <div data-pdf-section="header" className="pdf-page-header pdf-section-block" style={{ marginTop: "2rem" }}>
            <h2>Decision Framework</h2>
            <p className="pdf-subtitle">
              Priorities, tensions, and recommendation
            </p>
          </div>

          {/* Section: Tradeoff Matrix */}
          {dm.tradeoffMatrix.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <Scale className="pdf-icon" />
                <h3>If You Prioritize...</h3>
              </div>
              <div className="dm-table-wrapper">
                <table className="dm-table dm-matrix-table">
                  <thead>
                    <tr>
                      <th>If you prioritize...</th>
                      <th>Best path</th>
                      <th>Why</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dm.tradeoffMatrix.map((row, i) => (
                      <tr key={i}>
                        <td className="dm-table-name">{row.priority}</td>
                        <td className="dm-table-highlight">
                          {row.bestPath}
                        </td>
                        <td>{row.why}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section: Key Tensions */}
          {dm.tensionsToResolve.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <AlertTriangle className="pdf-icon" />
                <h3>Key Tensions to Resolve</h3>
              </div>
              <div className="dm-tensions-list">
                {dm.tensionsToResolve.map((t, i) => (
                  <div key={i} className="dm-tension-item">
                    <div className="dm-tension-bullet">{i + 1}</div>
                    <div>
                      <div className="dm-tension-statement">
                        {t.tension}
                        {t.affectsCategories.length > 0 && (
                          <span className="dm-tension-affects">
                            {" "}
                            &mdash; affects{" "}
                            {t.affectsCategories.join(", ")}
                          </span>
                        )}
                      </div>
                      <p className="pdf-text-small">{t.whyItMatters}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Recommendation */}
          <div data-pdf-section="content" className="pdf-section-block">
            <div className="dm-recommendation">
              <div className="dm-recommendation-header">
                <CheckCircle2 className="h-5 w-5" />
                <h3>Recommendation</h3>
              </div>
              <p className="pdf-text">{dm.recommendation}</p>
            </div>
          </div>

          {/* Section: Next Steps */}
          <div data-pdf-section="content" className="pdf-section-block">
            <div className="dm-next-steps">
              <h4>Next Steps</h4>
              <ul>
                {dm.nextSteps.map((step, i) => (
                  <li key={i}>
                    <ArrowRight className="pdf-bullet-icon" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Section: CTA */}
          <div data-pdf-section="content" className="pdf-section-block">
            <div className="dm-cta">
              <Mail className="dm-cta-icon" />
              <div>
                <div className="dm-cta-title">
                  Need Help With Next Steps?
                </div>
                <p className="dm-cta-text">
                  For assistance with outreach strategy and transaction
                  support, contact{" "}
                  <a
                    href="mailto:help@exitvelocity.me"
                    className="dm-cta-link"
                  >
                    help@exitvelocity.me
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Web-only footer */}
      <div className="no-print container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="border-2 rounded-lg p-6 bg-muted/30">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="h-6 w-6 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold">
                    Decision memo ready
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Download the PDF to share with your board or advisors.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/universe")}
                >
                  Buyer Categories
                </Button>
                <Button size="sm" onClick={handleDownloadPDF}>
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PDF + Decision Memo Styles */}
      <style jsx global>{`
        /* ============================================ */
        /* PDF DOCUMENT STYLES */
        /* ============================================ */

        .pdf-document {
          max-width: 816px;
          margin: 0 auto;
          padding: 2rem 1rem;
        }

        .pdf-page {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          margin-bottom: 2rem;
          padding: 3rem;
          position: relative;
          display: flex;
          flex-direction: column;
        }

        .pdf-export-page {
          width: 8.5in !important;
          height: 11in !important;
          min-height: 11in !important;
          max-height: 11in !important;
          margin: 0 !important;
          padding: 0.6in !important;
          border: none !important;
          border-radius: 0 !important;
          box-sizing: border-box !important;
          overflow: hidden !important;
        }

        .pdf-export-page.pdf-cover-page {
          padding: 0.6in !important;
        }

        /* Cover Page */
        .pdf-cover-page {
          background: #171717;
          color: white;
        }

        .pdf-cover-header {
          padding-bottom: 2rem;
        }

        .pdf-brand {
          font-size: 1.5rem;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        .pdf-cover-content {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 2rem 0;
          min-height: 400px;
        }

        .pdf-cover-title {
          font-size: 3.5rem;
          font-weight: 700;
          line-height: 1.1;
          letter-spacing: -0.03em;
          margin-bottom: 1.5rem;
        }

        .pdf-cover-company {
          font-size: 1.75rem;
          color: rgba(255, 255, 255, 0.9);
          font-weight: 600;
        }

        .pdf-cover-summary-section {
          background: rgba(255, 255, 255, 0.08);
          padding: 1.5rem;
          margin-top: auto;
        }

        .pdf-cover-section-label {
          font-size: 0.75rem;
          font-weight: 600;
          letter-spacing: 0.1em;
          color: rgba(255, 255, 255, 0.6);
          margin-bottom: 0.75rem;
          text-transform: uppercase;
        }

        .pdf-cover-summary {
          font-size: 0.9375rem;
          line-height: 1.6;
          color: rgba(255, 255, 255, 0.9);
        }

        .pdf-cover-page-footer {
          border-top-color: rgba(255, 255, 255, 0.15);
          color: rgba(255, 255, 255, 0.6);
          margin-top: 1.5rem;
        }

        .pdf-cover-page-footer .pdf-brand-small {
          color: rgba(255, 255, 255, 0.8);
        }

        /* Page Header */
        .pdf-page-header {
          margin-bottom: 2rem;
          padding-bottom: 1rem;
          border-bottom: 2px solid #e5e7eb;
        }

        .pdf-page-header h2 {
          font-size: 1.75rem;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 0.25rem;
        }

        .pdf-subtitle {
          font-size: 0.875rem;
          color: #64748b;
        }

        .pdf-content {
          flex: 1;
        }

        .pdf-section {
          margin-bottom: 2rem;
        }

        .pdf-section-header {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 0.75rem;
        }

        .pdf-section-header h3 {
          font-size: 1.125rem;
          font-weight: 600;
          color: #1e293b;
        }

        .pdf-icon {
          width: 1.25rem;
          height: 1.25rem;
          color: #64748b;
        }

        .pdf-icon-small {
          width: 1rem;
          height: 1rem;
        }

        .pdf-text {
          font-size: 0.9375rem;
          line-height: 1.7;
          color: #374151;
          margin-bottom: 1rem;
        }

        .pdf-text-small {
          font-size: 0.875rem;
          line-height: 1.6;
          color: #4b5563;
        }

        .pdf-bullet-icon {
          width: 0.875rem;
          height: 0.875rem;
          color: #9ca3af;
          flex-shrink: 0;
          margin-top: 0.125rem;
        }

        /* Page Footer */
        .pdf-page-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 1.5rem;
          margin-top: auto;
          border-top: 1px solid #e5e7eb;
          font-size: 0.75rem;
          color: #94a3b8;
        }

        .pdf-brand-small {
          font-weight: 700;
          color: #64748b;
        }

        /* Sections container - web display */
        .pdf-sections-container {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          margin-bottom: 2rem;
          padding: 3rem;
        }

        .pdf-section-block {
          margin-bottom: 1rem;
        }

        /* ============================================ */
        /* DECISION MEMO STYLES */
        /* ============================================ */

        /* Comparison Table */
        .dm-table-wrapper {
          overflow-x: auto;
          margin-top: 0.5rem;
        }

        .dm-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.8125rem;
        }

        .dm-table th {
          text-align: left;
          padding: 0.625rem 0.75rem;
          background: #f8fafc;
          border-bottom: 2px solid #e2e8f0;
          font-weight: 600;
          color: #475569;
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .dm-table td {
          padding: 0.625rem 0.75rem;
          border-bottom: 1px solid #f1f5f9;
          color: #374151;
          vertical-align: top;
          line-height: 1.5;
        }

        .dm-table-name {
          font-weight: 600;
          color: #1e293b;
          white-space: nowrap;
        }

        .dm-table-highlight {
          font-weight: 600;
          color: #2563eb;
        }

        .dm-fit-pill {
          display: inline-block;
          padding: 0.125rem 0.5rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 700;
          border: 1px solid;
        }

        .dm-matrix-table td:first-child {
          font-weight: 600;
          color: #1e293b;
        }

        /* Tradeoff Section */
        .dm-tradeoff-section {
          margin-bottom: 1.5rem;
          padding-bottom: 1.5rem;
          border-bottom: 1px solid #f1f5f9;
        }

        .dm-tradeoff-section:last-of-type {
          border-bottom: none;
        }

        .dm-tradeoff-header {
          margin-bottom: 0.75rem;
        }

        .dm-tradeoff-label {
          font-size: 0.6875rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #94a3b8;
        }

        .dm-tradeoff-name {
          font-size: 1.0625rem;
          font-weight: 700;
          color: #1e293b;
          margin-top: 0.125rem;
        }

        .dm-tradeoff-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem;
        }

        .dm-tradeoff-item {
          padding: 0.75rem;
          background: #f8fafc;
          border-radius: 6px;
          border: 1px solid #e2e8f0;
        }

        .dm-tradeoff-give-up {
          grid-column: span 2;
          background: #fef2f2;
          border-color: #fecaca;
        }

        .dm-tradeoff-item-header {
          display: flex;
          align-items: center;
          gap: 0.375rem;
          font-size: 0.75rem;
          font-weight: 600;
          color: #475569;
          margin-bottom: 0.375rem;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        /* Closing Summary */
        .dm-closing-summary {
          padding: 1rem 1.25rem;
          background: #f8fafc;
          border-left: 4px solid #1e293b;
          border-radius: 0 8px 8px 0;
          margin-top: 1rem;
        }

        .dm-closing-summary .pdf-text {
          margin-bottom: 0;
        }

        /* Tensions */
        .dm-tensions-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .dm-tension-item {
          display: flex;
          gap: 0.75rem;
          padding: 0.75rem;
          background: #fafafa;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
        }

        .dm-tension-bullet {
          flex-shrink: 0;
          width: 1.5rem;
          height: 1.5rem;
          border-radius: 50%;
          background: #f1f5f9;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.6875rem;
          font-weight: 700;
          color: #475569;
        }

        .dm-tension-statement {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.25rem;
        }

        .dm-tension-affects {
          font-weight: 400;
          color: #64748b;
          font-size: 0.8125rem;
        }

        /* Recommendation */
        .dm-recommendation {
          padding: 1.25rem 1.5rem;
          background: #f0fdf4;
          border: 2px solid #86efac;
          border-radius: 8px;
          margin-bottom: 1.5rem;
        }

        .dm-recommendation-header {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 0.75rem;
          color: #16a34a;
        }

        .dm-recommendation-header h3 {
          font-size: 1rem;
          font-weight: 700;
          color: #166534;
        }

        .dm-recommendation .pdf-text {
          margin-bottom: 0;
        }

        /* Next Steps */
        .dm-next-steps {
          margin-bottom: 1.5rem;
        }

        .dm-next-steps h4 {
          font-size: 0.875rem;
          font-weight: 600;
          color: #475569;
          margin-bottom: 0.5rem;
        }

        .dm-next-steps ul {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .dm-next-steps li {
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
          font-size: 0.875rem;
          color: #374151;
          margin-bottom: 0.375rem;
        }

        /* CTA */
        .dm-cta {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          padding: 1.25rem 1.5rem;
          background: #f8fafc;
          border: 2px solid #e2e8f0;
          border-radius: 8px;
        }

        .dm-cta-icon {
          width: 1.25rem;
          height: 1.25rem;
          color: #64748b;
          flex-shrink: 0;
          margin-top: 0.125rem;
        }

        .dm-cta-title {
          font-size: 0.9375rem;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.25rem;
        }

        .dm-cta-text {
          font-size: 0.875rem;
          color: #64748b;
          line-height: 1.6;
          margin: 0;
        }

        .dm-cta-link {
          color: #2563eb;
          text-decoration: underline;
          text-underline-offset: 2px;
        }

        /* ============================================ */
        /* PRINT STYLES */
        /* ============================================ */

        @media print {
          .no-print {
            display: none !important;
          }

          body {
            background: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .pdf-document {
            max-width: none;
            padding: 0;
            margin: 0;
          }

          .pdf-page {
            width: 8.5in;
            height: 11in;
            border: none;
            border-radius: 0;
            margin: 0;
            padding: 0.6in;
            box-sizing: border-box;
            page-break-after: always;
          }

          .pdf-page:last-child {
            page-break-after: avoid;
          }

          .pdf-cover-page {
            background: #171717 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .dm-tradeoff-section,
          .dm-table,
          .dm-tension-item,
          .dm-recommendation {
            page-break-inside: avoid;
          }

          @page {
            margin: 0.5in;
            size: letter;
          }
        }

        /* ============================================ */
        /* RESPONSIVE */
        /* ============================================ */

        @media (max-width: 768px) {
          .pdf-page {
            padding: 1.5rem;
            min-height: auto;
          }

          .pdf-cover-title {
            font-size: 2.5rem;
          }

          .dm-tradeoff-grid {
            grid-template-columns: 1fr;
          }

          .dm-tradeoff-give-up {
            grid-column: span 1;
          }

          .dm-table {
            font-size: 0.75rem;
          }

          .dm-table th,
          .dm-table td {
            padding: 0.5rem;
          }
        }
      `}</style>
    </div>
  );
}
