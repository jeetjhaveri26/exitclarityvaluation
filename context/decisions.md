# Architectural & Product Decisions

> Decisions made during development with rationale. Append new decisions with timestamps.

---

## Authentication

### Decision: Magic Link Email Auth via NextAuth + Resend
**Date:** Initial commit
**Rationale:**
- No passwords = lower friction for founder persona
- Magic links are secure and founder-friendly
- Resend provides reliable transactional email with good deliverability
- NextAuth provides session management with Prisma adapter

**Implementation:**
- Email provider uses Resend HTTP API (not SMTP)
- Dev mode supports credentials provider for local testing
- JWT + database session strategies supported

---

## AI Provider

### Decision: Anthropic Claude (Primary), OpenAI (Fallback Support)
**Date:** Initial commit → upgraded 2026-02-09
**Rationale:**
- Claude produces higher quality M&A-style reasoning in testing
- Model: `claude-opus-4-20250514` (upgraded from sonnet for better reasoning)
- 4000-6000 token max response (6000 for Decision Memo), 55-second timeout
- OpenAI SDK included for potential fallback

**Trade-offs:**
- Anthropic has no streaming in current implementation
- Timeout extended to 60s in Vercel for AI-heavy routes
- Opus is more expensive per token but produces significantly better M&A analysis

---

## Database

### Decision: PostgreSQL + Prisma ORM
**Date:** Initial commit
**Rationale:**
- Prisma provides type-safe queries matching TypeScript
- PostgreSQL is production-ready, well-supported on Vercel/Supabase/Neon
- Relational model fits the Company → IntakeResponse → BuyerCategory hierarchy

**Key schema decisions:**
- One Company per User (enforced by `@unique` on userId)
- IntakeResponse keyed by questionId for upsert pattern
- JSON fields for flexible structures (valueDrivers, exampleBuyers, dealStructure)

---

## Intake Design

### Decision: 6 Long-Form Text Questions
**Date:** Initial commit
**Rationale:**
- Free text captures nuance that structured forms miss
- AI extracts structure from narrative (vs. asking founders to categorize)
- Questions designed to elicit acquirer-relevant information naturally

**Questions:**
1. What does your company do?
2. Who are your customers?
3. What traction have you achieved?
4. What's your competitive position?
5. What unique assets do you have?
6. What's your current situation as a founder?

---

## Flow Design

### Decision: Hub-Based Flow (Updated from Linear)
**Date:** Initial commit → updated 2026-02-11
**Rationale:**
- Progressive disclosure prevents overwhelm
- Rationale step removed (added friction without value)
- Buyer Categories serves as hub — users explore in any order
- `currentStep` field tracks progress: `intake` → `universe` → `complete`

**Flow:**
```
Onboarding → Intake (6 questions) → Buyer Categories (hub)
                                       ├── Prep Roadmap (Stage 3A)
                                       ├── Deal Structure (Stage 3B)
                                       ├── Category Deep Dive (Stage 4A)
                                       └── Decision Memo (Stage 4B)
```

---

## Deep Dive Generation

### Decision: On-Demand AI Generation for Category Deep Dives
**Date:** 2026-01-31
**Rationale:**
- Generating all deep dives upfront is expensive (3-5 categories × 4-5 AI calls each)
- Users may only explore 1-2 categories
- Lazy generation on first category click balances UX and cost

**Implementation:**
- Check for existing `CategoryDeepDive` record
- If missing, trigger AI generation for that specific category
- Store result for future visits

---

## Archetype Framework

### Decision: 5 Canonical Buyer Archetypes (Hidden from Users)
**Date:** Pre-launch design
**Rationale:**
- Acquisition logic follows predictable patterns
- Archetypes power AI reasoning without exposing framework complexity to founders
- Each archetype has signals, qualifiers, and self-reflection prompts

**Archetypes:**
1. Succession / Ownership Transition
2. Forced or Time-Bound Exit
3. Merge to Scale (most common)
4. Control / Distress with Quality
5. Strategic Capability / Asset

---

## Vercel Deployment

### Decision: Extended Function Timeouts (60s)
**Date:** 2026-01-31
**Rationale:**
- AI calls regularly exceed default 10s timeout
- Complex prompts (buyer categories, deep dives) need 30-50s
- `vercel.json` configures 60s for AI-heavy routes

**Routes with extended timeout:**
- `/api/rationale/confirm`
- `/api/universe/[categoryId]`
- `/api/intake/process`
- `/api/memo/generate`

---

## UI Framework

### Decision: shadcn/ui + Radix UI + Tailwind
**Date:** Initial commit
**Rationale:**
- shadcn/ui provides accessible, composable components
- Radix primitives handle complex interactions (dialogs, dropdowns)
- Tailwind enables rapid styling without CSS files
- Components are copied into project (not imported from package) for full control

