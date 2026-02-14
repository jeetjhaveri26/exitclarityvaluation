# ExitClarity — System Architecture

## Overview

ExitClarity is a founder-facing M&A narrative copilot that helps startups evaluate acquisition readiness and generate buyer-ready strategic documents. It transforms intake responses into a complete buyer universe analysis, deal structure coaching, preparation roadmap, and board-ready decision memo.

**Stack:** Next.js 16.1.4 (App Router) + TypeScript + Prisma ORM + PostgreSQL + NextAuth v4 + Anthropic Claude API

---

## Data Flow

```
INTAKE (9 fields: 4 quick-facts + 5 long-form)
  │
  ▼
STAGE 2: Buyer Universe Generation
  │  → 4-6 BuyerCategory records (name, fitScore, strengths, gaps)
  │
  ▼
STAGE 3: Per-Category Deep Dive (lazy-loaded on first access)
  ├── 3A: Prep Roadmap (prioritized actions per buyer type)
  ├── 3B: Deal Structure Coaching (cash/equity, earnout, tensions, leverage)
  │   └── Buyer Thesis (why this buyer type would acquire)
  │  → CategoryDeepDive record per category
  │
  ▼
STAGE 4: Decision Memo
  │  → Founder selects 2-3 categories to compare
  │  → Board-ready narrative with tradeoff matrix
  │  → Memo record
  │
  ▼
PDF EXPORT (html2pdf.js)
```

---

## Database Schema

### Core Models

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `User` | NextAuth user | email, name |
| `Company` | Startup profile (many per user) | name, sector, stage, currentStep, userId |
| `IntakeResponse` | Individual Q&A pairs | questionId, questionText, responseText, companyId |
| `FounderContext` | Extracted founder preferences (1:1 with Company) | energyLevel, timeHorizon, dealPreferences, dealBreakers |
| `AcquisitionRationale` | Legacy (Stage 1 removed from flow) | kept for old data |
| `BuyerCategory` | Stage 2 output (many per Company) | name, fitScore, strengths[], gaps[], exampleBuyers[], metadata |
| `CategoryDeepDive` | Stage 3 output (1:1 with BuyerCategory) | buyerThesis, dealStructure (JSON), prepRoadmap (JSON), recentDeals (JSON) |
| `Memo` | Stage 4 output (1:1 with Company) | narrativeText (JSON), buyerMapData (JSON), guidanceText |

### Key Relationships

```
User ──< Company ──< IntakeResponse
                 ──1 FounderContext
                 ──1 AcquisitionRationale (legacy)
                 ──< BuyerCategory ──1 CategoryDeepDive
                 ──1 Memo
```

---

## API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/auth/[...nextauth]` | * | NextAuth handler (magic link + dev credentials) |
| `/api/companies` | GET | List all companies for current user |
| `/api/company/create` | POST | Create new company |
| `/api/intake/response` | GET/POST | Fetch or save individual intake responses |
| `/api/intake/process` | POST | Process intake → generate buyer categories (Stage 2) |
| `/api/universe` | GET | Fetch buyer categories for company |
| `/api/universe/[categoryId]` | GET | Fetch/generate category deep dive (Stage 3) |
| `/api/prep` | GET | Aggregate prep roadmap across all categories |
| `/api/deal-structure` | GET | Aggregate deal structure data across all categories |
| `/api/memo` | GET | Check if memo exists |
| `/api/memo/generate` | POST | Generate decision memo (Stage 4) |
| `/api/admin` | POST | Admin utilities (seed, delete, regenerate) |
| `/api/admin/prompts` | GET | List all prompts and output schemas |
| `/api/admin/testing` | GET/POST | Prompt preview, generate, retrieve stored output |
| `/api/admin/flow` | GET | Pipeline status for React Flow diagram |
| `/api/admin/flow/detail` | GET | Lazy-load node detail data |
| `/api/admin/flow/layout` | GET/POST | Persist/load React Flow node positions |

### Multi-Company Pattern

All API routes follow the same company lookup pattern:

```ts
findFirst({
  where: {
    userId,
    ...(companyId ? { id: companyId } : {}),
  },
  orderBy: { createdAt: "desc" },
})
```

If `companyId` is provided (query param or body), it's used. Otherwise, the most recently created company is selected.

---

## Pages

| Route | Type | Purpose |
|-------|------|---------|
| `/` | Public | Landing page |
| `/auth/signin` | Public | Email magic link signin |
| `/auth/verify` | Public | Email verification check |
| `/auth/error` | Public | Auth error display |
| `/onboarding` | Auth | Company creation + intro flow |
| `/dashboard` | Auth | Progress hub (3-step flow) |
| `/intake` | Auth | 2-step intake form (9 fields) with auto-save |
| `/universe` | Auth | Buyer category list with fit scores |
| `/universe/[categoryId]` | Auth | Category deep dive + PDF export |
| `/prep` | Auth | Aggregated prep roadmap |
| `/deal-structure` | Auth | Aggregated deal structure coaching |
| `/memo` | Auth | Decision memo viewer + PDF export |
| `/admin` | Auth | Admin panel (Database, Prompts, Testing, Flow tabs) |

