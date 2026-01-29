## ExitClarity – Product Spec v1

### Core Flow

1. **Sign up / Company setup**
   - Email auth (magic link)
   - Company name, sector, stage, exit horizon (1–2 years)

2. **Intake: 5–6 long-form questions**
   - Free text responses, system extracts structured data
   - Questions cover: business model, customers, product, traction, market, key deals (customers + peer companies)

3. **Review archetypes**
   - System suggests 2–4 acquisition archetypes
   - User selects relevant ones

4. **Review & edit theses**
   - System generates 1–3 acquisition theses per archetype
   - User can edit text inline

5. **Select buyer-relevant indicators & milestones**
   - System identifies what indicators buyers actually look for (not product roadmap items)
   - Proposes milestones that represent achieving those buyer-relevant proof points
   - User selects and prioritizes indicators to optimize for next 6 months
   - Guidance on how to redirect company attention toward these indicators

6. **View memo**
   - Memo output: narrative, buyer map, 6-month indicator optimization guidance
   - Export: PDF or copy-to-clipboard

### Key Features

- **Autosave** throughout intake
- **LLM-powered extraction** from free text responses
- **Editable outputs** (theses, milestones)
- **Simple updates**: Create new session, add deals, regenerate

### UI Approach

- Clean, minimal web app
- Multi-step form for intake (one question per screen or scroll)
- Memo view: readable, board-ready format
- No complex dashboards or heavy data visualization

### Data Model (minimal)

- Company (profile)
- Session (intake → outputs)
- BusinessProfile (extracted from text)
- Deal (customers, peer companies)
- AcquirerArchetype
- AcquisitionThesis
- Milestone
- Memo (generated output)

### Tech Stack

**Frontend & Framework**
- Next.js (App Router)
- TypeScript
- shadcn/ui (component library)
- Tailwind CSS

**Hosting & Infrastructure**
- Vercel (hosting & deployment)

**Database**
- PostgreSQL (via Vercel Postgres or Supabase)
- Prisma ORM (or Drizzle)

**Authentication**
- NextAuth.js (or Clerk) for email/magic link auth

**LLM Integration**
- OpenAI API (or Anthropic Claude) for:
  - Text extraction from free-form responses
  - Archetype mapping
  - Thesis generation
  - Buyer indicator identification
  - Milestone derivation

**Additional Libraries**
- React Hook Form (form management)
- zod (validation)
- PDF generation (react-pdf or @react-pdf/renderer for memo export)

**Notes**
- Next.js API routes for backend logic
- Server-side LLM calls (keep API keys secure)
- Data isolation per company (row-level security if using Supabase)

### Out of Scope (v1)

- CRM/pipeline management
- Financial modeling
- Collaboration features
- External integrations
