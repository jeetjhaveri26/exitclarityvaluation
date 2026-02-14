# Code Patterns

> Recurring implementation patterns used throughout the codebase.

---

## API Route Pattern

All API routes follow a consistent structure:

```typescript
// app/api/[resource]/route.ts
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    // 1. Authenticate
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Fetch user and related data
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { company: true },
    });

    if (!user?.company) {
      return Response.json({ error: "No company found" }, { status: 404 });
    }

    // 3. Business logic
    const result = await prisma.someModel.findMany({
      where: { companyId: user.company.id },
    });

    // 4. Return JSON
    return Response.json(result);
  } catch (error) {
    console.error("[API_NAME] Error:", error);
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}
```

---

## Auto-Save Pattern (Intake)

Debounced saves on input blur with optimistic UI:

```typescript
// Client component
const [isSaving, setIsSaving] = useState(false);
const saveTimeoutRef = useRef<NodeJS.Timeout>();

const handleSave = async (questionId: string, value: string) => {
  // Clear pending timeout
  if (saveTimeoutRef.current) {
    clearTimeout(saveTimeoutRef.current);
  }

  // Debounce 1 second
  saveTimeoutRef.current = setTimeout(async () => {
    setIsSaving(true);
    try {
      await fetch("/api/intake/response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, response: value }),
      });
    } catch (error) {
      console.error("Save failed:", error);
    } finally {
      setIsSaving(false);
    }
  }, 1000);
};
```

---

## Prisma Upsert Pattern

For records that should be created or updated:

```typescript
await prisma.intakeResponse.upsert({
  where: {
    companyId_questionId: {
      companyId: company.id,
      questionId: questionId,
    },
  },
  create: {
    companyId: company.id,
    questionId,
    questionText: question.text,
    responseText: response,
  },
  update: {
    responseText: response,
    updatedAt: new Date(),
  },
});
```

---

## AI Call Pattern (6-Prompt Architecture)

MASTER_PROMPT + Stage prompt → Claude → JSON parse → Database save:

```typescript
import { callAnthropicAPI, parseAIResponse, buildSystemPrompt } from "@/lib/ai-service";
import { STAGE_4A_VALUE_PROMPT } from "@/lib/prompts";

async function generateDeepDive(companyName: string, category: BuyerCategory) {
  const userPrompt = buildDeepDivePrompt(companyName, category);
  const systemPrompt = buildSystemPrompt(STAGE_4A_VALUE_PROMPT);

  // callAnthropicAPI uses claude-opus-4-20250514, 55s timeout
  const response = await callAnthropicAPI(systemPrompt, userPrompt, 4000);
  if (!response) return null;

  return parseAIResponse<DeepDiveResponseAI>(response);
}
```

### Stage Prompt Composition
```
buildSystemPrompt(stagePrompt) = MASTER_PROMPT + "\n\n" + stagePrompt
```

Stages: 2 (Buyers), 3A (Prep), 3B (Deal), 4A (Deep Dive), 4B (Decision Memo)

---

## Context Building Pattern

Build context object from intake responses for prompts:

```typescript
// Fetch all intake responses
const responses = await prisma.intakeResponse.findMany({
  where: { companyId: company.id },
});

// Build context map (questionId → responseText)
const ctx: Record<string, string> = {};
for (const r of responses) {
  ctx[r.questionId] = r.responseText;
}

// Use in prompt
const prompt = buildBuyerCategoriesPrompt(company.name, ctx);
```

---

## Session Check Pattern

Consistent session validation across pages:

```typescript
// Server component
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function ProtectedPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/auth/signin");
  }

  // Fetch user data
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { company: true },
  });

  if (!user?.company) {
    redirect("/onboarding");
  }

  return <PageContent company={user.company} />;
}
```

---

## Graceful AI Fallback Pattern

Return mock data when AI is unavailable:

```typescript
// lib/ai-service.ts
export async function generateBuyerCategories(ctx: Record<string, string>) {
  // Check for mock mode
  if (process.env.USE_MOCK_AI === "true" || !process.env.ANTHROPIC_API_KEY) {
    return getMockBuyerCategories();
  }

  try {
    // Real AI call
    const response = await anthropic.messages.create({ ... });
    return parseResponse(response);
  } catch (error) {
    console.error("AI call failed, using fallback:", error);
    return getMockBuyerCategories();
  }
}

function getMockBuyerCategories() {
  return {
    categories: [
      {
        name: "Strategic Acquirers",
        strategicLogic: "Mock strategic logic...",
        fitScore: 75,
        // ... rest of mock data
      },
    ],
  };
}
```

