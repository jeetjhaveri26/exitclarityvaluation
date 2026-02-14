# ExitClarity — M&A Narrative Copilot

ExitClarity helps founders of real businesses evaluate their exit readiness and acquisition potential. It transforms a structured intake into a complete buyer universe analysis, deal structure coaching, preparation roadmap, and board-ready decision memo.

Built by [Exit Velocity](https://exitvelocity.me).

## How It Works

1. **Intake** — 9 fields across 2 steps: quick facts (name, ARR, team size, timeline) + long-form questions (description, financials, market, defensibility, exit motivation)
2. **Buyer Universe** — AI generates 4–6 buyer categories with fit scores, strengths, gaps, and example companies
3. **Deep Dive** — Per-category analysis: buyer thesis, prep roadmap, deal structure coaching, tensions, leverage
4. **Decision Memo** — Compare 2-3 categories side-by-side with tradeoff matrix and recommendation. PDF export.

## Tech Stack

- **Framework:** Next.js 16.1.4 (App Router) + TypeScript
- **UI:** Tailwind CSS + shadcn/ui components
- **Database:** PostgreSQL + Prisma ORM
- **Auth:** NextAuth.js v4 with magic link email (Resend)
- **AI:** Anthropic Claude (via `@anthropic-ai/sdk`)
- **PDF:** html2pdf.js for document export
- **Deploy:** Vercel-ready

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Anthropic API key
- Resend API key (for magic link email auth)

### Install

```bash
git clone <repo-url>
cd exitclarity
npm install
```

### Configure

Create `.env` from the example:

```bash
cp .env.example .env
```

Required environment variables:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/exitclarity"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<generate with: openssl rand -base64 32>"
RESEND_API_KEY="re_..."
ANTHROPIC_API_KEY="sk-ant-..."
```

Optional:

```env
CRUNCHBASE_API_KEY="..."   # M&A data enrichment
```

### Database Setup

```bash
npx prisma generate
npx prisma db push
```

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Production server |
| `npm run lint` | ESLint |
| `npm run db:reset` | Full database reset |
| `npm run seed` | Seed test company with intake data |
| `npm run test:prompts` | Test individual AI prompt stages |
| `npm run test:wellx` | End-to-end WellX company test |

Additional scripts (run with `npx tsx scripts/<name>.ts`):
- `generate-deep-dives.ts` — Generate deep dive content for existing categories
- `regenerate-wellx.ts` — Regenerate all WellX test data
- `reset-company-data.ts` — Reset data for a single company
- `test-stage2-wellx.ts` — Test Stage 2 buyer category generation
- `test-thesis.ts` — Test buyer thesis generation

## Project Structure

```
exitclarity/
├── app/                          # Next.js App Router
│   ├── api/                      # API routes
│   │   ├── auth/                 # NextAuth handler
│   │   ├── companies/            # Company list
│   │   ├── company/create/       # Company creation
│   │   ├── intake/               # Intake response & processing
│   │   ├── universe/             # Buyer categories & deep dives
│   │   ├── prep/                 # Prep roadmap aggregation
│   │   ├── deal-structure/       # Deal structure aggregation
│   │   ├── memo/                 # Memo fetch & generation
│   │   └── admin/                # Admin panel (database, prompts, testing, flow)
│   ├── auth/                     # Auth pages (signin, verify, error)
│   ├── dashboard/                # Progress dashboard
│   ├── intake/                   # 2-step intake form (9 fields)
│   ├── universe/                 # Buyer categories + [categoryId] deep dive
│   ├── prep/                     # Prep roadmap
│   ├── deal-structure/           # Deal structure coaching
│   ├── memo/                     # Decision memo + PDF export
│   ├── onboarding/               # Company setup
│   └── admin/                    # Admin panel (database, prompts, testing, flow)
├── components/                   # React components
│   ├── providers/                # Context providers (company, session)
│   └── ui/                       # shadcn/ui components
├── lib/                          # Core logic
│   ├── prompts/                  # AI prompt architecture (one file per prompt)
│   │   ├── index.ts              # Barrel re-exports + buildSystemPrompt()
│   │   ├── master.ts             # MASTER_PROMPT
│   │   ├── buyer-categories.ts   # STAGE_2_BUYER_CATEGORIES_PROMPT
│   │   ├── prep-roadmap.ts       # STAGE_3A_PREP_PROMPT
│   │   ├── deal-structure.ts     # STAGE_3B_DEAL_PROMPT
│   │   ├── category-deep-dive.ts # STAGE_4A_VALUE_PROMPT
│   │   └── exit-decision-memo.ts # STAGE_4B_MARKET_PROMPT
│   ├── schemas/                  # Output schemas (JSON examples, one per stage)
│   │   ├── index.ts              # Barrel re-exports + toPromptInstruction()
│   │   ├── buyer-universe.ts     # BuyerUniverseResponseSchema
│   │   ├── prep-roadmap.ts       # PrepRoadmapResponseSchema
│   │   ├── deal-structure-coaching.ts # DealStructureCoachingResponseSchema
│   │   ├── category-deep-dive.ts # CategoryDeepDiveResponseSchema
│   │   └── exit-decision-memo.ts # ExitDecisionMemoResponseSchema
│   ├── ai-prompts.ts             # Prompt builder functions
│   ├── ai-service.ts             # AI generation functions
│   ├── auth.ts                   # NextAuth config
│   ├── crunchbase.ts             # Crunchbase API integration
│   ├── intake-questions.ts       # Intake field definitions
│   ├── prisma.ts                 # Prisma client
│   ├── test-fixtures.ts          # Test mock data
│   └── utils.ts                  # Tailwind cn() utility
├── scripts/                      # Dev & test scripts
├── prisma/                       # Schema & migrations
├── context/                      # Product documentation
├── docs/                         # Architecture & prompt docs
└── types/                        # TypeScript type augmentations
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — System overview, data flow, database schema, API routes
- [AI Prompts](docs/PROMPTS.md) — Complete prompt reference with all stages and output schemas

## Deployment

### Vercel

1. Push to GitHub
2. Import in Vercel
3. Add environment variables
4. Deploy

The app includes `vercel.json` for deployment configuration.

## License

ISC
