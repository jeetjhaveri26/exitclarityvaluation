# Project Status

> Current state of the project, what's working, and recent changes.

---

## Overall Status: **MVP Complete**

The core ExitClarity flow is implemented and functional:
- Email magic link authentication
- 6-question intake with auto-save
- AI-generated acquisition rationale
- Buyer universe with 3-5 categories
- Category deep dives with prep roadmaps
- Memo generation with narrative

---

## Feature Status

| Feature | Status | Notes |
|---------|--------|-------|
| Email Auth (Magic Link) | Complete | Resend HTTP API, dev mode with credentials |
| Company Onboarding | Complete | Name, sector, stage capture |
| Intake Form | Complete | 6 questions, auto-save on blur |
| AI Rationale Generation | Complete | Claude-powered, editable output |
| Buyer Universe | Complete | 3-5 categories with fit scores |
| Category Deep Dive | Complete | On-demand generation, cached |
| Prep Roadmap | Complete | 5-6 actions with mentor tips |
| Deal Structure Coaching | Complete | Tensions with founder preferences |
| Memo Generation | Complete | Narrative + buyer map + guidance |
| PDF Export | Partial | react-pdf/renderer integrated |
| 5 Archetypes Framework | Complete | Hidden from users, powers AI reasoning |

---

## Recent Changes (2026-01-31)

### Committed
1. Increased Vercel function timeout to 60s for AI routes
2. Fixed magic link auth with Resend HTTP API
3. Improved intake UX (blur-based auto-save)
4. Added AI-powered M&A intelligence generation
5. Enhanced archetype selection UI with signals

### Session Work (Uncommitted)

**Memo Redesign:**
- Complete PDF-ready memo with 5-page structure
- Removed clickable elements (buyer universe was breaking in PDF)
- Added "The Bottom Line" section with direct advice
- Removed generic "Positioning Guidance" and "Process Considerations"
- New functions: `buildPunchyExecutiveSummary()`, `buildBottomLine()`, `buildWhatWeDoFallback()`

**Onboarding Simplification:**
- Removed company name input field
- Added 4-step visual flow with numbers/labels
- Added mock memo preview on right side
- Single "Start Your Intake" CTA

**AI Content Quality:**
- Intelligent fallbacks that never show "AI not available" to users
- `buildCoreValueDriversText()` and `buildMarketContextText()` extract from intake
- Fixed generic text in deal structure coaching

**Bug Fixes:**
- Added 401 redirect handling in universe pages
- Fixed TypeScript errors (missing function parameters, regex flags)
- Fixed PDF cover page content cutoff (`min-height: 400px`)

**New Files:**
- `scripts/reset-company-data.ts` - Database cleanup script
- `components/ui/badge.tsx` - Badge component
- `context/` directory - Project knowledge base (7 files)

---

## Recent Changes (2026-02-01)

### Frontend Design System Overhaul

**Adopted Anthropic Frontend Design Skill:**
- Initial implementation: "Refined Luxury Editorial" (dark slate, amber accents, Playfair Display)
- **PIVOTED** to "Minimalist, Authoritative, Edgy" based on user feedback
- Created `/context/SKILL_FRONTEND_DESIGN.md` documenting the design skill

**Current Design Direction: Minimalist/Authoritative**
- Reference: Bloomberg Terminal meets The Economist
- White backgrounds, near-black typography
- No rounded corners, no gradients, no decoration
- Sharp, confident simplicity

**Typography:**
- Inter (sans-serif) for all text - clean, confident, no decoration
- JetBrains Mono for metrics/data
- Removed Playfair Display serif

**Color Palette:**
- Pure white background
- Near-black (#171717) for text and primary actions
- Neutral grays for hierarchy
- Semantic colors only for fit scores (emerald/blue/gray)
- No accent colors (removed amber)

**Updated Files:**
- `app/globals.css` - Simplified design system, neutral palette, sharp components
- `app/page.tsx` - Minimalist landing page with numbered sections, black buttons
- `tailwind.config.ts` - Simplified font families, removed amber colors, removed display font

**Custom CSS Components:**
- `.ec-card` - Sharp card style (no rounded corners)
- `.ec-btn-primary` - Solid black button
- `.ec-btn-secondary` - Outline button
- `.ec-badge-strong/good/exploratory` - Fit score badges (minimal)
- `.ec-section-label` - Uppercase tracking labels
- `.ec-insight-card` - Left-border accent cards
- `.ec-divider` - Simple 1px lines

**Animations:**
- `animate-fade-in` - Basic fade (faster: 0.4s)
- `animate-fade-in-up` - Fade with upward motion (0.5s)
- `animate-delay-100` through `500` - Staggered timing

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

*Last updated: 2026-02-01*