---

## Component Pattern (shadcn/ui style)

Composable components with variants:

```typescript
// components/ui/button.tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border border-input bg-background hover:bg-accent",
        ghost: "hover:bg-accent hover:text-accent-foreground",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
```

---

## JSON Field Pattern

Store flexible structures in Prisma JSON fields:

```typescript
// Schema
model BuyerCategory {
  exampleBuyers Json? // Array of { name, rationale, maActivity }
  strengths     Json? // Array of strings
}

// Writing
await prisma.buyerCategory.create({
  data: {
    exampleBuyers: [
      { name: "Company A", rationale: "...", maActivity: "..." },
    ],
    strengths: ["Strength 1", "Strength 2"],
  },
});

// Reading (type assertion)
const category = await prisma.buyerCategory.findFirst();
const buyers = category.exampleBuyers as Array<{
  name: string;
  rationale: string;
  maActivity: string;
}>;
```

---

## Error Boundary Pattern

Wrap client components with error handling:

```typescript
"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h2 className="text-xl font-semibold">Something went wrong</h2>
      <button onClick={() => reset()} className="mt-4 btn">
        Try again
      </button>
    </div>
  );
}
```

---

## Punchy Content Fallback Pattern

Build user-facing content from intake data when AI fails, never exposing internal errors:

```typescript
function buildContentFromIntake(
  aiContent: string | null,
  ctx: Record<string, string>,
  companyName: string
): string {
  // AI content available - use it
  if (aiContent) return aiContent;

  // Build from intake data - always produce useful content
  const parts: string[] = [];

  if (ctx["unique-assets"]) {
    parts.push(`**Technology:** ${extractFirstPoint(ctx["unique-assets"])}`);
  }
  if (ctx["traction-metrics"]) {
    parts.push(`**Traction:** ${extractFirstPoint(ctx["traction-metrics"])}`);
  }

  if (parts.length > 0) return parts.join('\n\n');

  // Minimal fallback - never mentions AI
  return `${companyName}'s value drivers include technology and customer relationships.`;
}
```

---

## 401 Redirect Pattern

Handle expired sessions gracefully in client components:

```typescript
const fetchData = async () => {
  const response = await fetch("/api/resource");
  const data = await response.json();

  if (response.status === 401) {
    router.push("/auth/signin");
    return;
  }
  // ... handle other cases
};
```

---

## PDF Document Pattern

All deliverable screens (Prep, Deal Structure, Deep Dive, Memo) use a consistent PDF document structure:

```tsx
// Container
<div className="pdf-document">
  {/* Dark cover page */}
  <div className="pdf-page pdf-cover-page">
    <div className="pdf-cover-content">
      <h1>Document Title</h1>
      <p>Company Name</p>
    </div>
    <div className="pdf-page-footer">ExitClarity · Confidential</div>
  </div>

  {/* Content pages */}
  <div className="pdf-page">
    <div className="pdf-page-break">
      {/* Page content */}
    </div>
    <div className="pdf-page-footer">Page 2</div>
  </div>
</div>
```

### PDF Export (html2pdf.js)
```typescript
const pages = documentRef.current.querySelectorAll('.pdf-page');
pages.forEach(page => page.classList.add('pdf-export-page')); // 8.5x11 sizing

const pdf = new jsPDF('p', 'mm', 'letter');
for (let i = 0; i < pages.length; i++) {
  const canvas = await html2canvas(pages[i], { scale: 2 });
  const imgData = canvas.toDataURL('image/png');
  if (i > 0) pdf.addPage();
  pdf.addImage(imgData, 'PNG', 0, 0, 215.9, 279.4);
}
pdf.save('document.pdf');
```

### CSS Classes
- `.pdf-document` — Container with max-width, centered
- `.pdf-page` — Single page with min-height for screen, exact height for export
- `.pdf-cover-page` — Dark background (#1a1a2e), white text
- `.pdf-page-break` — Content wrapper within page
- `.pdf-export-page` — Added during export for exact 8.5x11 dimensions
- `.pdf-page-footer` — Bottom-aligned footer per page
- Screen-specific prefixes: `dd-` (deep dive), `dm-` (decision memo), `pr-` (prep), `ds-` (deal structure)

---

*Last updated: 2026-02-11*