---

## Memo Content Architecture

### Decision: "Punchy" Mentor-Style Content over Corporate Templates
**Date:** 2026-01-31
**Rationale:**
- Generic M&A consulting language ("positioned for acquisition by buyers seeking...") feels impersonal
- Founders want direct, actionable insights, not corporate boilerplate
- Content should read like advice from a wise mentor, not a consulting deck

**Implementation:**
- Removed generic "Positioning Guidance" and "Process Considerations" sections
- Added "The Bottom Line" section with specific, actionable insights
- Executive summary built from actual intake data (revenue, constraints, buyer fit)
- Constraint reframed as "what strategic acquirers solve"

**Key functions:**
- `buildPunchyExecutiveSummary()` - Builds from intake, not templates
- `buildBottomLine()` - Direct advice based on fit scores, timeline, energy level
- `buildWhatWeDoFallback()` - Extracts from business model intake

---

## PDF Memo Design

### Decision: 5-Page PDF Structure with Dark Branded Cover
**Date:** 2026-01-31
**Rationale:**
- Memo is the final deliverable, should be board-ready
- Non-clickable format for PDF export (buyer universe cards were breaking)
- Professional branding increases perceived value

**Structure:**
1. Cover Page (dark, ExitClarity branding, executive summary)
2. Acquisition Thesis (What We Do, Why It Matters, Constraint/Opportunity)
3. Value Drivers (Core Value Drivers, Market Context)
4. Buyer Universe (category cards with fit scores)
5. The Bottom Line (key insights, next steps)

