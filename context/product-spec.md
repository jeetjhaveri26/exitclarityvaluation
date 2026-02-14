## ExitClarity – Product Spec v1 (Implemented)

### Core Flow

1. **Sign up / Company setup**
   - Email auth (magic link via Resend)
   - Company name, sector, stage

2. **Intake: 9 fields (4 quick-facts + 5 long-form)**
   - Free text responses, auto-save on blur
   - Questions cover: business model, customers, traction, competitive position, unique assets, founder situation

3. **Buyer Categories (Hub Screen — `/universe`)**
   - AI generates 3-5 buyer categories with fit scores (Stage 2)
   - Central navigation hub linking to all analysis screens
   - Action buttons: Prep Roadmap, Deal Structure, Decision Memo
   - Click any category for Deep Dive

4. **Prep Roadmap (`/prep` — Stage 3A)**
   - Aggregated preparation actions across all buyer categories
   - PDF document format with per-category action cards
   - Each action: what to do, why it matters, mentor tip
   - Download as PDF

5. **Deal Structure (`/deal-structure` — Stage 3B)**
   - Deal structure overview per buyer category
   - Tensions sorted by rank/severity with options
   - Leverage assessment: what you have, what's against, what to build
   - PDF document format, download as PDF

6. **Category Deep Dive (`/universe/[categoryId]` — Stage 4A)**
   - On-demand AI generation per category (cached after first load)
   - 4-page PDF document: Cover → Thesis + Example Buyers → Deal + Tensions + Leverage → Prep + CTA
   - Fit score badge, mentor advice
   - Download as PDF

7. **Decision Memo (`/memo` — Stage 4B)**
   - Category selection UI: pick 2-3 categories to compare
   - AI generates board-ready comparison memo
   - 4-page PDF: Cover + Executive Summary → Comparison Table → Tradeoffs + Closing → Matrix + Tensions + Recommendation + Next Steps
   - Download as PDF

### Key Features

- **Autosave** throughout intake
- **6-prompt AI architecture**: MASTER_PROMPT + 5 Stage-specific prompts
- **PDF document pattern** across all output screens (html2pdf.js)
- **On-demand generation**: Deep dives generated lazily, cached after first load
- **Hub navigation**: Buyer Categories page links to all sub-screens

### UI Approach

- Clean, minimal web app (Bloomberg Terminal meets The Economist)
- Inter typography, near-black on white, no rounded corners
- PDF document format for all deliverable screens (dark cover page + content pages)
- Buyer Categories as central hub with navigation to all analysis screens

### Data Model

- User (NextAuth)
- Company (profile, currentStep)
- IntakeResponse (9 responses, keyed by questionId)
- FounderContext (energy, timeline, preferences)
- AcquisitionRationale (AI-generated)
- BuyerCategory (3-5 segments with fit scores)
- CategoryDeepDive (thesis, roadmap, deal structure, tensions, leverage)
- Memo (Decision Memo stored as JSON in narrativeText)

### Tech Stack

**Frontend & Framework**
- Next.js 16 (App Router), React 19, TypeScript
- shadcn/ui + Radix UI (component library)
- Tailwind CSS 3.x

**Hosting & Infrastructure**
- Vercel (60s function timeout for AI routes)

**Database**
- PostgreSQL + Prisma 5.x ORM

**Authentication**
- NextAuth.js 4.x with magic link email (Resend HTTP API)

**AI Integration**
- Anthropic Claude (`claude-opus-4-20250514`)
- 6-prompt architecture (MASTER_PROMPT + Stage 2, 3A, 3B, 4A, 4B)
- Mock fallback when API key missing

**PDF Export**
- html2pdf.js (canvas-based multi-page rendering)

### Out of Scope (v1)

- CRM/pipeline management
- Financial modeling
- Collaboration features
- External integrations

---

*Last updated: 2026-02-11*
