"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/app-header";
import {
  FileText,
  Download,
  Target,
  TrendingUp,
  Users,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

interface BuyerCategorySummary {
  name: string;
  fitScore: number;
  keyStrengths: string[];
}

interface MemoData {
  companyName: string;
  generatedAt: string;
  narrativeText: string;
  buyerSummary: BuyerCategorySummary[];
  guidanceText: string;
}

// Parse the narrative text into structured sections
function parseNarrativeIntoSections(narrativeText: string): {
  executiveSummary: string;
  whatWeDo: string;
  whyItMatters: string[];
  constraint: string;
  opportunity: string;
  coreValueDrivers: string;
  marketContext: string;
  buyerAnalysis: string;
  bottomLine: string;
} {
  const sections: Record<string, string> = {};

  // Normalize line endings and split by ## headers
  const normalizedText = narrativeText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const parts = normalizedText.split(/^##\s+/gm);

  for (const part of parts) {
    if (!part.trim()) continue;

    const lines = part.split('\n');
    const header = lines[0].trim().toLowerCase();
    const content = lines.slice(1).join('\n').trim();

    if (header.includes('executive summary')) {
      sections.executiveSummary = content;
    } else if (header.includes('acquisition thesis')) {
      // Parse subsections
      const subParts = content.split(/^### /gm);
      for (const subPart of subParts) {
        if (!subPart.trim()) continue;
        const subLines = subPart.split('\n');
        const subHeader = subLines[0].trim().toLowerCase();
        const subContent = subLines.slice(1).join('\n').trim();

        if (subHeader.includes('what we do')) {
          sections.whatWeDo = subContent;
        } else if (subHeader.includes('why it matters')) {
          sections.whyItMatters = subContent;
        } else if (subHeader.includes('constraint')) {
          sections.constraint = subContent;
        } else if (subHeader.includes('opportunity')) {
          sections.opportunity = subContent;
        }
      }
    } else if (header.includes('why acquirers')) {
      // Parse Core Value Drivers and Market Context
      const subParts = content.split(/^### /gm);
      for (const subPart of subParts) {
        if (!subPart.trim()) continue;
        const subLines = subPart.split('\n');
        const subHeader = subLines[0].trim().toLowerCase();
        const subContent = subLines.slice(1).join('\n').trim();

        if (subHeader.includes('core value')) {
          sections.coreValueDrivers = subContent;
        } else if (subHeader.includes('market context')) {
          sections.marketContext = subContent;
        }
      }
      // If no subsections found, use the whole content
      if (!sections.coreValueDrivers && !sections.marketContext) {
        sections.coreValueDrivers = content;
      }
    } else if (header.includes('buyer universe')) {
      sections.buyerAnalysis = content;
    } else if (header.includes('bottom line')) {
      sections.bottomLine = content;
    } else if (header.includes('process consideration')) {
      // Legacy format - map to bottom line if no bottom line exists
      if (!sections.bottomLine) {
        sections.bottomLine = content;
      }
    }

    // Debug: log unmatched headers in development
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      const knownHeaders = ['executive summary', 'acquisition thesis', 'why acquirers', 'buyer universe', 'bottom line', 'process consideration'];
      const isKnown = knownHeaders.some(h => header.includes(h));
      if (!isKnown && content) {
        console.log('[Memo Parser] Unmatched header:', header);
      }
    }
  }

  // Parse whyItMatters into array of highlights, stripping markdown
  const highlights: string[] = [];
  if (sections.whyItMatters) {
    const lines = sections.whyItMatters.split('\n');
    for (const line of lines) {
      // Remove list markers and markdown bold/italic
      const cleaned = line
        .replace(/^[-*]\s*/, '')  // Remove list markers
        .replace(/\*\*/g, '')     // Remove bold markers
        .replace(/\*/g, '')       // Remove italic markers
        .replace(/`/g, '')        // Remove code markers
        .trim();
      if (cleaned) highlights.push(cleaned);
    }
  }

  return {
    executiveSummary: sections.executiveSummary || '',
    whatWeDo: sections.whatWeDo || '',
    whyItMatters: highlights,
    constraint: sections.constraint || '',
    opportunity: sections.opportunity || '',
    coreValueDrivers: sections.coreValueDrivers || '',
    marketContext: sections.marketContext || '',
    buyerAnalysis: sections.buyerAnalysis || '',
    bottomLine: sections.bottomLine || '',
  };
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
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [memo, setMemo] = useState<MemoData | null>(null);

  useEffect(() => {
    fetchMemo();
  }, []);

  const fetchMemo = async () => {
    try {
      const response = await fetch("/api/memo");
      const data = await response.json();

      if (response.ok && data.memo) {
        setMemo(data.memo);
      } else if (response.status === 404 && data.needsGeneration) {
        await generateMemo();
      } else if (response.status === 404) {
        router.push("/universe");
      } else {
        setError(data.error || "Failed to load memo");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const generateMemo = async () => {
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch("/api/memo/generate", {
        method: "POST",
      });

      const data = await response.json();

      if (response.ok && data.memo) {
        setMemo(data.memo);
      } else {
        setError(data.error || "Failed to generate memo");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    setIsLoading(true);
    await generateMemo();
    setIsLoading(false);
  };

  const handleDownloadPDF = async () => {
    const html2pdfLib = (await import('html2pdf.js')).default;

    const pages = document.querySelectorAll('.pdf-page');
    if (pages.length === 0) return;

    // Apply export styles
    pages.forEach(page => page.classList.add('pdf-export-page'));
    await new Promise(resolve => setTimeout(resolve, 50));

    // Get jsPDF instance from html2pdf
    const opt = {
      margin: 0,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' as const }
    };

    // Create PDF by rendering each page
    let pdfInstance: any = null;

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i] as HTMLElement;

      if (i === 0) {
        // First page - create the PDF
        pdfInstance = await html2pdfLib()
          .set(opt)
          .from(page)
          .toPdf()
          .get('pdf');
      } else {
        // Subsequent pages - add page and render
        pdfInstance.addPage();
        const canvas = await html2pdfLib()
          .set(opt)
          .from(page)
          .toCanvas()
          .get('canvas') as HTMLCanvasElement;

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdfInstance.addImage(imgData, 'JPEG', 0, 0, 8.5, 11);
      }
    }

    // Save
    pdfInstance.save(`${memo?.companyName || 'ExitClarity'}_MA_Memo.pdf`);

    // Cleanup
    pages.forEach(page => page.classList.remove('pdf-export-page'));
  };

  if (isLoading || isGenerating) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">
            {isGenerating ? "Generating your M&A narrative memo..." : "Loading memo..."}
          </p>
        </div>
      </div>
    );
  }

  const sections = memo?.narrativeText ? parseNarrativeIntoSections(memo.narrativeText) : null;
  const generatedDate = memo?.generatedAt ? new Date(memo.generatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }) : "";

  return (
    <div className="min-h-screen bg-background">
      {/* Web-only header */}
      <div className="no-print">
        <AppHeader stepLabel="Step 4 of 4: Your M&A Memo" />
      </div>

      {/* Action bar - web only */}
      <div className="no-print border-b bg-muted/30">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-4 w-4" />
              <span>M&A Narrative Memo</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="default" className="flex-1 sm:flex-none sm:h-9" onClick={handleRegenerate}>
                Regenerate
              </Button>
              <Button size="default" className="flex-1 sm:flex-none sm:h-9" onClick={handleDownloadPDF}>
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
            <div className="pdf-brand">Exit<span className="font-normal">Clarity</span></div>
          </div>
          <div className="pdf-cover-content">
            <h1 className="pdf-cover-title">
              M&A Strategic<br />Narrative
            </h1>
            <div className="pdf-cover-company">
              {memo?.companyName}
            </div>
          </div>
          <div className="pdf-cover-summary-section">
            <div className="pdf-cover-section-label">SUMMARY</div>
            <p className="pdf-cover-summary">
              {sections?.executiveSummary || "This document outlines the strategic acquisition narrative, buyer universe analysis, and positioning guidance for M&A conversations."}
            </p>
          </div>
          <div className="pdf-page-footer pdf-cover-page-footer">
            <span className="pdf-brand-small">Exit<span className="font-normal">Clarity</span></span>
            <span>M&A Narrative Memo</span>
            <span>Page 1</span>
          </div>
        </div>

        {/* PAGE 2: Acquisition Thesis */}
        <div className="pdf-page pdf-page-break">
          <div className="pdf-page-header">
            <h2>The Acquisition Thesis</h2>
            <p className="pdf-subtitle">Why {memo?.companyName} is positioned for strategic acquisition</p>
          </div>

          <div className="pdf-content">
            {/* What We Do */}
            {sections?.whatWeDo && (
              <div className="pdf-section">
                <div className="pdf-section-header">
                  <Lightbulb className="pdf-icon" />
                  <h3>What We Do</h3>
                </div>
                <p className="pdf-text">{sections.whatWeDo}</p>
              </div>
            )}

            {/* Why It Matters */}
            {sections?.whyItMatters && sections.whyItMatters.length > 0 && (
              <div className="pdf-section">
                <div className="pdf-section-header">
                  <TrendingUp className="pdf-icon" />
                  <h3>Why It Matters</h3>
                </div>
                <ul className="pdf-list">
                  {sections.whyItMatters.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Constraint & Opportunity */}
            <div className="pdf-two-column">
              {sections?.constraint && (
                <div className="pdf-column pdf-column-amber">
                  <div className="pdf-column-header">
                    <AlertTriangle className="pdf-icon-small" />
                    <h4>The Constraint</h4>
                  </div>
                  <p className="pdf-text-small">{sections.constraint}</p>
                </div>
              )}
              {sections?.opportunity && (
                <div className="pdf-column pdf-column-green">
                  <div className="pdf-column-header">
                    <CheckCircle2 className="pdf-icon-small" />
                    <h4>The Opportunity</h4>
                  </div>
                  <p className="pdf-text-small">{sections.opportunity}</p>
                </div>
              )}
            </div>
          </div>

          <div className="pdf-page-footer">
            <span className="pdf-brand-small">Exit<span className="font-normal">Clarity</span></span>
            <span>M&A Narrative Memo</span>
            <span>Page 2</span>
          </div>
        </div>

        {/* PAGE 3: Value Drivers */}
        <div className="pdf-page pdf-page-break">
          <div className="pdf-page-header">
            <h2>Why Acquirers Would Pay a Premium</h2>
            <p className="pdf-subtitle">Core value drivers and market context</p>
          </div>

          <div className="pdf-content">
            {/* Core Value Drivers */}
            {sections?.coreValueDrivers && (
              <div className="pdf-section">
                <div className="pdf-section-header">
                  <Target className="pdf-icon" />
                  <h3>Core Value Drivers</h3>
                </div>
                <div className="pdf-prose">
                  {sections.coreValueDrivers.split('\n\n').map((para, i) => (
                    <p key={i} className="pdf-text">{para.replace(/\*\*/g, '')}</p>
                  ))}
                </div>
              </div>
            )}

            {/* Market Context */}
            {sections?.marketContext && (
              <div className="pdf-section">
                <div className="pdf-section-header">
                  <TrendingUp className="pdf-icon" />
                  <h3>Market Context</h3>
                </div>
                <div className="pdf-prose">
                  {sections.marketContext.split('\n\n').map((para, i) => (
                    <p key={i} className="pdf-text">{para.replace(/\*\*/g, '')}</p>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pdf-page-footer">
            <span className="pdf-brand-small">Exit<span className="font-normal">Clarity</span></span>
            <span>M&A Narrative Memo</span>
            <span>Page 3</span>
          </div>
        </div>

        {/* PAGE 4: Buyer Universe */}
        <div className="pdf-page pdf-page-break">
          <div className="pdf-page-header">
            <h2>Buyer Universe Analysis</h2>
            <p className="pdf-subtitle">{memo?.buyerSummary?.length || 0} potential buyer categories identified</p>
          </div>

          <div className="pdf-content">
            <div className="pdf-buyer-grid">
              {memo?.buyerSummary?.map((category, i) => (
                <div key={i} className="pdf-buyer-card">
                  <div className="pdf-buyer-header">
                    <div className="pdf-buyer-name">{category.name}</div>
                    <div className={`pdf-fit-badge ${getFitScoreColor(category.fitScore)}`}>
                      <span className="pdf-fit-score">{category.fitScore}</span>
                      <span className="pdf-fit-label">{getFitScoreLabel(category.fitScore)}</span>
                    </div>
                  </div>
                  <div className="pdf-buyer-strengths">
                    <div className="pdf-strengths-label">Key Alignment Points</div>
                    <ul className="pdf-strengths-list">
                      {category.keyStrengths?.map((strength, j) => (
                        <li key={j}>
                          <ArrowRight className="pdf-bullet-icon" />
                          <span>{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pdf-page-footer">
            <span className="pdf-brand-small">Exit<span className="font-normal">Clarity</span></span>
            <span>M&A Narrative Memo</span>
            <span>Page 4</span>
          </div>
        </div>

        {/* PAGE 5: The Bottom Line */}
        <div className="pdf-page pdf-page-break">
          <div className="pdf-page-header">
            <h2>The Bottom Line</h2>
            <p className="pdf-subtitle">Key insights and recommended next steps</p>
          </div>

          <div className="pdf-content">
            {/* Bottom Line Content */}
            {sections?.bottomLine && (
              <div className="pdf-bottom-line">
                {sections.bottomLine.split('\n\n')
                  .filter(para => !para.toLowerCase().includes('this memo should inform'))
                  .map((para, i) => {
                  // Handle bold headers like **Highest-probability path:**
                  const boldMatch = para.match(/^\*\*([^*]+)\*\*\s*([\s\S]*)/);
                  if (boldMatch) {
                    return (
                      <div key={i} className="pdf-insight-card">
                        <div className="pdf-insight-header">{boldMatch[1]}</div>
                        <p className="pdf-insight-text">{boldMatch[2].replace(/\*\*/g, '')}</p>
                      </div>
                    );
                  }
                  return <p key={i} className="pdf-text">{para.replace(/\*\*/g, '')}</p>;
                })}
              </div>
            )}

            {/* Conclusion Callout */}
            <div className="pdf-conclusion-callout">
              <div className="pdf-conclusion-icon">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p>This memo should inform—not replace—conversations with advisors who know your specific situation.</p>
            </div>
          </div>

          <div className="pdf-page-footer">
            <span className="pdf-brand-small">Exit<span className="font-normal">Clarity</span></span>
            <span>M&A Narrative Memo</span>
            <span>Page 5</span>
          </div>
        </div>
      </div>

      {/* Web-only footer CTA */}
      <div className="no-print container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="border-2 rounded-lg p-6 bg-muted/30">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="h-6 w-6 text-primary mt-0.5" />
              <div className="flex-1">
                <h3 className="font-semibold">Your M&A narrative is ready</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Review it with advisors before engaging buyers. Download the PDF for easy sharing.
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")}>
                  Dashboard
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

      {/* PDF Styles */}
      <style jsx global>{`
        /* ============================================ */
        /* PDF DOCUMENT STYLES */
        /* ============================================ */

        .pdf-document {
          max-width: 816px; /* 8.5" at 96dpi */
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

        /* PDF export mode - applied to individual pages during canvas render */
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

        .pdf-list {
          list-style: none;
          padding: 0;
          margin: 0;
        }

        .pdf-list li {
          position: relative;
          padding-left: 1.5rem;
          margin-bottom: 0.75rem;
          font-size: 0.9375rem;
          line-height: 1.6;
          color: #374151;
        }

        .pdf-list li::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0.6em;
          width: 0.5rem;
          height: 0.5rem;
          background: #1e293b;
          border-radius: 50%;
        }

        .pdf-prose {
          space-y: 1rem;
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
          gap: 1.25rem;
        }

        .pdf-buyer-card {
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 1.25rem;
          background: #fafafa;
        }

        .pdf-buyer-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1rem;
        }

        .pdf-buyer-name {
          font-size: 1.0625rem;
          font-weight: 600;
          color: #1e293b;
        }

        .pdf-fit-badge {
          display: flex;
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

        .pdf-strengths-label {
          font-size: 0.75rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 0.5rem;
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

        /* Bottom Line Section */
        .pdf-bottom-line {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .pdf-insight-card {
          padding: 1.25rem;
          background: #f8fafc;
          border-left: 4px solid #1e293b;
          border-radius: 0 8px 8px 0;
        }

        .pdf-insight-header {
          font-size: 0.875rem;
          font-weight: 700;
          color: #1e293b;
          text-transform: uppercase;
          letter-spacing: 0.02em;
          margin-bottom: 0.5rem;
        }

        .pdf-insight-text {
          font-size: 0.9375rem;
          line-height: 1.6;
          color: #374151;
        }

        /* Conclusion Callout */
        .pdf-conclusion-callout {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          padding: 1.25rem 1.5rem;
          background: #f1f5f9;
          border-radius: 8px;
          margin-top: 2rem;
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
          .pdf-insight-card {
            page-break-inside: avoid;
          }

          @page {
            margin: 0.5in;
            size: letter;
          }
        }

        /* ============================================ */
        /* RESPONSIVE - Web view adjustments */
        /* ============================================ */

        @media (max-width: 768px) {
          .pdf-page {
            padding: 1.5rem;
            min-height: auto;
          }

          .pdf-cover-title {
            font-size: 2.5rem;
          }

          .pdf-cover-footer {
            margin: 0 -1.5rem -1.5rem -1.5rem;
            padding: 1.5rem;
          }

          .pdf-two-column {
            grid-template-columns: 1fr;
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
