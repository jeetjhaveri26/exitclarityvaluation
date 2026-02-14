# System Architecture

> Technical structure, data flow, and component relationships.

---

## Stack Overview

| Layer | Technology | Notes |
|-------|------------|-------|
| Framework | Next.js 16 (App Router) | TypeScript, RSC + Client Components |
| UI | shadcn/ui + Radix + Tailwind 3.x | Accessible, composable components |
| Database | PostgreSQL + Prisma 5.x | Type-safe ORM, migrations via `db push` |
| Auth | NextAuth.js 4.x | Magic link email, Prisma adapter |
| Email | Resend HTTP API | Transactional emails for auth |
| AI | Anthropic Claude | claude-opus-4-20250514 (6-prompt architecture) |
| PDF | html2pdf.js | Multi-page canvas-based PDF export |
| Hosting | Vercel | Edge-compatible, 60s function timeout |

---

## Directory Structure

```
exitclarity/
├── app/                          # Next.js App Router
│   ├── api/                      # API Routes (server-side)
│   │   ├── auth/[...nextauth]/   # NextAuth config
│   │   ├── company/              # Company CRUD
│   │   ├── intake/               # Intake response management
│   │   │   ├── process/          # Trigger AI processing (Stage 2)
│   │   │   └── response/         # Save/retrieve responses
│   │   ├── prep/                 # Prep Roadmap data (Stage 3A)
│   │   ├── deal-structure/       # Deal Structure data (Stage 3B)
│   │   ├── universe/             # Buyer categories
│   │   │   └── [categoryId]/     # Deep dive for specific category (Stage 4A)
│   │   └── memo/                 # Decision Memo (Stage 4B)
│   │       └── generate/         # AI generation endpoint
│   ├── auth/                     # Auth pages (signin, verify, error)
│   ├── dashboard/                # User dashboard
│   ├── intake/                   # Intake questionnaire
│   ├── onboarding/               # Company setup
│   ├── prep/                     # Prep Roadmap screen (PDF document)
│   ├── deal-structure/           # Deal Structure screen (PDF document)
│   ├── universe/                 # Buyer Categories hub
│   │   └── [categoryId]/         # Category Deep Dive (PDF document)
│   ├── memo/                     # Decision Memo (category selection + PDF document)
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Landing page
├── components/                   # React components
│   ├── ui/                       # shadcn/ui primitives
│   ├── providers/                # Context providers (session, toast)
│   ├── app-header.tsx            # Main app header (nav: Dashboard, Intake, Categories, Prep, Structure)
│   └── dashboard-header.tsx      # Dashboard variant header
├── lib/                          # Shared utilities
│   ├── ai-service.ts             # AI integration layer (all Stage functions)
│   ├── ai-prompts.ts             # Prompt builders (Stage 3A, 3B, 4A, 4B)
│   ├── prompts/index.ts          # Master + Stage prompt text (MASTER_PROMPT, STAGE_*)
│   ├── auth.ts                   # NextAuth configuration
│   ├── prisma.ts                 # Prisma client singleton
│   ├── intake-questions.ts       # Question definitions
│   ├── prompts/                  # AI prompt files (one per stage + barrel index)
│   ├── schemas/                  # Output schemas (JSON examples, one per stage)
│   └── utils.ts                  # General utilities (cn, etc.)
├── hooks/                        # Custom React hooks
├── prisma/
│   └── schema.prisma             # Database schema
├── context/                      # Project knowledge base (this directory)
└── public/                       # Static assets
```

---

## Data Model

```
User (NextAuth)
  ├── Session[]
  ├── Account[]
  └── Company[] (multiple per user)
      ├── IntakeResponse[] (9 responses, keyed by questionId)
      ├── FounderContext? (energy, timeline, preferences)
      ├── AcquisitionRationale? (legacy, no longer generated)
      ├── BuyerCategory[] (4-6 segments with fit scores)
      │   └── CategoryDeepDive? (thesis, roadmap, deal structure, tensions, leverage)
      ├── Memo? (narrativeText stores JSON for Decision Memo)
      └── FlowLayout[] (persisted React Flow node positions, per user)
```

### Key Model Notes

- **Company.currentStep**: Tracks progress (`intake` → `universe` → `complete`). Rationale step removed.
- **IntakeResponse**: `@@unique([companyId, questionId])` enables upsert pattern
- **BuyerCategory.archetypeId**: Links to hidden archetype framework
- **JSON fields**: `valueDrivers`, `exampleBuyers`, `dealStructure`, `prepRoadmap` store flexible structures
- **CategoryDeepDive**: Stores `tensions[]`, `leverage{}`, `structures[]` from Stage 4A AI output
- **Memo.narrativeText**: Stores Decision Memo as JSON (parsed on read, legacy markdown fallback)

---

## Request Flow

### 1. Intake Save (Auto-save on blur)
```
Client → POST /api/intake/response → Prisma upsert → 200 OK
```

### 2. Buyer Universe Generation (After intake complete — Stage 2)
```
Client → POST /api/intake/process
       → Fetch all IntakeResponses
       → Call Claude (MASTER_PROMPT + STAGE_2_BUYER_CATEGORIES_PROMPT)
       → Create BuyerCategory[] records + FounderContext
       → Update Company.currentStep = 'universe'
       → Redirect to /universe
```

