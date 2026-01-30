"use client";

import React from "react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

// Parse inline markdown (bold, italic) within a text string
function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Check for bold (**text**) - match greedily but allow trailing punctuation inside
    // This handles cases like "**mga business:**" where the colon is inside the bold
    const boldMatch = remaining.match(/\*\*([^*]+)\*\*/);
    if (boldMatch && boldMatch.index !== undefined) {
      // Add text before the match
      if (boldMatch.index > 0) {
        parts.push(remaining.slice(0, boldMatch.index));
      }
      // Add the bold text (including any trailing punctuation like colons)
      parts.push(
        <strong key={key++} className="font-semibold">
          {boldMatch[1]}
        </strong>
      );
      remaining = remaining.slice(boldMatch.index + boldMatch[0].length);
      continue;
    }

    // Check for italic (*text* or _text_)
    const italicMatch = remaining.match(/(?<!\*)\*([^*]+)\*(?!\*)|_([^_]+)_/);
    if (italicMatch && italicMatch.index !== undefined) {
      if (italicMatch.index > 0) {
        parts.push(remaining.slice(0, italicMatch.index));
      }
      parts.push(
        <em key={key++}>{italicMatch[1] || italicMatch[2]}</em>
      );
      remaining = remaining.slice(italicMatch.index + italicMatch[0].length);
      continue;
    }

    // No more matches, add remaining text
    parts.push(remaining);
    break;
  }

  return parts;
}

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  if (!content) return null;

  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let inList = false;

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`list-${elements.length}`} className="list-disc list-inside space-y-1 my-2">
          {listItems}
        </ul>
      );
      listItems = [];
      inList = false;
    }
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    // Empty line
    if (!trimmed) {
      flushList();
      return;
    }

    // Heading ##
    if (trimmed.startsWith("## ")) {
      flushList();
      elements.push(
        <h3 key={index} className="text-lg font-semibold mt-6 mb-2 first:mt-0">
          {parseInlineMarkdown(trimmed.slice(3))}
        </h3>
      );
      return;
    }

    // Heading ###
    if (trimmed.startsWith("### ")) {
      flushList();
      elements.push(
        <h4 key={index} className="text-base font-semibold mt-4 mb-2">
          {parseInlineMarkdown(trimmed.slice(4))}
        </h4>
      );
      return;
    }

    // Bold-only line (like a subheading)
    if (trimmed.startsWith("**") && trimmed.endsWith("**") && !trimmed.slice(2, -2).includes("**")) {
      flushList();
      elements.push(
        <h4 key={index} className="font-semibold mt-4 mb-2">
          {trimmed.slice(2, -2)}
        </h4>
      );
      return;
    }

    // Bullet list item (- or *)
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      inList = true;
      listItems.push(
        <li key={index} className="text-sm">
          {parseInlineMarkdown(trimmed.slice(2))}
        </li>
      );
      return;
    }

    // Numbered list item
    const numberedMatch = trimmed.match(/^(\d+)\.\s+(.+)/);
    if (numberedMatch) {
      inList = true;
      listItems.push(
        <li key={index} className="text-sm">
          {parseInlineMarkdown(numberedMatch[2])}
        </li>
      );
      return;
    }

    // Regular paragraph
    flushList();
    elements.push(
      <p key={index} className="text-sm leading-relaxed my-2">
        {parseInlineMarkdown(trimmed)}
      </p>
    );
  });

  // Flush any remaining list items
  flushList();

  return (
    <div className={`prose prose-sm dark:prose-invert max-w-none ${className}`}>
      {elements}
    </div>
  );
}
