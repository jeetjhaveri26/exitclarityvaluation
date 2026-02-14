# Style Guide

> Code conventions, naming patterns, and writing standards.

---

## TypeScript Conventions

### File Naming
- **Components**: PascalCase (`AppHeader.tsx`, `BuyerCard.tsx`)
- **Utilities**: camelCase (`ai-service.ts`, `intake-questions.ts`)
- **API Routes**: kebab-case directories (`/api/intake/response/route.ts`)
- **Pages**: `page.tsx` inside route directories

### Component Structure
```typescript
"use client"; // Only if needed

import { type } from "module"; // Types first
import { Component } from "react"; // React imports
import { util } from "@/lib/utils"; // Internal imports
import { Button } from "@/components/ui/button"; // UI components

interface Props {
  // Props interface
}

export function ComponentName({ prop }: Props) {
  // Hooks
  // State
  // Effects
  // Handlers
  // Return JSX
}
```

### Type Definitions
- Prefer `interface` for object shapes
- Use `type` for unions, primitives, and mapped types
- Export types when used across files
- Colocate types with their components when possible

### Naming Conventions
- **Functions**: camelCase, verb-first (`handleSubmit`, `fetchData`, `buildPrompt`)
- **Constants**: SCREAMING_SNAKE_CASE for true constants
- **Booleans**: `is`, `has`, `should` prefixes (`isLoading`, `hasError`)
- **Event handlers**: `handle` prefix (`handleClick`, `handleSave`)

---

## API Route Conventions

### Response Format
Always return JSON with consistent shape:
```typescript
// Success
return Response.json({ data: result });
return Response.json(result); // Direct data for simple responses

// Error
return Response.json({ error: "Message" }, { status: 4xx/5xx });
```

### Error Handling
```typescript
try {
  // Operation
} catch (error) {
  console.error("[ROUTE_NAME] Error:", error);
  return Response.json({ error: "User-friendly message" }, { status: 500 });
}
```

### Authentication Check
Always first in protected routes:
```typescript
const session = await getServerSession(authOptions);
if (!session?.user?.email) {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
```

---

## Database Conventions

### Prisma Queries
- Use `findUnique` for single records by unique field
- Use `findFirst` when only needing one result
- Include related data with `include` when needed upfront
- Use `select` to limit fields when performance matters

### Model Naming
- Models: PascalCase singular (`Company`, `BuyerCategory`)
- Fields: camelCase (`createdAt`, `fitScore`)
- JSON fields: Store arrays or objects, never primitives

### Upsert Pattern
For records that should create-or-update:
```typescript
await prisma.model.upsert({
  where: { uniqueField: value },
  create: { /* full record */ },
  update: { /* changed fields only */ },
});
```

---

## AI Prompt Conventions

### Prompt Structure
1. Context section with data
2. Clear instructions for AI
3. Examples of good/bad output
4. Explicit output format (JSON schema)

### Prompt Architecture
- Each prompt lives in its own file under `lib/prompts/` (e.g., `master.ts`, `buyer-categories.ts`)
- `lib/prompts/index.ts` is a barrel re-export file + `buildSystemPrompt()` helper
- Output schemas (plain JSON examples) live in `lib/schemas/`, one per stage
- `MASTER_PROMPT` is the primary constant name; `MA_SYSTEM_PROMPT` is a legacy alias
- `build[Thing]Prompt()` functions in `lib/ai-prompts.ts` inject company context into user messages

### Output Format
Always request JSON with explicit schema:
```typescript
=== OUTPUT FORMAT ===
Return valid JSON only, no markdown code blocks:
{
  "field": "type and description",
  "array": ["item format"]
}
```

---

## Component Conventions

### shadcn/ui Usage
- Import from `@/components/ui/[component]`
- Use `cn()` for conditional classes
- Prefer composition over customization

### Class Names
Use Tailwind with consistent ordering:
```
positioning → display → sizing → spacing → typography → colors → effects
```

Example:
```typescript
className="absolute flex h-10 w-full px-4 text-sm text-gray-700 bg-white shadow-md"
```

### Props Spreading
Spread at the end, allow className override:
```typescript
function Component({ className, ...props }: Props) {
  return <div className={cn("default-classes", className)} {...props} />;
}
```

---

## Writing Style (AI Outputs & UI)

### Tone
- **Direct**: No fluff, no corporate speak
- **Specific**: Use numbers, names, examples
- **Mentor-like**: Explain the "why", not just the "what"
- **Honest**: Surface tensions and trade-offs

### Good Examples
```
"Your MGA licenses in 42 states give you distribution that would take 18+ months to replicate."
```

### Bad Examples (Avoid)
```
"The company offers differentiated capabilities that create defensible value."
```

### Formatting in UI
- Use bold for emphasis sparingly
- Bullet points for lists of 3+ items
- Keep paragraphs short (2-3 sentences)
- Include metrics where relevant

---

## Git Conventions

### Commit Messages
Format: `<type>: <description>`

Types:
- `feat`: New feature
- `fix`: Bug fix
- `refactor`: Code restructuring
- `docs`: Documentation
- `style`: Formatting only
- `chore`: Build, config, dependencies

Examples:
```
feat: Add buyer category deep dive generation
fix: Handle AI timeout in rationale generation
refactor: Extract prompt templates to lib/ai-prompts
```

### Branch Naming
- `feature/description`
- `fix/description`
- `refactor/description`

---

## File Organization

### New Components
1. Check if existing component can be extended
2. Place in `components/` (or `components/ui/` for primitives)
3. Export from file directly (no index.ts barrels)

### New API Routes
1. Create directory under `app/api/`
2. Add `route.ts` with HTTP methods
3. Add to `vercel.json` if needs extended timeout

### New Utilities
1. Add to appropriate `lib/` file
2. Create new file if distinct concern
3. Export named (no default exports for utilities)

---

*Last updated: 2026-01-31*