### 3. Prep Roadmap (Stage 3A — aggregated across all categories)
```
Client → GET /api/prep
       → Fetch all BuyerCategories with DeepDive data
       → Extract and aggregate prepRoadmap actions
       → Return JSON { companyName, actions[] }
```

### 4. Deal Structure (Stage 3B — aggregated across all categories)
```
Client → GET /api/deal-structure
       → Fetch all BuyerCategories with DeepDive data
       → Extract dealStructure, tensions[], leverage{} per category
       → Return JSON { companyName, categories[] }
```

### 5. Category Deep Dive (Stage 4A — on category click)
```
Client → GET /api/universe/[categoryId]
       → Check for existing CategoryDeepDive
       → If missing: Call Claude (MASTER_PROMPT + STAGE_4A_VALUE_PROMPT)
       → Create CategoryDeepDive record with full analysis
       → Return JSON with thesis, structures[], tensions[], leverage{}, exampleBuyers[], mentorAdvice
```

### 6. Decision Memo (Stage 4B — compare 2-3 categories)
```
Client → POST /api/memo/generate { categoryIds: string[] }
       → Validate 2-3 categories selected
       → Fetch categories with DeepDive data
       → Call Claude (MASTER_PROMPT + STAGE_4B_MARKET_PROMPT) via generateDecisionMemoWithAI()
       → Store memo as JSON in Memo.narrativeText
       → Return structured Decision Memo
```

---

## AI Integration

### 6-Prompt Architecture

The AI system uses a **MASTER_PROMPT** (shared across all calls) combined with **Stage-specific prompts**:

```
MASTER_PROMPT (expert M&A strategist persona, universal reasoning framework)
  + STAGE_2_BUYER_CATEGORIES_PROMPT     → Buyer category identification
  + STAGE_3A_PREP_PROMPT     → Preparation roadmap per category
  + STAGE_3B_DEAL_PROMPT     → Deal structure coaching per category
  + STAGE_4A_VALUE_PROMPT    → Full deep dive for single category
  + STAGE_4B_MARKET_PROMPT   → Decision Memo comparing 2-3 categories
```

### Service Layer (`lib/ai-service.ts`)

- **Model**: `claude-opus-4-20250514`
- **Fallback**: Returns mock data if `ANTHROPIC_API_KEY` missing or `USE_MOCK_AI=true`
- **Timeout**: 55s (Vercel extended to 60s)
- **Max tokens**: 4000-6000 (6000 for Decision Memo)

### Prompt Builders (`lib/ai-prompts.ts`)

| Function | Stage | Purpose |
|----------|-------|---------|
| `buildBuyerCategoriesPrompt` | 2 | Inject intake data for buyer identification |
| `buildPrepRoadmapPrompt` | 3A | Prep actions with mentor tips per category |
| `buildDealStructureCoachingPrompt` | 3B | Deal terms, tensions, leverage per category |
| `buildCoreValueDriversPrompt` | 4A | Deep dive assembly per category |
| `buildMarketContextPrompt` | 4A | Market context per category |
| `buildDecisionMemoPrompt` | 4B | Compare 2–3 categories for board-ready memo |
| `buildBuyerThesisPrompt` | 3 | Buyer thesis narrative per category |

### Stage Prompts (`lib/prompts/`, re-exported via `index.ts`)

| Constant | Stage | Purpose |
|----------|-------|---------|
| `MASTER_PROMPT` | All | Expert M&A strategist persona |
| `STAGE_2_BUYER_CATEGORIES_PROMPT` | 2 | Buyer category identification |
| `STAGE_3A_PREP_PROMPT` | 3A | Preparation roadmap generation |
| `STAGE_3B_DEAL_PROMPT` | 3B | Deal structure coaching |
| `STAGE_4A_VALUE_PROMPT` | 4A | Full category deep dive |
| `STAGE_4B_MARKET_PROMPT` | 4B | Decision Memo assembly |

---

## Authentication Flow

```
1. User enters email at /auth/signin
2. NextAuth generates verification token
3. Resend HTTP API sends magic link email
4. User clicks link → /api/auth/callback/email
5. NextAuth creates session (database + JWT)
6. Redirect to /dashboard or /onboarding (if no company)
```

### Middleware Protection
- Middleware in `middleware.ts` checks session for protected routes
- Redirects to `/auth/signin` if unauthenticated
- Cookie-based session with JWT fallback

---

## Environment Variables

```bash
# Database
DATABASE_URL=postgresql://...

# Auth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<generated-secret>
RESEND_API_KEY=re_...

# AI
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...              # Optional fallback

# Dev mode
USE_DATABASE=false                  # Skip DB in dev
USE_MOCK_AI=true                    # Return mock AI responses
NEXT_PUBLIC_DEV_MODE=true           # Frontend dev indicators
```

---

## Deployment Configuration

### vercel.json
```json
{
  "functions": {
    "app/api/universe/[categoryId]/route.ts": { "maxDuration": 60 },
    "app/api/intake/process/route.ts": { "maxDuration": 60 },
    "app/api/memo/generate/route.ts": { "maxDuration": 60 },
    "app/api/admin/testing/route.ts": { "maxDuration": 120 }
  }
}
```

---

*Last updated: 2026-02-11*
