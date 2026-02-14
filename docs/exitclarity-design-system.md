# Exit Clarity — Frozen Design System Spec

> **For Claude Code: Read this fully before making ANY UI changes.**
> 
> A visual reference HTML file (`exitclarity-design-reference.html`) accompanies this spec.
> Open it in a browser to see the exact approved look. Match it precisely.

---

## Aesthetic Direction

Refined, restrained, professional. Think: a clean financial document, not a SaaS dashboard.
Muted palette, generous whitespace, minimal color. Authoritative without being heavy.

**One rule:** When in doubt, do less.

---

## Typography

**All sans-serif. No serif fonts anywhere in the app.**

- **Primary font:** `'DM Sans', sans-serif` — load from Google Fonts
- **Monospace (numbers/scores only):** `'JetBrains Mono', monospace`

| Element | Size | Weight | Color | Font |
|---|---|---|---|---|
| Page/company title | 1.5rem (24px) | 700 | --text-primary | DM Sans |
| Section header | 0.9375rem (15px) | 600 | --text-primary | DM Sans |
| Body/card text | 0.875rem (14px) | 500 | --text-primary | DM Sans |
| Secondary text | 0.8125rem (13px) | 500 | --text-secondary | DM Sans |
| Captions/metadata | 0.6875rem (11px) | 500 | --text-muted | DM Sans |
| Tags/badges | 0.6875rem (11px) | 500 | --text-muted | DM Sans |
| Fit scores | 0.875rem (14px) | 500 | varies by range | JetBrains Mono |
| Nav items | 0.8125rem (13px) | 500 (600 active) | varies | DM Sans |
| Logo | 1rem (16px) | 700 | --text-primary | DM Sans |

Letter-spacing on titles: `-0.03em`
Line-height body: `1.6`
Line-height headings: `1.4`

---

## Color Palette

```css
:root {
  /* Backgrounds */
  --bg: #FAFAFA;              /* page background */
  --surface: #FFFFFF;          /* cards, elevated surfaces */
  --muted: #F4F4F3;           /* secondary surfaces, tags, output cards */

  /* Text */
  --text-primary: #18181B;     /* headings, primary content */
  --text-secondary: #52525B;   /* body text, descriptions */
  --text-muted: #A1A1AA;       /* captions, metadata, inactive nav */

  /* Borders */
  --border: #E4E4E7;           /* card borders, nav border */
  --border-subtle: #F0F0F0;    /* section dividers */

  /* Accents — used SPARINGLY */
  --sage: #4D7C5B;             /* positive signals: high fit scores, completed states, left borders */
  --sage-subtle: rgba(77, 124, 91, 0.06);  /* score badge background for high scores */
  --amber: #A18343;            /* medium signals: mid-range fit scores */
  --amber-subtle: rgba(161, 131, 67, 0.06); /* score badge background for mid scores */
  --stone-warm: #78716C;       /* contextual links, subtle CTAs */
}
```

### Color Rules
- NO bright blues, purples, reds, or saturated colors anywhere
- Green (sage) appears ONLY on: fit score badges (75+), left borders on completed cards, completion indicators
- Amber appears ONLY on: fit score badges (60-74)
- Low scores (<60): use --muted background with --text-muted text
- Primary actions: dark buttons (--text-primary bg, white text)
- Everything else: monochrome using the text/border scale above
- Maximum 2 accent colors visible on any single page

---

## Spacing

- **Page max-width:** `740px`, centered (`max-w-[740px] mx-auto`)
- **Page padding:** `2.5rem` top, `1.5rem` horizontal, `5rem` bottom
- **Between major sections:** `2.75rem`
- **Section header to content:** `0.875rem`
- **Between cards in a list:** `0.5rem` gap
- **Card internal padding:** `0.875rem 1rem`
- **Output grid gap:** `0.5rem`
- **Section divider margin-bottom:** `2.75rem`

**Rule:** Content lives in a focused reading column. Never full-bleed. The nav bar is full-width, everything below it is constrained.

---

## Component Patterns

### Nav Bar
- Full-width, `56px` height, white background, bottom border
- Three zones: logo (left), nav items (centered), company selector + email (right)
- Nav items: pill-shaped hover/active states with --muted background
- Active item: font-weight 600, --muted background
- Inactive items: --text-muted, darken on hover

