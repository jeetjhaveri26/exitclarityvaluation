"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Braces,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertTriangle,
  Code,
  BookOpen,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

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

interface SchemaData {
  name: string;
  description: string;
  stage: string;
  sourceFile: string;
  content: string; // JSON stringified
  fieldCount: number;
}

// =============================================================================
// Prompt Management Page
// =============================================================================

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<PromptData[]>([]);
  const [schemas, setSchemas] = useState<SchemaData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedPrompt, setExpandedPrompt] = useState<string | null>(null);
  const [expandedSchema, setExpandedSchema] = useState<string | null>(null);
  const [rawMode, setRawMode] = useState<Record<string, boolean>>({});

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
      setSchemas(data.schemas || []);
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
            · {schemas.length} output schemas
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchPrompts}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* ── Prompt Cards ── */}
      {prompts.map((prompt) => {
        const isExpanded = expandedPrompt === prompt.stage;
        return (
          <Card key={prompt.stage}>
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <FileText className="h-4 w-4 text-purple-500 flex-shrink-0" />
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
                <div className="mt-4">
                  <div className="flex items-center justify-end mb-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1.5"
                      onClick={() =>
                        setRawMode((prev) => ({
                          ...prev,
                          [prompt.stage]: !prev[prompt.stage],
                        }))
                      }
                    >
                      {rawMode[prompt.stage] ? (
                        <>
                          <BookOpen className="h-3 w-3" /> Markdown
                        </>
                      ) : (
                        <>
                          <Code className="h-3 w-3" /> Raw
                        </>
                      )}
                    </Button>
                  </div>
                  {rawMode[prompt.stage] ? (
                    <pre className="bg-muted p-4 rounded text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[600px] border">
                      {prompt.content}
                    </pre>
                  ) : (
                    <div className="bg-muted/50 p-5 rounded border overflow-auto max-h-[600px] prose prose-sm prose-neutral dark:prose-invert max-w-none prose-headings:mt-4 prose-headings:mb-2 prose-p:my-1.5 prose-li:my-0.5 prose-hr:my-3 prose-table:text-xs prose-pre:bg-neutral-100 prose-pre:dark:bg-neutral-900">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {prompt.content}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* ── Output Schemas Section ── */}
      {schemas.length > 0 && (
        <>
          <div className="pt-4">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Braces className="h-6 w-6 text-amber-500" />
              Output Schemas
            </h2>
            <p className="text-muted-foreground text-sm mt-1">
              {schemas.length} schemas — defines the expected JSON shape for each stage&apos;s AI response
            </p>
          </div>

          {schemas.map((schema) => {
            const isExpanded = expandedSchema === schema.stage;
            return (
              <Card key={`schema-${schema.stage}`} className="border-amber-200/60">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Braces className="h-4 w-4 text-amber-500 flex-shrink-0" />
                        <h3 className="font-semibold font-mono text-sm">
                          {schema.name}
                        </h3>
                        <Badge variant="secondary">{schema.stage}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {schema.description}
                      </p>
                      <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                        <span>{schema.fieldCount} top-level fields</span>
                        <span className="font-mono">{schema.sourceFile}</span>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setExpandedSchema(isExpanded ? null : schema.stage)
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
                    <pre className="mt-4 bg-amber-50 dark:bg-amber-950/20 p-4 rounded text-xs font-mono whitespace-pre-wrap overflow-auto max-h-[600px] border border-amber-200/40">
                      {schema.content}
                    </pre>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </>
      )}

      {/* Footer note */}
      <p className="text-xs text-muted-foreground text-center py-4">
        Prompts are in{" "}
        <code className="bg-muted px-1 py-0.5 rounded">lib/prompts/index.ts</code>
        {" · "}
        Schemas are in{" "}
        <code className="bg-muted px-1 py-0.5 rounded">lib/schemas/</code>
      </p>
    </div>
  );
}