**CSS approach:**
- `pdf-page` class with `min-height: 1056px` (11" at 96dpi)
- `@media print` rules for proper page breaks
- Insight cards with left border accent for visual hierarchy

---

## Onboarding Simplification

### Decision: Remove Company Name Input, Extract from Intake
**Date:** 2026-01-31
**Rationale:**
- Company name field on onboarding page was unnecessary friction
- Name can be extracted from intake responses
- Simpler flow: one CTA button to start

**Implementation:**
- Onboarding shows 4-step visual flow (Tell Story → See Thesis → Explore Buyers → Get Memo)
- Visual preview of deliverable (mock memo card) on right side
- Single "Start Your Intake" CTA

---

## Session Expiry Handling

### Decision: Redirect to Sign-in on 401 Response
**Date:** 2026-01-31
**Rationale:**
- Users navigating back/forward could hit expired sessions
- Showing "Unauthorized" error was poor UX
- Consistent redirect to `/auth/signin` for any 401

**Implementation:**
- Added 401 status check in `app/universe/page.tsx`
- Added 401 status check in `app/universe/[categoryId]/page.tsx`
- Pattern: `if (response.status === 401) router.push("/auth/signin")`

---

## Frontend Design System

### Decision: Refined Luxury Editorial Aesthetic (Anthropic Skill Adoption)
**Date:** 2026-02-01
**Rationale:**
- Adopted Anthropic's Frontend Design Skill from the official skills library
- Generic "AI slop" aesthetics (default shadcn, system fonts) don't match premium M&A consulting positioning
- Founders trust tools that look like they're from a high-end strategy firm

**Aesthetic Direction:**
- **Tone**: Refined Luxury Editorial (McKinsey meets Monocle magazine)
- **Typography**: Playfair Display (serif) for headlines, Inter for body, JetBrains Mono for data
- **Colors**: Dark slate palette with warm amber accent
- **Motion**: Subtle staggered fade-ins, purposeful hover states

**Implementation:**
- Updated `app/globals.css` with custom design system, component classes, animations
- Updated `tailwind.config.ts` with font families, brand colors, keyframes
- Redesigned landing page with bold dark aesthetic, gradient orbs, editorial typography
- Created `/context/SKILL_FRONTEND_DESIGN.md` documenting the skill and direction

**Key Design Tokens:**
```css
--ec-slate-950: 222 47% 5%;    /* Deepest background */
--ec-slate-900: 222 47% 11%;   /* Primary dark surface */
--ec-amber-500: 38 92% 50%;    /* Primary accent (CTA) */
```

**Anti-patterns Avoided:**
- Inter/Roboto everywhere
- Purple gradients on white
- Predictable hero → features → footer layout
- Cookie-cutter components without character

---

### Decision: Design Direction Pivot to Minimalist/Authoritative
**Date:** 2026-02-01
**Rationale:**
- Initial "Refined Luxury Editorial" (dark slate, Playfair Display serif, amber accents) felt too decorative
- User feedback: "minimalist and authoritative and edgy, not dark and cool"
- M&A consulting positioning benefits from sharp, confident simplicity over luxury aesthetics

**New Direction:**
- **Tone**: Minimalist, Authoritative, Edgy
- **Reference**: Bloomberg Terminal meets The Economist
- **Typography**: Inter only (removed Playfair Display serif)
- **Colors**: Pure neutrals (white background, near-black text, gray hierarchy)
- **Shapes**: No rounded corners (--radius: 0rem)
- **Decoration**: None (no gradients, no shadows, no noise texture)

**Implementation Changes:**
- Updated `app/globals.css` with simplified neutral palette
- Updated `tailwind.config.ts` to remove display font family
- Redesigned `app/page.tsx` with white background, numbered sections, sharp black buttons
- Updated `context/SKILL_FRONTEND_DESIGN.md` with new aesthetic guidelines

**Key Visual Elements:**
- Numbered sections (01, 02, 03) for systematic feel
- Simple 1px dividers
- Black buttons without rounded corners
- Generous whitespace for authority

---

## AI Model Upgrade

### Decision: Claude Opus 4 (`claude-opus-4-20250514`)
**Date:** 2026-02-09
**Rationale:**
- Upgraded from `claude-sonnet-4-20250514` for higher quality M&A reasoning
- Opus produces more nuanced deal structure analysis and tension identification
- Max tokens increased to 6000 for Decision Memo (complex multi-category comparisons)

---

## 6-Prompt Architecture

### Decision: MASTER_PROMPT + Stage-Specific Prompts
**Date:** 2026-02-09
**Rationale:**
- Single MASTER_PROMPT defines expert M&A strategist persona shared across all AI calls
- Stage prompts focus on specific analysis tasks without repeating persona context
- Composition: `buildSystemPrompt(stagePrompt) = MASTER_PROMPT + stagePrompt`

**Stages:**
- Stage 2: Buyer category identification
- Stage 3A: Preparation roadmap
- Stage 3B: Deal structure coaching
- Stage 4A: Full category deep dive
- Stage 4B: Decision Memo (comparing 2-3 categories)

**Trade-offs:**
- Longer system prompts increase token usage
- Benefit: consistent voice and reasoning framework across all outputs

---

## Rationale Step Removal

### Decision: Skip Rationale Review, Go Directly to Buyer Categories
**Date:** 2026-02-09
**Rationale:**
- The separate "rationale review/edit" step added friction without clear value
- Founders want to see buyer analysis, not review an intermediate summary
- Flow simplified: Intake → Buyer Categories → [sub-screens] → Decision Memo
- `currentStep` now tracks: `intake` → `universe` → `complete`

---

## PDF Export with html2pdf.js

### Decision: Replace @react-pdf/renderer with html2pdf.js
**Date:** 2026-02-11
**Rationale:**
- @react-pdf/renderer requires a separate component tree duplicating the screen layout
- html2pdf.js renders the exact screen content as PDF (WYSIWYG)
- Multi-page support via canvas-per-page with `addPage/addImage` pattern
- Same visual output on screen and in exported PDF

**Implementation:**
- `.pdf-page` elements rendered on screen
- On export: add `.pdf-export-page` class (sets exact 8.5x11 dimensions)
- Each page rendered to canvas at 2x scale, then added to jsPDF document

---

## Buyer Categories as Navigation Hub

### Decision: Universe Page as Central Hub for All Analysis
**Date:** 2026-02-11
**Rationale:**
- Buyer Categories is the natural organizing principle — all analysis is per-category
- Hub pattern: categories listed with links to Prep Roadmap, Deal Structure, Decision Memo
- Removes need for a linear step-based flow after intake
- Users can explore in any order: deep dive a single category, compare in memo, or check prep status

**Navigation:**
- Top buttons: Prep Roadmap, Deal Structure
- Bottom CTA: Decision Memo
- Category cards: click for Deep Dive
- AppHeader dropdown: all screens accessible from anywhere

---

## Decision Memo with Category Selection

### Decision: User Selects 2-3 Categories Before Memo Generation
**Date:** 2026-02-11
**Rationale:**
- Decision Memo compares exit paths — comparing all 5 categories would be unfocused
- Minimum 2, maximum 3 categories keeps the memo Board-ready and actionable
- Selection UI pre-checks top categories by fit score, user can adjust
- Memo stored as JSON in `Memo.narrativeText` (backward-compatible: legacy markdown detected by JSON parse failure)

**Implementation:**
- Two-phase UI: Category Selection → Document View
- POST `/api/memo/generate` with `categoryIds[]`
- AI generates structured comparison with tradeoff matrix, tensions, recommendation

---

*Append new decisions below with date headers*
