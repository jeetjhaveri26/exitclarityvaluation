"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/app-header";
import { Badge } from "@/components/ui/badge";
import {
  Download,
  Target,
  TrendingUp,
  TrendingDown,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Building2,
  Clock,
  ArrowRight,
  Users,
  Mail,
} from "lucide-react";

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

function getFitScoreLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

function getFitScoreColor(score: number): string {
  if (score >= 80) return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (score >= 60) return "bg-blue-100 text-blue-800 border-blue-200";
  return "bg-gray-100 text-gray-700 border-gray-200";
}

export default function CategoryDeepDivePage() {
  const router = useRouter();
  const params = useParams();
  const categoryId = params.categoryId as string;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DeepDiveData | null>(null);

  useEffect(() => {
    if (categoryId) {
      fetchDeepDive();
    }
  }, [categoryId]);

  const fetchDeepDive = async () => {
    try {
      const response = await fetch(`/api/universe/${categoryId}`);
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(result.error || "Failed to load deep dive");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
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
        `${data?.companyName || "ExitClarity"}_${data?.categoryName || "DeepDive"}.pdf`
      );
      return;
    }

    // Page dimensions in px (at 96 DPI: 8.5in = 816px, 11in = 1056px)
    const PAGE_W = 816;
    const PAGE_H = 1056;
    const PADDING = 58; // 0.6in padding
    const FOOTER_H = 50; // footer height
    const CONTENT_H = PAGE_H - 2 * PADDING - FOOTER_H;

    // Build pages dynamically by measuring section heights
    const pageContainer = document.createElement("div");
    pageContainer.style.cssText = `
      position: absolute; left: -9999px; top: 0;
      width: ${PAGE_W}px; background: white;
      font-family: inherit;
    `;
    document.body.appendChild(pageContainer);

    // Create a measurement wrapper matching pdf-page content area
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

      // If adding this section would overflow, start a new page
      if (currentHeight + sectionH > CONTENT_H && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        currentHeight = 0;
      }

      // Orphan prevention: if this is a header, check if the next section
      // can fit at least 100px on the same page
      if (isHeader && i + 1 < sectionClones.length) {
        const nextH = sectionHeights[i + 1];
        const remainingAfterHeader = CONTENT_H - currentHeight - sectionH;
        if (remainingAfterHeader < Math.min(100, nextH)) {
          // Move header to next page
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

      // Add footer
      const footer = document.createElement("div");
      footer.className = "pdf-page-footer";
      footer.innerHTML = `
        <span class="pdf-brand-small">Exit<span style="font-weight:400">Clarity</span></span>
        <span>Buyer Deep Dive</span>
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
      `${data?.companyName || "ExitClarity"}_${data?.categoryName || "DeepDive"}.pdf`
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">
            Building your deep dive analysis...
          </p>
          <p className="text-xs text-muted-foreground/60">
            First load generates AI analysis (may take 30-60 seconds)
          </p>
        </div>
      </div>
    );
  }

  // Parse buyer thesis into sections
  const thesisSections = parseBuyerThesis(data?.buyerThesis || "");
  const sortedTensions = [...(data?.tensions || [])].sort((a, b) => a.rank - b.rank);
  const highPrepItems = (data?.prepRoadmap || []).filter((p) => p.priority === "high");
  const medPrepItems = (data?.prepRoadmap || []).filter((p) => p.priority !== "high");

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

      {/* Action bar - web only */}
      <div className="no-print border-b bg-muted/30">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Target className="h-4 w-4" />
              <span>
                Deep Dive: {data?.categoryName}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="default"
                className="flex-1 sm:flex-none sm:h-9"
                onClick={() => router.push("/universe")}
              >
                All Categories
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

      {/* Error display */}
      {error && (
        <div className="no-print container mx-auto px-4 py-4">
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
            {error}
          </div>
        </div>
      )}

      {/* ============================================ */}
      {/* PDF DOCUMENT STARTS HERE */}
      {/* ============================================ */}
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
              Buyer Category
              <br />
              Deep Dive
            </h1>
            <div className="pdf-cover-company">{data?.companyName}</div>
            <div style={{ marginTop: "1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
              <div
                className={`pdf-fit-badge ${getFitScoreColor(data?.fitScore || 0)}`}
              >
                <span className="pdf-fit-score">{data?.fitScore}</span>
                <span className="pdf-fit-label">
                  {getFitScoreLabel(data?.fitScore || 0)}
                </span>
              </div>
            </div>
          </div>
          <div className="pdf-cover-summary-section">
            <div className="pdf-cover-section-label">
              {data?.categoryName}
            </div>
            <p className="pdf-cover-summary">
              {data?.description ||
                thesisSections.acquisitionCase ||
                "This document provides a comprehensive analysis of this buyer category, including deal structure expectations, negotiation tensions, and preparation roadmap."}
            </p>
          </div>
          <div className="pdf-page-footer pdf-cover-page-footer">
            <span className="pdf-brand-small">
              Exit<span className="font-normal">Clarity</span>
            </span>
            <span>Buyer Deep Dive</span>
            <span>Page 1</span>
          </div>
        </div>

        {/* ============================================ */}
        {/* CONTENT SECTIONS — dynamically paginated at PDF export */}
        {/* Each data-pdf-section is measured and distributed across pages */}
        {/* ============================================ */}
        <div className="pdf-sections-container">
          {/* Section: Why This Buyer Type header */}
          <div data-pdf-section="header" className="pdf-page-header pdf-section-block">
            <h2>Why This Buyer Type</h2>
            <p className="pdf-subtitle">
              Strategic rationale for {data?.categoryName}
            </p>
          </div>

          {/* Section: Acquisition Case */}
          {thesisSections.acquisitionCase && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <Target className="pdf-icon" />
                <h3>The Acquisition Case</h3>
              </div>
              <p className="pdf-text">{thesisSections.acquisitionCase}</p>
            </div>
          )}

          {/* Section: Why this category */}
          {thesisSections.whyThisCategory && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <Users className="pdf-icon" />
                <h3>Why {data?.categoryName}</h3>
              </div>
              <p className="pdf-text">{thesisSections.whyThisCategory}</p>
            </div>
          )}

          {/* Section: Strengths & Gaps */}
          <div data-pdf-section="content" className="pdf-section-block">
            <div className="pdf-two-column">
              {data?.strengths && data.strengths.length > 0 && (
                <div className="pdf-column pdf-column-green">
                  <div className="pdf-column-header">
                    <TrendingUp className="pdf-icon-small" />
                    <h4>What They&apos;d Value</h4>
                  </div>
                  <ul className="pdf-strengths-list">
                    {data.strengths.map((s, i) => (
                      <li key={i}>
                        <ArrowRight className="pdf-bullet-icon" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {data?.gaps && data.gaps.length > 0 && (
                <div className="pdf-column pdf-column-amber">
                  <div className="pdf-column-header">
                    <TrendingDown className="pdf-icon-small" />
                    <h4>What They&apos;d Probe</h4>
                  </div>
                  <ul className="pdf-strengths-list">
                    {data.gaps.map((g, i) => (
                      <li key={i}>
                        <AlertCircle className="pdf-bullet-icon" />
                        <span>{g}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Section: Example Buyers */}
          {data?.exampleBuyers && data.exampleBuyers.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block" style={{ marginTop: "1.5rem" }}>
              <div className="pdf-section-header">
                <Building2 className="pdf-icon" />
                <h3>Example Buyers</h3>
              </div>
              <div className="pdf-buyer-grid">
                {(data.exampleBuyers as ExampleBuyer[]).map((buyer, i) => (
                  <div key={i} className="pdf-buyer-card">
                    <div className="pdf-buyer-name">{buyer.name}</div>
                    <p className="pdf-text-small">{buyer.rationale}</p>
                    {buyer.maActivity && (
                      <p className="pdf-text-small" style={{ marginTop: "0.5rem", fontStyle: "italic", color: "#64748b" }}>
                        M&A Activity: {buyer.maActivity}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Deal Structure header */}
          <div data-pdf-section="header" className="pdf-page-header pdf-section-block" style={{ marginTop: "2rem" }}>
            <h2>Deal Structure & Tensions</h2>
            <p className="pdf-subtitle">
              Expected terms and negotiation dynamics
            </p>
          </div>

          {/* Section: Deal Structure cards */}
          <div data-pdf-section="content" className="pdf-section pdf-section-block">
            <div className="pdf-section-header">
              <DollarSign className="pdf-icon" />
              <h3>Expected Deal Structure</h3>
            </div>
            <div className="dd-structure-grid">
              <div className="dd-structure-card">
                <div className="dd-structure-label">Cash vs. Equity</div>
                <p className="pdf-text-small">
                  {data?.structures?.[0]?.upfrontCashRange ||
                    data?.dealStructure?.cashEquitySplit ||
                    "Varies by deal"}
                </p>
              </div>
              <div className="dd-structure-card">
                <div className="dd-structure-label">Earnout Expectations</div>
                <p className="pdf-text-small">
                  {data?.structures?.[0]?.earnoutLikelihood
                    ? `Likelihood: ${data.structures[0].earnoutLikelihood}`
                    : data?.dealStructure?.earnoutNorms ||
                      "Depends on risk allocation"}
                </p>
              </div>
              <div className="dd-structure-card">
                <div className="dd-structure-label">Retention & Transition</div>
                <p className="pdf-text-small">
                  {data?.structures?.[0]?.retentionExpectation ||
                    data?.dealStructure?.employmentTerms ||
                    "Negotiated case-by-case"}
                </p>
              </div>
            </div>
          </div>

          {/* Section: Tensions */}
          {sortedTensions.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <AlertTriangle className="pdf-icon" />
                <h3>Tensions to Navigate</h3>
              </div>
              <div className="dd-tensions-list">
                {sortedTensions.map((tension, i) => (
                  <div key={i} className="dd-tension-card">
                    <div className="dd-tension-rank">#{tension.rank}</div>
                    <div className="dd-tension-content">
                      <div className="dd-tension-statement">
                        {tension.statement}
                        {tension.severity && (
                          <span
                            className={`dd-tension-severity ${
                              tension.severity === "high"
                                ? "dd-severity-high"
                                : tension.severity === "medium"
                                ? "dd-severity-medium"
                                : ""
                            }`}
                          >
                            {tension.severity}
                          </span>
                        )}
                      </div>
                      <p className="pdf-text-small">{tension.whyItMatters}</p>
                      {tension.options.length > 0 && (
                        <div className="dd-tension-options">
                          {tension.options.map((opt, j) => (
                            <div key={j} className="dd-tension-option">
                              <CheckCircle2 className="pdf-bullet-icon" />
                              <span>{opt}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Leverage Position */}
          {((data?.leverage?.have?.length ?? 0) > 0 ||
            (data?.leverage?.against?.length ?? 0) > 0) && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <TrendingUp className="pdf-icon" />
                <h3>Your Leverage Position</h3>
              </div>
              <div className="pdf-two-column">
                <div className="pdf-column pdf-column-green">
                  <div className="pdf-column-header">
                    <TrendingUp className="pdf-icon-small" />
                    <h4>What You Have</h4>
                  </div>
                  <ul className="pdf-strengths-list">
                    {data?.leverage?.have?.map((s, i) => (
                      <li key={i}>
                        <CheckCircle2 className="pdf-bullet-icon" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pdf-column pdf-column-amber">
                  <div className="pdf-column-header">
                    <TrendingDown className="pdf-icon-small" />
                    <h4>Working Against You</h4>
                  </div>
                  <ul className="pdf-strengths-list">
                    {data?.leverage?.against?.map((w, i) => (
                      <li key={i}>
                        <AlertCircle className="pdf-bullet-icon" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Section: Preparation Roadmap header */}
          <div data-pdf-section="header" className="pdf-page-header pdf-section-block" style={{ marginTop: "2rem" }}>
            <h2>Preparation Roadmap</h2>
            <p className="pdf-subtitle">
              What to prepare before engaging {data?.categoryName}
            </p>
          </div>

          {/* Section: High Priority Prep */}
          {highPrepItems.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <AlertTriangle className="pdf-icon" />
                <h3>High Priority</h3>
              </div>
              <div className="dd-prep-list">
                {highPrepItems.map((item, i) => (
                  <div key={i} className="dd-prep-card">
                    <div className="dd-prep-header">
                      <span className="dd-prep-action">
                        {item.improve || item.action}
                      </span>
                      <div className="dd-prep-meta">
                        {item.type && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0"
                          >
                            {item.type}
                          </Badge>
                        )}
                        <span className="dd-prep-timeline">
                          <Clock className="pdf-bullet-icon" />
                          {item.timeline}
                        </span>
                      </div>
                    </div>
                    <p className="pdf-text-small">
                      {item.whyItMatters || item.rationale}
                    </p>
                    {(item.targetGood || item.targetMinimumViable) && (
                      <div className="dd-prep-targets">
                        {item.targetGood && (
                          <div className="dd-prep-target">
                            <span className="dd-prep-target-label">Target (Good):</span>
                            <span>{item.targetGood}</span>
                          </div>
                        )}
                        {item.targetMinimumViable && (
                          <div className="dd-prep-target">
                            <span className="dd-prep-target-label">
                              Minimum Viable:
                            </span>
                            <span>{item.targetMinimumViable}</span>
                          </div>
                        )}
                        {item.currentState && (
                          <div className="dd-prep-target">
                            <span className="dd-prep-target-label">
                              Current State:
                            </span>
                            <span>{item.currentState}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Additional Prep */}
          {medPrepItems.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <Clock className="pdf-icon" />
                <h3>Additional Preparation</h3>
              </div>
              <div className="dd-prep-list">
                {medPrepItems.map((item, i) => (
                  <div key={i} className="dd-prep-card dd-prep-card-secondary">
                    <div className="dd-prep-header">
                      <span className="dd-prep-action">
                        {item.improve || item.action}
                      </span>
                      <div className="dd-prep-meta">
                        {item.type && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0"
                          >
                            {item.type}
                          </Badge>
                        )}
                        <span className="dd-prep-timeline">
                          <Clock className="pdf-bullet-icon" />
                          {item.timeline}
                        </span>
                      </div>
                    </div>
                    <p className="pdf-text-small">
                      {item.whyItMatters || item.rationale}
                    </p>
                    {(item.targetGood || item.targetMinimumViable) && (
                      <div className="dd-prep-targets">
                        {item.targetGood && (
                          <div className="dd-prep-target">
                            <span className="dd-prep-target-label">Target (Good):</span>
                            <span>{item.targetGood}</span>
                          </div>
                        )}
                        {item.targetMinimumViable && (
                          <div className="dd-prep-target">
                            <span className="dd-prep-target-label">
                              Minimum Viable:
                            </span>
                            <span>{item.targetMinimumViable}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: What You Can Build */}
          {data?.leverage?.canBuild && data.leverage.canBuild.length > 0 && (
            <div data-pdf-section="content" className="pdf-section pdf-section-block">
              <div className="pdf-section-header">
                <Sparkles className="pdf-icon" />
                <h3>What You Can Build Before Going to Market</h3>
              </div>
              <ul className="pdf-strengths-list">
                {data.leverage.canBuild.map((c, i) => (
                  <li key={i}>
                    <TrendingUp className="pdf-bullet-icon" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Section: Mentor Advice */}
          {data?.mentorAdvice && (
            <div data-pdf-section="content" className="pdf-section-block">
              <div className="pdf-conclusion-callout">
                <div className="pdf-conclusion-icon">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.25rem" }}>
                    Mentor Advice
                  </div>
                  <p>{data.mentorAdvice}</p>
                </div>
              </div>
            </div>
          )}

          {/* Section: CTA */}
          <div data-pdf-section="content" className="pdf-section-block">
            <div className="dd-cta">
              <div className="dd-cta-content">
                <Mail className="dd-cta-icon" />
                <div>
                  <div className="dd-cta-title">Need Help With Next Steps?</div>
                  <p className="dd-cta-text">
                    For assistance with outreach strategy and transaction
                    support, contact{" "}
                    <a href="mailto:help@exitvelocity.me" className="dd-cta-link">
                      help@exitvelocity.me
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Web-only footer CTA */}
      <div className="no-print container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="border-2 rounded-lg p-6 bg-muted/30">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="h-6 w-6 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold">Deep dive complete</h3>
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
                  All Categories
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

      {/* PDF + Deep Dive Styles */}
      <style jsx global>{`
        /* ============================================ */
        /* PDF DOCUMENT STYLES (shared with memo) */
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

        /* Content Area */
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

        /* Two Column Layout */
        .pdf-two-column {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
          margin-top: 1.5rem;
        }

        .pdf-column {
          padding: 1.25rem;
          border-radius: 8px;
          border: 1px solid;
        }

        .pdf-column-amber {
          background: #fffbeb;
          border-color: #fcd34d;
        }

        .pdf-column-green {
          background: #f0fdf4;
          border-color: #86efac;
        }

        .pdf-column-header {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-bottom: 0.75rem;
        }

        .pdf-column-header h4 {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1e293b;
        }

        .pdf-column-amber .pdf-icon-small {
          color: #d97706;
        }

        .pdf-column-green .pdf-icon-small {
          color: #16a34a;
        }

        /* Buyer Grid */
        .pdf-buyer-grid {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .pdf-buyer-card {
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 1rem;
          background: #fafafa;
        }

        .pdf-buyer-name {
          font-size: 1rem;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.5rem;
        }

        .pdf-fit-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.375rem 0.75rem;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 600;
          border: 1px solid;
        }

        .pdf-fit-score {
          font-size: 1rem;
          font-weight: 700;
        }

        .pdf-strengths-list {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .pdf-strengths-list li {
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
          font-size: 0.875rem;
          color: #374151;
          margin-bottom: 0.5rem;
        }

        .pdf-bullet-icon {
          width: 0.875rem;
          height: 0.875rem;
          color: #9ca3af;
          flex-shrink: 0;
          margin-top: 0.125rem;
        }

        /* Conclusion Callout */
        .pdf-conclusion-callout {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          padding: 1.25rem 1.5rem;
          background: #f1f5f9;
          border-radius: 8px;
          margin-top: 1.5rem;
        }

        .pdf-conclusion-callout .pdf-conclusion-icon {
          color: #64748b;
          flex-shrink: 0;
          margin-top: 0.125rem;
        }

        .pdf-conclusion-callout p {
          font-size: 0.875rem;
          color: #64748b;
          line-height: 1.6;
          margin: 0;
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
        /* DEEP DIVE SPECIFIC STYLES */
        /* ============================================ */

        .dd-structure-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1rem;
          margin-top: 0.75rem;
        }

        .dd-structure-card {
          padding: 1rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
        }

        .dd-structure-label {
          font-size: 0.75rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 0.5rem;
        }

        /* Tensions */
        .dd-tensions-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .dd-tension-card {
          display: flex;
          gap: 0.75rem;
          padding: 1rem;
          background: #fafafa;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
        }

        .dd-tension-rank {
          flex-shrink: 0;
          width: 2rem;
          height: 2rem;
          border-radius: 50%;
          background: #f1f5f9;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.75rem;
          font-weight: 700;
          color: #475569;
        }

        .dd-tension-content {
          flex: 1;
        }

        .dd-tension-statement {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.375rem;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .dd-tension-severity {
          font-size: 0.625rem;
          font-weight: 600;
          padding: 0.125rem 0.5rem;
          border-radius: 9999px;
          border: 1px solid;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .dd-severity-high {
          color: #dc2626;
          border-color: #fca5a5;
          background: #fef2f2;
        }

        .dd-severity-medium {
          color: #d97706;
          border-color: #fcd34d;
          background: #fffbeb;
        }

        .dd-tension-options {
          margin-top: 0.5rem;
          padding-top: 0.5rem;
          border-top: 1px solid #e5e7eb;
        }

        .dd-tension-option {
          display: flex;
          align-items: flex-start;
          gap: 0.375rem;
          font-size: 0.8125rem;
          color: #64748b;
          margin-bottom: 0.25rem;
        }

        /* Prep Roadmap */
        .dd-prep-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .dd-prep-card {
          padding: 1rem;
          background: #fafafa;
          border: 1px solid #e5e7eb;
          border-left: 4px solid #1e293b;
          border-radius: 0 8px 8px 0;
        }

        .dd-prep-card-secondary {
          border-left-color: #94a3b8;
        }

        .dd-prep-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.75rem;
          margin-bottom: 0.5rem;
        }

        .dd-prep-action {
          font-size: 0.875rem;
          font-weight: 600;
          color: #1e293b;
          flex: 1;
        }

        .dd-prep-meta {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-shrink: 0;
        }

        .dd-prep-timeline {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          font-size: 0.75rem;
          color: #64748b;
        }

        .dd-prep-targets {
          margin-top: 0.5rem;
          padding-top: 0.5rem;
          border-top: 1px solid #e5e7eb;
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }

        .dd-prep-target {
          font-size: 0.8125rem;
          color: #475569;
        }

        .dd-prep-target-label {
          font-weight: 600;
          margin-right: 0.25rem;
          color: #64748b;
        }

        /* CTA */
        .dd-cta {
          margin-top: 2rem;
          padding: 1.5rem;
          background: #f8fafc;
          border: 2px solid #e2e8f0;
          border-radius: 8px;
        }

        .dd-cta-content {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
        }

        .dd-cta-icon {
          width: 1.25rem;
          height: 1.25rem;
          color: #64748b;
          flex-shrink: 0;
          margin-top: 0.125rem;
        }

        .dd-cta-title {
          font-size: 0.9375rem;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.25rem;
        }

        .dd-cta-text {
          font-size: 0.875rem;
          color: #64748b;
          line-height: 1.6;
          margin: 0;
        }

        .dd-cta-link {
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

          .pdf-buyer-card,
          .pdf-section,
          .pdf-two-column,
          .dd-tension-card,
          .dd-prep-card,
          .dd-structure-card {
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

          .pdf-two-column {
            grid-template-columns: 1fr;
          }

          .dd-structure-grid {
            grid-template-columns: 1fr;
          }

          .dd-prep-header {
            flex-direction: column;
          }

          .pdf-buyer-header {
            flex-direction: column;
            gap: 0.75rem;
          }
        }
      `}</style>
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
