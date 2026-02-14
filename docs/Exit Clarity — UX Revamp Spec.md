# Exit Clarity — UX Revamp Spec

> For Claude Code implementation. Execute in the order listed.
> 

---

## Context

Exit Clarity's navigation is broken in ways that hide the app's most valuable outputs. The deep dive (`/universe/[id]`) feels like the final destination when it's actually a waypoint. The consolidated Prep Roadmap, Deal Structures, and Decision Memo — which are where founders get actionable plans and decisions — are poorly discoverable.

**Design north star:** Every screen answers "what do I do next?" without the founder having to think.

**Value hierarchy the UX must communicate:**

- Deep Dive = understanding (per category)
- Prep Roadmap = your plan (consolidated across categories)
- Deal Structures = your leverage (consolidated across categories)
- Decision Memo = your decision (comparison + board-ready output)

Each step up is more actionable than the last. The UX should make that escalation feel natural.

---

## Constraints

- Don't break working features
- No schema changes
- Demo-ready urgency
- No persistent progress stepper/sidebar (conflicts with intake form's existing step tracker)

---

## Fix 1: Unify Headers

**Problem:** Two header components exist — `DashboardHeader` (used on `/dashboard` only) and `AppHeader` (used everywhere else). Dashboard has stripped-down nav (only "Edit Intake" and "Sign Out"). This makes the dashboard a navigation dead zone.

**Fix:**

1. Replace `DashboardHeader` with `AppHeader` on the dashboard page
2. Retire `DashboardHeader` component entirely
3. Ensure `AppHeader` nav includes ALL of the following as top-level items (not buried in a dropdown submenu):
    - Dashboard
    - Buyers (links to `/universe`)
    - Prep Roadmap (links to `/prep`)
    - Deal Structures (links to `/deal-structure`)
    - Decision Memo (links to `/memo`)
4. Keep admin link where it is (can stay in a dropdown/secondary position)
5. Active page should be visually indicated in the nav (bold, underline, highlight — whatever matches existing style)

**Nav item visibility rules:**

- Dashboard and Buyers: always visible once authenticated
- Prep Roadmap, Deal Structures, Decision Memo: visible once buyer categories have been generated (i.e., intake is processed and `/universe` has content). Do NOT gate these behind deep dive completion — the pages themselves handle empty states.
- If a nav item links to a page the user can't use yet (no intake done), grey it out with a tooltip like "Complete intake first" rather than hiding it entirely. Founder should always see the full journey ahead of them.

---

## Fix 2: Deep Dive "Now What?" Section

**Problem:** `/universe/[id]` (the deep dive page) feels like the final destination. Users download the PDF and think they're done. They don't discover Prep, Deal Structure, or Memo.

**Fix:** Add a "Now What?" section at the bottom of the deep dive page, BELOW the existing PDF download button. Do not remove or deprioritize the PDF download — it stays prominent.

**Section structure:**

```
───────────────────────────────────
  You've explored [Category Name].
  Here's what you can do next:
───────────────────────────────────

  [ Prepare for this buyer ]     [ Understand the deal ]     [ Explore another buyer ]
   See what to work on before     See how a deal with this     Go back to all buyer
   approaching this type of       type of buyer could be       categories and explore
   buyer.                         structured.                  another one.
   → /prep                        → /deal-structure            → /universe

  [ Compare & Decide ]
   Put your buyer categories side by side
   and generate a decision memo.
   → /memo
```

**Design notes:**

- Use card-style layout consistent with existing UI (shadcn cards)
- "Compare & Decide" can be slightly less prominent than the top three (secondary styling or full-width below the three cards) — it's not the immediate next action from a single deep dive, but it should be visible
- All four CTAs are always visible. No gating based on number of deep dives completed.
- Category name in the header should be dynamic (pull from the current deep dive's buyer category name)

---

## Fix 3: Universe Page Forward Navigation

**Problem:** `/universe` (buyer category cards) focuses on drilling into individual categories but doesn't surface the consolidated views as actions.

**Fix:** Add a section below (or above) the category cards on the Universe page that surfaces the consolidated tools.

**Section structure:**

```
───────────────────────────────────
  Ready to plan or compare?
───────────────────────────────────

  [ Prep Roadmap ]               [ Deal Structures ]          [ Decision Memo ]
   See all prep items across      Compare how deals could      Put it all together
   every buyer category,          be structured across         into a board-ready
   sorted by priority.            buyer types.                 comparison.
   → /prep                        → /deal-structure            → /memo
```

**Placement:** Below the buyer category cards grid. This section should be visible without scrolling past the cards if possible (consider a sticky footer bar as an alternative if the cards push it too far down).

**Design notes:**

- Less visually heavy than the category cards themselves — these are navigation aids, not primary content
- Always visible once buyer categories exist. No gating.

---

## Fix 4: Cross-Links Between Prep, Deal Structure, and Memo

**Problem:** Prep links to Universe and Deal Structure. Deal Structure links to Universe and Prep. Neither links to Memo. Memo only links back to Universe. These three pages are a natural cluster but don't cross-reference each other well.

**Fix:** Add a simple tab-style or breadcrumb-style sub-navigation at the top of all three pages:

```
[ Prep Roadmap ]  [ Deal Structures ]  [ Decision Memo ]
```

Active page is highlighted. Other two are clickable links. This groups them visually as "the planning and decision stage" and lets founders move fluidly between them.

This should sit below the main AppHeader and above the page content. Keep it minimal — just text links with active state styling, or pill-style tabs.

---

## Fix 5: Middleware Fixes

**Problem:** `/prep`, `/deal-structure`, and `/admin/*` routes are not in the middleware matcher. No server-side auth protection.

**Fix:**

1. Add `/prep` to the middleware matcher with the same auth + company check as `/universe`
2. Add `/deal-structure` to the middleware matcher with the same auth + company check as `/universe`
3. Add `/admin`, `/admin/database`, `/admin/prompts`, `/admin/testing` to the middleware matcher
4. For admin routes, add a role/permission check. At minimum, check for a specific admin email or user flag. If no role system exists yet, hardcode allowed email addresses as a stopgap (add a TODO comment for proper role-based access later).

---

## Implementation Order

Execute in this exact sequence:

1. **Fix 1 (Unify Headers)** — structural foundation, affects every page
2. **Fix 5 (Middleware)** — quick win, prevents security issues during demo
3. **Fix 2 (Deep Dive "Now What?")** — highest UX impact, reframes the app's value hierarchy
4. **Fix 3 (Universe Forward Nav)** — reinforces the forward path
5. **Fix 4 (Cross-Links)** — polish, makes the planning stage feel cohesive

Fixes 1 and 5 are foundational. Fixes 2, 3, and 4 are the UX layer that changes how the app *feels*.

---

## What NOT to Do

- Don't add a persistent progress stepper or sidebar progress bar (conflicts with intake form's existing step tracker)
- Don't hard-gate any page behind arbitrary completion thresholds (e.g., "must complete 2 deep dives before seeing Memo")
- Don't change the intake form's existing step tracker
- Don't change the database schema
- Don't remove or deprioritize the PDF download on the deep dive page
- Don't hide nav items entirely — grey them out with context if the user hasn't reached that stage yet