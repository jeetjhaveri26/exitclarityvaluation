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
| AI | Anthropic Claude | claude-sonnet-4-20250514 |
| PDF | @react-pdf/renderer | Memo export |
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
│   │   │   ├── process/          # Trigger AI processing
│   │   │   └── response/         # Save/retrieve responses
│   │   ├── rationale/            # Acquisition rationale
│   │   │   └── confirm/          # Confirm & trigger buyer generation
│   │   ├── universe/             # Buyer categories
│   │   │   └── [categoryId]/     # Deep dive for specific category
│   │   └── memo/                 # Memo generation
│   ├── auth/                     # Auth pages (signin, verify, error)
│   ├── dashboard/                # User dashboard
│   ├── intake/                   # Intake questionnaire
│   ├── onboarding/               # Company setup
│   ├── rationale/                # Rationale review/edit
│   ├── universe/                 # Buyer universe browser
│   │   └── [categoryId]/         # Category deep dive
│   ├── memo/                     # Final memo view
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Landing page
├── components/                   # React components
│   ├── ui/                       # shadcn/ui primitives
│   ├── providers/                # Context providers (session, toast)
│   ├── app-header.tsx            # Main app header
│   └── dashboard-header.tsx      # Dashboard variant header
├── lib/                          # Shared utilities
│   ├── ai-service.ts             # AI integration layer
│   ├── ai-prompts.ts             # Prompt templates
│   ├── auth.ts                   # NextAuth configuration
│   ├── prisma.ts                 # Prisma client singleton
│   ├── intake-questions.ts       # Question definitions
│   ├── buyer-archetypes.ts       # 5 archetype framework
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
  └── Company (1:1, unique by userId)
      ├── IntakeResponse[] (6 responses, keyed by questionId)
      ├── FounderContext? (energy, timeline, preferences)
      ├── AcquisitionRationale? (AI-generated "why buy you")
      ├── BuyerCategory[] (3-5 segments with fit scores)
      │   └── CategoryDeepDive? (thesis, roadmap, deal structure)
      └── Memo? (final narrative output)
```

### Key Model Notes

- **Company.currentStep**: Tracks progress (`intake` → `rationale` → `universe` → `complete`)
- **IntakeResponse**: `@@unique([companyId, questionId])` enables upsert pattern
- **BuyerCategory.archetypeId**: Links to hidden archetype framework
- **JSON fields**: `valueDrivers`, `exampleBuyers`, `dealStructure`, `prepRoadmap` store flexible structures

---

## Request Flow

### 1. Intake Save (Auto-save on blur)
```
Client → POST /api/intake/response → Prisma upsert → 200 OK
```

### 2. Rationale Generation (After intake complete)
```
Client → POST /api/intake/process
       → Fetch all IntakeResponses
       → Call Claude (buildRationalePrompt)
       → Create AcquisitionRationale record
       → Redirect to /rationale
```

### 3. Buyer Universe Generation (After rationale confirmed)
```
Client → POST /api/rationale/confirm
       → Call Claude (buildBuyerCategoriesPrompt)
       → Create 3-5 BuyerCategory records
       → Update Company.currentStep = 'universe'
       → Redirect to /universe
```

### 4. Deep Dive (On category click)
```
Client → GET /api/universe/[categoryId]
       → Check for existing CategoryDeepDive
       → If missing: Call Claude for each section (parallel):
           - buildCoreValueDriversPrompt
           - buildMarketContextPrompt
           - buildDealStructureCoachingPrompt
           - buildPrepRoadmapPrompt
       → Create CategoryDeepDive record
       → Return JSON
```

---

## AI Integration

### Service Layer (`lib/ai-service.ts`)

- **Primary**: Anthropic SDK with `claude-sonnet-4-20250514`
- **Fallback**: Returns mock data if `ANTHROPIC_API_KEY` missing or `USE_MOCK_AI=true`
- **Timeout**: 55s (Vercel extended to 60s)
- **Max tokens**: 4000

### Prompt Templates (`lib/ai-prompts.ts`)

| Prompt | Purpose |
|--------|---------|
| `MA_SYSTEM_PROMPT` | Expert M&A strategist persona (all calls) |
| `buildRationalePrompt` | Company summary / "why buy you" |
| `buildBuyerCategoriesPrompt` | Generate 3-5 buyer segments |
| `buildCoreValueDriversPrompt` | Analyze unique value drivers |
| `buildMarketContextPrompt` | Sector-specific M&A context |
| `buildDealStructureCoachingPrompt` | Deal terms, tensions, advice |
| `buildPrepRoadmapPrompt` | 5-6 prep actions with mentorship |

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
    "app/api/rationale/confirm/route.ts": { "maxDuration": 60 },
    "app/api/universe/[categoryId]/route.ts": { "maxDuration": 60 },
    "app/api/intake/process/route.ts": { "maxDuration": 60 },
    "app/api/memo/generate/route.ts": { "maxDuration": 60 }
  }
}
```

---

*Last updated: 2026-01-31*
