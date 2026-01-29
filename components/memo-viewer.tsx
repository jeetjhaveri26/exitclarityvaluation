"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Copy } from "lucide-react";

interface Company {
  name: string;
  sector: string | null;
  stage: string | null;
  exitHorizon: string | null;
}

interface Memo {
  narrativeText: string;
  guidanceText: string | null;
  buyerMapData: any;
  generatedAt: Date;
}

interface Thesis {
  archetypeSelection: { archetypeId: string; role: string };
  thesisText: string;
}

interface Indicator {
  name: string;
  category: string | null;
  milestones: Array<{
    title: string;
    description: string;
  }>;
}

interface MemoViewerProps {
  sessionId: string;
  company: Company;
  memo: Memo;
  theses: Thesis[];
  indicators: Indicator[];
}

export function MemoViewer({ sessionId, company, memo, theses, indicators }: MemoViewerProps) {
  const handleCopyToClipboard = () => {
    const text = generateMemoText();
    navigator.clipboard.writeText(text);
    alert("Memo copied to clipboard!");
  };

  const handleDownloadPDF = async () => {
    try {
      const response = await fetch(`/api/memo/${sessionId}/pdf`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${company.name.replace(/\s+/g, "-")}-exitclarity-memo.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading PDF:", error);
      alert("Failed to download PDF. You can copy the text instead.");
    }
  };

  const generateMemoText = () => {
    let text = `${company.name} - M&A Narrative Memo\n`;
    text += `Generated: ${new Date(memo.generatedAt).toLocaleDateString()}\n\n`;
    
    if (company.sector || company.stage || company.exitHorizon) {
      text += "Company Profile:\n";
      if (company.sector) text += `Sector: ${company.sector}\n`;
      if (company.stage) text += `Stage: ${company.stage}\n`;
      if (company.exitHorizon) text += `Exit Horizon: ${company.exitHorizon}\n`;
      text += "\n";
    }
    
    text += "=".repeat(60) + "\n\n";
    text += "ACQUISITION NARRATIVE\n\n";
    text += memo.narrativeText;
    text += "\n\n" + "=".repeat(60) + "\n\n";
    
    text += "BUYER MAP\n\n";
    theses.forEach((thesis, i) => {
      text += `${i + 1}. ${thesis.archetypeSelection.archetypeId} (${thesis.archetypeSelection.role})\n`;
      text += `   ${thesis.thesisText}\n\n`;
    });
    
    text += "=".repeat(60) + "\n\n";
    text += "6-MONTH OPTIMIZATION GUIDANCE\n\n";
    text += memo.guidanceText || "";
    text += "\n\n" + "=".repeat(60) + "\n\n";
    
    text += "SELECTED INDICATORS & MILESTONES\n\n";
    indicators.forEach((indicator) => {
      text += `${indicator.name}`;
      if (indicator.category) text += ` (${indicator.category})`;
      text += "\n";
      indicator.milestones.forEach((milestone) => {
        text += `  • ${milestone.title}\n`;
      });
      text += "\n";
    });
    
    return text;
  };

  return (
    <main className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">{company.name}</h1>
            <p className="text-muted-foreground">
              M&A Narrative Memo • Generated {new Date(memo.generatedAt).toLocaleDateString()}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCopyToClipboard}>
              <Copy className="w-4 h-4 mr-2" />
              Copy
            </Button>
            <Button onClick={handleDownloadPDF}>
              <Download className="w-4 h-4 mr-2" />
              Download PDF
            </Button>
          </div>
        </div>

        <div className="space-y-8">
          {/* Company Info */}
          {(company.sector || company.stage || company.exitHorizon) && (
            <Card>
              <CardHeader>
                <CardTitle>Company Profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {company.sector && (
                  <p>
                    <span className="font-medium">Sector:</span> {company.sector}
                  </p>
                )}
                {company.stage && (
                  <p>
                    <span className="font-medium">Stage:</span> {company.stage}
                  </p>
                )}
                {company.exitHorizon && (
                  <p>
                    <span className="font-medium">Exit Horizon:</span> {company.exitHorizon}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Narrative */}
          <Card>
            <CardHeader>
              <CardTitle>Acquisition Narrative</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none">
                {memo.narrativeText.split("\n\n").map((paragraph, i) => (
                  <p key={i} className="mb-4">
                    {paragraph}
                  </p>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Buyer Map */}
          <Card>
            <CardHeader>
              <CardTitle>Buyer Map</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {theses.map((thesis, i) => (
                <div key={i} className="border-l-4 border-primary pl-4">
                  <h4 className="font-semibold mb-1">{thesis.archetypeSelection.archetypeId} ({thesis.archetypeSelection.role})</h4>
                  <p className="text-sm text-muted-foreground">{thesis.thesisText}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Guidance */}
          {memo.guidanceText && (
            <Card>
              <CardHeader>
                <CardTitle>6-Month Optimization Guidance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  {memo.guidanceText.split("\n\n").map((paragraph, i) => (
                    <p key={i} className="mb-4">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Indicators & Milestones */}
          <Card>
            <CardHeader>
              <CardTitle>Selected Indicators & Milestones</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {indicators.map((indicator, i) => (
                <div key={i}>
                  <h4 className="font-semibold mb-2">
                    {indicator.name}
                    {indicator.category && (
                      <span className="text-sm text-muted-foreground ml-2">
                        ({indicator.category})
                      </span>
                    )}
                  </h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                    {indicator.milestones.map((milestone, j) => (
                      <li key={j}>{milestone.title}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