### Buyer Category Cards
```
┌─────────────────────────────────────────────────┐
│ [Score]  Category Name Text                 Action│
└─────────────────────────────────────────────────┘
```
- White background, 1px --border, 8px border-radius
- Score badge: 38x38px, 6px radius, JetBrains Mono, color-coded background
- Cards with completed deep dives: 3px left border in --sage
- Hover: border darkens slightly, very subtle shadow (`0 1px 4px rgba(0,0,0,0.03)`)
- Actions: "Deep Dive ✓" or "Explore →" in --text-muted, 0.75rem

### Output Cards
```
┌──────────────────────┐  ┌──────────────────────┐
│ [icon] Name          │  │ [icon] Name          │
│        Meta          │  │        Meta          │
└──────────────────────┘  └──────────────────────┘
```
- 2-column grid
- --muted background (NOT white), no border, 8px radius
- Icon box: 32x32px, white background, 6px radius
- Hover: slightly darker background
- Text truncates with ellipsis if too long

### Tags/Badges
- --muted background, 4px radius, 0.6875rem text, --text-muted color
- Used for metadata like "SaaS", "Early Stage"

### Section Headers
- Title (0.9375rem, weight 600) with optional count in --text-muted
- Optional right-aligned link ("View All →") in --text-muted

### Section Dividers
- 1px line in --border-subtle
- Used between major sections (e.g., between Buyer Categories and Outputs)

### Buttons
- **Primary:** --text-primary background, white text, 8px radius. ONE per page max.
- **Ghost/secondary:** no background, --text-muted text, darken on hover
- **Text links:** --text-muted or --stone-warm, underline on hover only

### Contextual CTAs
- Centered text below content sections
- --text-muted for context, --stone-warm for the link
- Underline appears on hover
- Only shown when contextually relevant (e.g., unexplored categories exist)

---

## Icons

- Use Lucide icons (already in stack via shadcn)
- Stroke width: 1.5 (not default 2)
- Size: 16px inline, 20px in cards
- Color: match surrounding text color

For output type indicators, use emoji in icon boxes:
- 📄 Deep Dives
- 📋 Prep Roadmap
- ⚖️ Deal Structures
- 📊 Decision Memo

---

## Hover & Transition

- Card hover: `transition: all 0.2s` — border darkens, micro shadow appears
- Button/link hover: `transition: color 0.15s`
- Output card hover: `transition: background 0.15s`
- NO transforms, scales, slides, bounces, or attention-seeking animations
- NO page transition animations

---

## Application Across Pages

Apply this design system to EVERY page. Specifically:

### Dashboard
- Matches the reference HTML exactly

### Universe (/universe)
- Buyer category cards use the same card pattern as dashboard (score + name + action)
- Can be slightly larger/more detailed here since this is the primary exploration page
- "Ready to plan or compare?" section: use ghost buttons, keep it lightweight

### Deep Dive (/universe/[id])
- Content blocks (What They'd Value, What They'd Probe, Sample Buyers):
  - Use --surface cards with 1px --border
  - For positive/negative differentiation: use subtle left border color (3px --sage for positive, 3px --amber for caution) instead of full background color fills
  - No green/yellow full-background cards. Muted approach only.
- "Now What?" section: --muted background cards, same pattern as output cards
- PDF download button: primary button style (dark)

### Prep / Deal Structure / Memo
- Tab sub-navigation: text tabs with 2px bottom border on active tab
- Content follows standard typography and spacing rules
- Tables/comparison views: use --muted for alternating rows if needed

### Intake Form
- Don't restructure the form or step tracker
- Apply typography updates (DM Sans) and color updates for consistency
- Form inputs should use --border for borders, --surface for backgrounds

---

## What NOT to Do

- No serif fonts anywhere
- No bright/saturated accent colors
- No heavy shadows (max: `0 1px 4px rgba(0,0,0,0.03)`)
- No rounded-full on anything except small indicator dots
- No gradient backgrounds
- No decorative patterns or textures
- No cards with full-color backgrounds (green cards, yellow cards, blue cards)
- No more than 2 accent colors visible on any single screen
- No Inter, Roboto, Arial, or system-ui fonts
- No default shadcn blue/slate color scheme
