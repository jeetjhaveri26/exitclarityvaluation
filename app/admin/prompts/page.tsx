"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

// =============================================================================
// Types
// =============================================================================

interface PromptData {
  name: string;
  description: string;
  stage: string;
  content: string;
  wordCount: number;
  charCount: number;
  estimatedTokens: number;
}

// =============================================================================
// Prompt Management Page
// =============================================================================

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<PromptData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedPrompt, setExpandedPrompt] = useState<string | null>(null);

  const fetchPrompts = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/prompts");
      if (!response.ok) {
        setError("Failed to fetch prompts");
        return;
      }
      const data = await response.json();
      setPrompts(data.prompts);
    } catch {
      setError("Network error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPrompts();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Loading prompts...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto text-center space-y-4 py-16">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto" />
        <p className="text-red-500">{error}</p>
        <Button onClick={fetchPrompts}>Retry</Button>
      </div>
    );
  }

  const totalTokens = prompts.reduce((sum, p) => sum + p.estimatedTokens, 0);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6" />
            Prompt Management
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            {prompts.length} prompts · ~{totalTokens.toLocaleString()} total tokens
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchPrompts}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Prompt Cards */}
      {prompts.map((prompt) => {
        const isExpanded = expandedPrompt === prompt.stage;
        return (
          <Card key={prompt.stage}>
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-lg">{prompt.name}</h3>
                    <Badge variant="secondary">{prompt.stage}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {prompt.description}
                  </p>
                  <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                    <span>{prompt.wordCount.toLocaleString()} words</span>
                    <span>{prompt.charCount.toLocaleString()} chars</span>
                    <span>~{prompt.estimatedTokens.toLocaleString()} tokens</span>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setExpandedPrompt(isExpanded ? null : prompt.stage)
                  }
                >
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 mr-1" />
                  ) : (
                    <ChevronDown className="h-4 w-4 mr-1" />
                  )}
                  {isExpanded ? "Collapse" : "View"}
                </Button>
              </div>

              {isExpanded && (
                <pre className="mt-4 bg-muted p-4 rounded text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[600px] border">
                  {prompt.content}
                </pre>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* Footer note */}
      <p className="text-xs text-muted-foreground text-center py-4">
        Prompts are stored in code. To edit, modify{" "}
        <code className="bg-muted px-1 py-0.5 rounded">lib/prompts/index.ts</code>
      </p>
    </div>
  );
}
