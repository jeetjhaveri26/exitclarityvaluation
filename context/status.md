# Project Status

> Current state of the project, what's working, and recent changes.

---

## Overall Status: **UI Wiring Complete**

The full ExitClarity flow is implemented with all AI outputs wired to frontend screens:
- Email magic link authentication
- 6-question intake with auto-save
- AI-generated buyer categories (Stage 2)
- Buyer Categories hub with navigation to all sub-screens
- Prep Roadmap screen (Stage 3A) — PDF document format
- Deal Structure screen (Stage 3B) — PDF document format
- Category Deep Dive (Stage 4A) — PDF document format
- Decision Memo (Stage 4B) — category selection + PDF document format
- PDF export via html2pdf.js on all document screens

---

## Feature Status

| Feature | Status | Notes |
|---------|--------|-------|
| Email Auth (Magic Link) | Complete | Resend HTTP API, dev mode with credentials |
| Company Onboarding | Complete | Name, sector, stage capture |
| Intake Form | Complete | 6 questions, auto-save on blur |
| Buyer Categories (Stage 2) | Complete | 3-5 categories with fit scores, hub navigation |
| Prep Roadmap (Stage 3A) | Complete | PDF document, aggregated across categories |
| Deal Structure (Stage 3B) | Complete | PDF document, tensions + leverage per category |
| Category Deep Dive (Stage 4A) | Complete | PDF document, on-demand AI generation, cached |
| Decision Memo (Stage 4B) | Complete | Category selection UI (2-3), comparison PDF document |
| PDF Export | Complete | html2pdf.js, multi-page canvas, all document screens |
| 6-Prompt AI Architecture | Complete | MASTER_PROMPT + 5 Stage prompts |
| Navigation Hub | Complete | Buyer Categories as central hub with sub-screen links |
| 5 Archetypes Framework | Complete | Hidden from users, powers AI reasoning |

---

## Recent Changes (2026-02-11)

### UI Wiring — 7-Phase Implementation (Uncommitted)

**Phase 1: Data Transform Layer**
- Fixed data transforms to preserve all AI-generated fields through API → frontend pipeline
- Fields like `tensions[]`, `leverage{}`, `structures[]`, `mentorAdvice` now flow correctly

**Phase 2: Prep Roadmap Screen (`/prep`)**
- New API route `/api/prep` aggregates prep actions across all categories
- PDF document format with dark cover page, per-category action cards
- Download as PDF via html2pdf.js

**Phase 3: Deal Structure Screen (`/deal-structure`)**
- New API route `/api/deal-structure` aggregates deal data across categories
- PDF document with deal structure overview, tensions (sorted by rank/severity), leverage assessment
- Download as PDF via html2pdf.js

**Phase 4: Category Deep Dive Rebuild (`/universe/[categoryId]`)**
- Transformed from card-based dashboard to 4-page PDF document format
- Pages: Cover (with fit score badge) → Thesis + Example Buyers → Deal Structure + Tensions + Leverage → Prep Roadmap + CTA
- `parseBuyerThesis()` splits markdown thesis into structured sections

**Phase 5: Decision Memo (`/memo`)**
- Two-phase UI: Category Selection (min 2, max 3) → Decision Memo Document
- 4-page PDF: Cover with executive summary → Comparison table → Per-category tradeoffs + closing → Tradeoff matrix + tensions + recommendation + next steps
- Category selection cards with fit score badges and pre-selection of top categories

**Phase 6: AI Service for Decision Memo**
- New `buildDecisionMemoPrompt()` in `ai-prompts.ts`
- New `generateDecisionMemoWithAI()` in `ai-service.ts`
- Stores memo as JSON in `Memo.narrativeText` (backward-compatible with legacy markdown)

**Phase 7: Navigation Update**
- Buyer Categories page is now the central hub
- Top action buttons: Prep Roadmap, Deal Structure
- Bottom CTA: Decision Memo (replaces old "Skip to Memo")
- AppHeader dropdown: Dashboard, Edit Intake, Buyer Categories, Prep Roadmap, Deal Structure
- Dashboard quick links updated with all screens

---

## Dependencies Status

| Package | Version | Status |
|---------|---------|--------|
| next | 16.1.4 | Latest |
| react | 19.2.3 | Latest |
| @anthropic-ai/sdk | 0.71.2 | Current |
| prisma | 5.22.0 | Current |
| next-auth | 4.24.13 | Current |
| tailwindcss | 3.4.19 | Current |

No known security vulnerabilities or outdated critical dependencies.

---

## Database Schema Status

Current schema version in `prisma/schema.prisma`:
- 9 models defined
- All relationships established
- Indexes on frequently queried fields
- JSON fields for flexible structures

No pending migrations.

---

## Deployment Status

- **Platform**: Vercel
- **Production**: Configured with extended timeouts
- **Environment Variables**: Required for production

Required env vars:
- `DATABASE_URL`
- `NEXTAUTH_SECRET`
- `NEXTAUTH_URL`
- `RESEND_API_KEY`
- `ANTHROPIC_API_KEY`

---

## Known Issues

1. **AI timeout edge cases**: Very complex prompts occasionally timeout even with 60s limit
2. **No error recovery UI**: If AI generation fails, user must retry manually
3. **Content "punchiness"**: Memo content improved but could be more insight-driven with better AI prompts

---

*Last updated: 2026-02-11*
