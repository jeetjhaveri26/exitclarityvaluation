# Open Loops

> Unfinished work, known gaps, and future considerations.

---

## Active Work

### Uncommitted Changes (2026-02-11 Session)
Major UI wiring work ready for review and commit:
- **7-phase UI wiring**: All AI outputs now displayed on dedicated frontend screens
- **New screens**: `/prep` (Stage 3A), `/deal-structure` (Stage 3B), rebuilt `/memo` (Stage 4B)
- **Rebuilt screens**: `/universe/[categoryId]` deep dive as PDF document, `/memo` as Decision Memo with category selection
- **Navigation overhaul**: Buyer Categories as hub, AppHeader with all screen links, Dashboard quick links
- **AI additions**: `buildDecisionMemoPrompt()`, `generateDecisionMemoWithAI()` for Stage 4B
- **PDF export**: html2pdf.js on all document screens (prep, deal-structure, deep dive, memo)

---

## Technical Debt

### 1. Error Handling Gaps
**Location**: All API routes, AI service layer
**Issue**: Errors are caught and logged, but user-facing recovery is minimal
**Impact**: Users see generic errors, no retry guidance
**Fix**: Add error boundary components, toast notifications with retry actions

### 2. Type Safety for JSON Fields
**Location**: Prisma models with JSON fields
**Issue**: JSON fields lack runtime validation
**Impact**: Type assertions required, potential runtime errors
**Fix**: Add Zod schemas for JSON field validation

### 3. Loading States Inconsistent
**Location**: Various page components
**Issue**: Some pages show loading skeletons, others show nothing
**Impact**: Inconsistent UX during data fetches
**Fix**: Standardize loading component pattern

### 4. No Optimistic Updates
**Location**: Intake form, rationale editing
**Issue**: UI waits for server response before updating
**Impact**: Perceived slowness on edits
**Fix**: Implement optimistic updates with rollback

---

## Feature Gaps

### 1. Memo PDF Styling
**Status**: ✅ RESOLVED (2026-02-11)
**Resolution**: Decision Memo with 4-page PDF structure, dark cover, comparison tables, tradeoff matrix. All screens (Prep, Deal Structure, Deep Dive, Memo) now use consistent PDF document pattern with html2pdf.js export.

### 2. Progress Persistence
**Status**: currentStep tracks high-level progress
**Gap**: No granular progress within intake (which questions answered)
**Priority**: Low
**Notes**: Could add intake progress indicator

### 3. Revisit/Update Flow
**Status**: Users can view memo but no explicit "update" flow
**Gap**: After initial generation, how do users refresh analysis?
**Priority**: Medium
**Notes**: Consider "Refresh Analysis" button that re-runs AI

### 4. Collaboration Features
**Status**: Not implemented (explicitly out of v1 scope)
**Gap**: Single user only, no sharing
**Priority**: Post-v1
**Notes**: Would require role-based access, sharing links

### 5. Multiple Companies
**Status**: Schema is 1:1 (User → Company)
**Gap**: Power users may want multiple companies
**Priority**: Post-v1
**Notes**: Schema change to 1:many

---

## AI/Prompt Improvements

### 1. Content "Punchiness"
**Current**: Improved with `buildPunchyExecutiveSummary()` and `buildBottomLine()`
**Gap**: AI-generated sections (Core Value Drivers, Market Context) could be more specific
**Priority**: Medium
**Notes**: Prompts in `lib/ai-prompts.ts` are well-structured but outputs sometimes generic

### 2. Sector-Specific Intelligence
**Current**: AI reasons from first principles each time
**Gap**: Some sectors have well-known buyer patterns (e.g., insurance, fintech)
**Consideration**: Could add sector-specific prompt augmentation

### 3. Example Buyer Accuracy
**Current**: AI generates example buyers with reasoning
**Gap**: Some examples may be outdated or inaccurate
**Consideration**: Add disclaimer or allow user editing

### 4. Streaming Responses
**Current**: Full response returned after generation completes
**Gap**: Long wait with no feedback
**Priority**: Medium
**Notes**: Anthropic SDK supports streaming, would improve UX

---

## Infrastructure

### 1. Monitoring/Observability
**Status**: Console logging only
**Gap**: No structured logging, no error tracking service
**Priority**: Medium for production
**Notes**: Consider Sentry, LogRocket, or similar

### 2. Rate Limiting
**Status**: None implemented
**Gap**: AI endpoints could be abused
**Priority**: Medium for production
**Notes**: Vercel has built-in rate limiting options

### 3. Database Connection Pooling
**Status**: Prisma handles connection management
**Gap**: May need explicit pooling for high concurrency
**Priority**: Low until traffic increases
**Notes**: PgBouncer or Prisma Accelerate

---

## Questions to Resolve

1. **Should users be able to regenerate buyer categories?**
   - Currently no "redo" option once generated
   - Would need to handle existing deep dives

2. **What happens to old data when re-running analysis?**
   - Currently would overwrite
   - Should we version/archive?

3. **Should memo include timestamps?**
   - Currently doesn't track "as of" date
   - Buyers may ask when analysis was done

4. **How to handle company name changes?**
   - Currently name is editable in onboarding only
   - What if user needs to update post-analysis?

---

*Last updated: 2026-02-11*
*Add new items with timestamps when discovered*
