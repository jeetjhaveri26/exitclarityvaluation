# Open Loops

> Unfinished work, known gaps, and future considerations.

---

## Technical Debt

### 1. Error Handling Gaps
**Location**: All API routes, AI service layer
**Issue**: Errors are caught and logged, but user-facing recovery is minimal
**Impact**: Users see generic errors, no retry guidance
**Fix**: Add error boundary components, toast notifications with retry actions

### 2. Type Safety for JSON Fields
**Location**: Prisma models with JSON fields (dealStructure, prepRoadmap, narrativeText, etc.)
**Issue**: JSON fields lack runtime validation — output schemas exist as plain JSON examples in `lib/schemas/` but are not used for runtime validation
**Impact**: Type assertions required, potential runtime errors
**Fix**: Add runtime validation layer using the existing schema definitions

### 3. Loading States Inconsistent
**Location**: Various page components
**Issue**: Some pages show loading skeletons, others show nothing
**Impact**: Inconsistent UX during data fetches
**Fix**: Standardize loading component pattern

### 4. No Optimistic Updates
**Location**: Intake form
**Issue**: UI waits for server response before updating
**Impact**: Perceived slowness on edits
**Fix**: Implement optimistic updates with rollback

### 5. AcquisitionRationale Model (Legacy)
**Location**: `prisma/schema.prisma`
**Issue**: Model exists but is no longer generated — Stage 1 (Rationale) was removed
**Impact**: Dead code in schema, references persist in some code paths
**Fix**: Migrate data and remove model when safe

### 6. currentStep Schema Comment
**Location**: `prisma/schema.prisma`, Company model
**Issue**: Comment lists `rationale` as a valid currentStep value but it is never set in practice
**Impact**: Misleading documentation
**Fix**: Update comment to only list `intake`, `universe`, `complete`

---

## Feature Gaps

### 1. Progress Persistence
**Status**: currentStep tracks high-level progress
**Gap**: No granular progress within intake (which questions answered)
**Priority**: Low

### 2. Revisit/Update Flow
**Status**: Users can view memo but no explicit "update" flow
**Gap**: After initial generation, how do users refresh analysis?
**Priority**: Medium
**Notes**: Consider "Refresh Analysis" button that re-runs AI with updated intake

### 3. Collaboration Features
**Status**: Not implemented (explicitly out of v1 scope)
**Gap**: Single user only, no sharing
**Priority**: Post-v1

---

## AI/Prompt Improvements

### 1. Content Specificity
**Current**: AI-generated sections sometimes default to generic patterns
**Gap**: Core Value Drivers and Market Context could be more tailored
**Priority**: Medium
**Notes**: Prompt architecture is solid (master + stage prompts + schemas) but output quality varies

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

### 2. Rate Limiting
**Status**: None implemented
**Gap**: AI endpoints could be abused
**Priority**: Medium for production

### 3. Database Connection Pooling
**Status**: Prisma handles connection management
**Gap**: May need explicit pooling for high concurrency
**Priority**: Low until traffic increases

---

## Questions to Resolve

1. **Should users be able to regenerate buyer categories?** Currently no "redo" option once generated. Would need to handle existing deep dives.

2. **What happens to old data when re-running analysis?** Currently `/api/intake/process` clears all downstream data before regenerating. Should we version/archive?

3. **Should memo include timestamps?** Currently doesn't track "as of" date. Buyers may ask when analysis was done.

4. **How to handle company name changes?** Currently name is captured in intake Step 1. What if user needs to update post-analysis?
