# Frontend Design Skill

> Anthropic Skills Library implementation for ExitClarity

---

## Skill Definition

This skill guides creation of distinctive, production-grade frontend interfaces that avoid generic "AI slop" aesthetics. Implement real working code with exceptional attention to aesthetic details and creative choices.

---

## Design Thinking Framework

Before coding, understand the context and commit to a BOLD aesthetic direction:

1. **Purpose**: What problem does this interface solve? Who uses it?
2. **Tone**: Pick an extreme - brutally minimal, maximalist, retro-futuristic, luxury/refined, editorial/magazine, etc.
3. **Constraints**: Technical requirements (framework, performance, accessibility)
4. **Differentiation**: What makes this UNFORGETTABLE? What's the one thing someone will remember?

**CRITICAL**: Choose a clear conceptual direction and execute it with precision. Bold maximalism and refined minimalism both work - the key is intentionality, not intensity.

---

## ExitClarity Aesthetic Direction

### Purpose
M&A narrative copilot for founders preparing for acquisition. Users are startup founders and operators thinking strategically about exit.

### Tone: **Minimalist, Authoritative, Edgy**
- Sharp editorial clarity with zero decoration
- Think: Bloomberg Terminal meets The Economist
- White/neutral backgrounds, confident black typography
- No rounded corners, no gradients, no ornament
- Information density with clarity
- Every element earns its place

### What Makes It Unforgettable
- The stark contrast and uncompromising simplicity
- Numbered sections (01, 02, 03) feel systematic and deliberate
- Black buttons with no frills convey confidence
- The "mentor voice" in content feels like straight talk from an expert

### Design Tokens
```css
/* Primary palette - Pure neutrals */
--background: 0 0% 100%;       /* White */
--foreground: 0 0% 9%;         /* Near-black (#171717) */
--muted: 0 0% 96%;             /* Light gray */
--muted-foreground: 0 0% 45%;  /* Medium gray */
--border: 0 0% 90%;            /* Subtle borders */
--radius: 0rem;                /* No rounded corners */

/* Semantic - Minimal differentiation */
--ec-success: #10b981;         /* Fit score 80+ */
--ec-info: #3b82f6;            /* Fit score 60-79 */
--ec-neutral: #737373;         /* Fit score <60 */
```

---

## Frontend Aesthetics Guidelines

### Typography
- **Headlines**: Inter Bold - clean, confident, no decoration
- **Body**: Inter Regular - readable, professional
- **Monospace**: JetBrains Mono for metrics and data

**Avoid**: Serif fonts, decorative fonts, thin weights

### Color & Theme
- White primary aesthetic (pure, clean)
- Black for primary actions and emphasis
- Neutral grays for hierarchy
- Minimal color - only semantic meaning (success/info badges)
- High contrast, no ambiguity

### Motion
- Minimal, purposeful animations
- Fast transitions (150-200ms)
- Subtle fade-in on page load
- No decorative motion

### Spatial Composition
- Generous whitespace creates authority
- Clear visual hierarchy through weight and size
- Simple dividers (1px lines)
- Consistent spacing scale (4px base)

### Visual Details
- No gradients
- No shadows (or extremely subtle)
- Sharp edges, no rounded corners
- Clean 1px borders where needed
- No texture, no grain, no noise

---

## Anti-Patterns to Avoid

NEVER use:
- ❌ Decorative elements without function
- ❌ Rounded corners (radius: 0)
- ❌ Colorful gradients
- ❌ Drop shadows
- ❌ Serif fonts in headlines
- ❌ Warm accent colors (amber, orange)
- ❌ Dark mode (keep it white/light)
- ❌ Excessive animation
- ❌ Icons where text works

---

## Implementation Notes

### Match Complexity to Vision
- Minimalism is about removing, not adding
- Every element must justify its existence
- Authority comes from confidence, not decoration
- White space is an active design choice

### Production-Grade Code
- Use semantic HTML
- Ensure accessibility (contrast ratios, focus states)
- Responsive design (mobile-first approach)
- Performance-conscious (no blocking resources)

---

*Skill adopted from Anthropic Skills Library, 2026-02-01*
*Direction updated: Minimalist/Authoritative/Edgy (replacing Refined Luxury Editorial)*
