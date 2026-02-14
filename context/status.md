# Project Status

> Current state of the project — what exists and what works.

---

## Overall Status: **UI Wiring Complete**

The full ExitClarity flow is implemented with all AI outputs wired to frontend screens:
- Email magic link authentication
- 2-step intake (9 fields) with auto-save
- AI-generated buyer categories (Stage 2)
- Buyer Categories hub with navigation to all sub-screens
- Prep Roadmap screen (Stage 3A) — PDF document format
- Deal Structure screen (Stage 3B) — PDF document format
- Category Deep Dive (Stage 4A) — PDF document format
- Decision Memo (Stage 4B) — category selection + PDF document format
- PDF export via html2pdf.js on all document screens
- Admin panel with Database, Prompts, Testing, and Flow tabs

---

## Feature Status

| Feature | Status | Notes |
|---------|--------|-------|
| Email Auth (Magic Link) | Complete | Resend HTTP API, dev mode with credentials |
| Company Onboarding | Complete | Single CTA, company name in intake Step 1 |
| Intake Form | Complete | 9 fields (4 quick-facts + 5 long-form), auto-save |
| Multi-Company | Complete | Multiple companies per user, global selector |
| Buyer Categories (Stage 2) | Complete | 4–6 categories with fit scores, hub navigation |
| Prep Roadmap (Stage 3A) | Complete | PDF document, aggregated across categories |
| Deal Structure (Stage 3B) | Complete | PDF document, tensions + leverage per category |
| Category Deep Dive (Stage 4A) | Complete | PDF document, on-demand AI generation, cached |
| Decision Memo (Stage 4B) | Complete | Category selection UI (2–3), comparison PDF document |
| PDF Export | Complete | html2pdf.js, multi-page canvas, all document screens |
| 6-Prompt AI Architecture | Complete | MASTER_PROMPT + 5 stage prompts in individual files |
| Output Schemas | Complete | Plain JSON examples in `lib/schemas/`, injected via `{{RESPONSE_SCHEMA}}` |
| Navigation Hub | Complete | Buyer Categories as central hub with sub-screen links |
| Admin: Database | Complete | Seed, delete, regenerate company data |
| Admin: Prompts | Complete | View all prompts (markdown) + output schemas |
| Admin: Testing | Complete | Preview/generate prompts per stage with persistence |
| Admin: Flow | Complete | React Flow pipeline diagram with draggable nodes, detail panel |

---

## Dependencies

| Package | Version |
|---------|---------|
| next | 16.1.4 |
| react | 19.2.3 |
| @anthropic-ai/sdk | 0.71.2 |
| prisma | 5.22.0 |
| next-auth | 4.24.13 |
| tailwindcss | 3.4.19 |
| @xyflow/react | installed |
| react-markdown | installed |

---

## Database Schema

Current schema in `prisma/schema.prisma`:
- 10 models: User, Account, Session, VerificationToken, Company, IntakeResponse, FounderContext, AcquisitionRationale (legacy), BuyerCategory, CategoryDeepDive, Memo, FlowLayout
- Multiple companies per user
- JSON fields for flexible AI output storage
- FlowLayout stores per-user React Flow node positions

---

## Deployment

- **Platform**: Vercel
- **Extended timeouts**: `intake/process` (60s), `universe/[categoryId]` (60s), `memo/generate` (60s), `admin/testing` (120s)
- **Required env vars**: `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `RESEND_API_KEY`, `ANTHROPIC_API_KEY`

---

## Known Issues

- `npm audit` reports 2 high-severity vulnerabilities (upstream, no fix available yet)
- AcquisitionRationale model exists in schema but is no longer generated (legacy data only)
- Prisma schema comment still lists `rationale` as a valid `currentStep` value; in practice only `intake`, `universe`, `complete` are used