---

## Key Files

### AI Pipeline

| File | Responsibility |
|------|---------------|
| `lib/prompts/` | Prompt files: `master.ts`, `buyer-categories.ts`, `prep-roadmap.ts`, `deal-structure.ts`, `category-deep-dive.ts`, `exit-decision-memo.ts`. Re-exported via `index.ts`. |
| `lib/schemas/` | Output schemas (plain JSON examples): `buyer-universe.ts`, `prep-roadmap.ts`, `deal-structure-coaching.ts`, `category-deep-dive.ts`, `exit-decision-memo.ts`. Injected into prompts via `{{RESPONSE_SCHEMA}}`. |
| `lib/ai-prompts.ts` | Prompt builder functions that inject company context into stage prompts. |
| `lib/ai-service.ts` | AI generation functions (buyer categories, thesis, prep, deal structure, memo). Calls Claude API, parses JSON responses, includes rule-based fallbacks. |
| `lib/crunchbase.ts` | Optional Crunchbase API integration for M&A verification. |

### Frontend

| File | Responsibility |
|------|---------------|
| `components/providers/company-provider.tsx` | Global company context. Manages multi-company selection, persists to localStorage. |
| `components/providers/session-provider.tsx` | NextAuth SessionProvider wrapper. |
| `components/app-header.tsx` | Main header with company selector, navigation menu, user dropdown. |
| `components/company-selector.tsx` | Company switching dropdown component. |
| `components/dashboard-header.tsx` | Simplified header for dashboard page. |

### Data & Config

| File | Responsibility |
|------|---------------|
| `lib/intake-questions.ts` | Intake field definitions, test company profiles, legacy field mapping. |
| `lib/auth.ts` | NextAuth configuration (email provider via Resend, dev credentials). |
| `lib/prisma.ts` | Prisma client singleton. |
| `lib/utils.ts` | `cn()` utility for Tailwind class merging. |
| `lib/test-fixtures.ts` | Mock data for development and testing scripts. |

### Scripts

| Script | Purpose | npm command |
|--------|---------|-------------|
| `scripts/reset-db.ts` | Full database reset | `npm run db:reset` |
| `scripts/seed-test-company.ts` | Seed test company with intake data | `npm run seed` |
| `scripts/test-prompts.ts` | Test individual AI prompt stages | `npm run test:prompts` |
| `scripts/test-fresh-wellx.ts` | End-to-end WellX company test | `npm run test:wellx` |
| `scripts/generate-deep-dives.ts` | Manual deep dive generation | `npx tsx scripts/generate-deep-dives.ts` |
| `scripts/regenerate-wellx.ts` | Regenerate WellX test data | `npx tsx scripts/regenerate-wellx.ts` |
| `scripts/reset-company-data.ts` | Reset single company data | `npx tsx scripts/reset-company-data.ts` |
| `scripts/test-stage2-wellx.ts` | Test Stage 2 for WellX | `npx tsx scripts/test-stage2-wellx.ts` |
| `scripts/test-thesis.ts` | Test thesis generation | `npx tsx scripts/test-thesis.ts` |

---

## Architectural Patterns

### AI Pipeline Pattern
- Every AI call combines `MASTER_PROMPT` (~830 words) with a stage-specific prompt
- `buildSystemPrompt(stagePrompt, schema?)` concatenates them and injects the output schema into `{{RESPONSE_SCHEMA}}`
- Builder functions in `ai-prompts.ts` inject company-specific context into the user message
- All AI functions have `shouldUseAI()` check with rule-based fallback generation

### Data Lifecycle
- `POST /api/intake/process` clears ALL old data (categories, deep dives, memos) before regenerating
- `CategoryDeepDive` is lazy-loaded on first access to `/api/universe/[categoryId]`
- All 3 deep dive AI calls (thesis, prep, deal structure) run in parallel via `Promise.all`

### Auto-Save
- Intake responses auto-save on input change with 1s debounce
- Individual responses saved via `POST /api/intake/response`

### PDF Export
- Deep dive and memo pages use `html2pdf.js` for multi-page PDF generation
- Pages rendered as DOM elements, converted to canvas/JPEG, assembled into PDF

### Company Tracking
- `Company.currentStep` progresses: `"intake"` → `"universe"` → `"complete"`
- Dashboard validates progress by checking actual data presence, not just step value
