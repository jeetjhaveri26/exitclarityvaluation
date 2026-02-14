# Glossary

> Domain-specific terms and their meanings in the ExitClarity context.

---

## M&A Terms

### Acquirer / Buyer
The company or entity looking to purchase another company. ExitClarity focuses on helping founders understand how different buyer types evaluate their business.

### Acquisition Thesis
A specific narrative explaining why a particular buyer type would acquire the company. Format: "Company X would buy you to achieve Y, by leveraging Z about your business."

### Build vs. Buy
The economic decision an acquirer makes: should they build a capability internally or acquire it? Key factors:
- Time to market
- Internal talent availability
- Opportunity cost
- Integration complexity

### Buyer Category
A segment of potential acquirers grouped by their strategic motivation. Examples:
- Strategic Acquirers (industry incumbents)
- PE Rollup Platforms (private equity consolidators)
- Platform Players (tech infrastructure companies)

### Deal Structure
The terms of an acquisition, including:
- Cash vs. equity split
- Earnout provisions
- Employment/retention requirements
- Escrow and holdback terms

### Diligence (Due Diligence)
The investigation process where a buyer examines the target company's financials, operations, legal status, and risks before completing an acquisition.

### Earnout
Contingent payments made to sellers after closing, typically tied to achieving specific performance milestones (revenue targets, retention metrics, etc.).

### Fit Score
A 0-100 rating indicating how well a company matches a particular buyer category. Used to prioritize which buyer types to pursue.
- **80+**: Strategic inevitability
- **65-80**: Strong logic, requires timing alignment
- **50-65**: Speculative, requires education

### Internal Champion
A person inside the acquiring company who advocates for the deal. Must have budget authority and career incentive to push the acquisition through.

### Strategic Adjacency
How close the target company's market/product is to the acquirer's existing business. Closer adjacency typically means easier integration and clearer strategic rationale.

---

## ExitClarity-Specific Terms

### Archetype
One of 5 canonical patterns describing why companies get acquired:
1. **Succession** — Owner seeks liquidity
2. **Forced Exit** — External timeline pressure
3. **Merge to Scale** — Buyer unlocks constraints
4. **Control/Distress** — Core works, context broken
5. **Strategic Asset** — Buyer wants IP/talent/defense

### Buyer Universe
The complete map of potential acquirer categories for a specific company. Typically 3-5 categories with fit scores, strengths, gaps, and example buyers.

### Category Deep Dive (Stage 4A)
Detailed analysis of a specific buyer category, generated on-demand. Includes:
- Buyer thesis (why they'd acquire)
- Deal structures (cash/equity split, earnout norms, employment terms)
- Tensions (ranked conflicts between founder preferences and market reality)
- Leverage assessment (what you have, what's against, what to build)
- Example buyers with rationale
- Mentor advice
- Preparation roadmap

### currentStep
Flow progress tracker stored on Company record:
- `intake` — Answering questions
- `universe` — Exploring buyer categories and sub-screens
- `complete` — Decision Memo generated

### Founder Context
Personal situation information that affects deal dynamics:
- Energy level (burned out vs. energized)
- Time horizon (6 months vs. 2 years)
- Deal breakers (what would make them walk away)
- Deal preferences (cash vs. equity comfort)

### Intake
The 9 intake fields (4 quick-facts + 5 long-form) that capture a founder's business reality. All subsequent analysis flows from these responses.

### Decision Memo (Stage 4B)
The final deliverable: a board-ready comparison document. User selects 2-3 buyer categories to compare. Contains:
- Executive summary
- Comparison table (category, fit, structure, timeline, strength, risk)
- Per-category tradeoff analysis (fit & likelihood, speed & structure, what you give up)
- Tradeoff matrix ("if you prioritize X, choose Y")
- Key tensions to resolve
- Recommendation with rationale
- Next steps

### Prep Roadmap
Actionable preparation steps for a specific buyer category. Each action includes:
- What to build (specific deliverable)
- Why it matters (buyer psychology)
- Mentor tip (tactical advice)

### Qualifier
A specific condition that strengthens a buyer archetype match. Each archetype has 10-15 qualifiers that signal fit.

### Rationale
The "why would anyone buy you?" narrative generated from intake responses. Serves as the foundation for all subsequent buyer analysis.

### Tension
A conflict between what the founder wants and what the market/buyer expects. Each tension has:
- Statement (what the conflict is)
- Why it matters (impact on deal)
- Options (possible resolutions)
- Rank (priority order)
- Severity (high/medium/low)

### Leverage
The founder's negotiating position relative to a buyer category:
- **Have**: Leverage points the founder already holds (e.g., multiple interested buyers)
- **Against**: Factors working against the founder (e.g., single revenue dependency)
- **Can Build**: Leverage that can be developed before negotiations (e.g., new strategic partnerships)

### Stage (AI Prompt Stage)
One of 6 stages in the AI prompt architecture:
- **Stage 2**: Buyer category identification (from intake data)
- **Stage 3A**: Preparation roadmap (per-category prep actions)
- **Stage 3B**: Deal structure coaching (terms, tensions, leverage)
- **Stage 4A**: Category deep dive (full analysis for single category)
- **Stage 4B**: Decision Memo (board-ready comparison of 2-3 categories)

### PDF Document Pattern
The consistent layout used across all deliverable screens. Structure:
- Dark cover page (company branding, document title)
- Content pages with sections, cards, and tables
- Footer on each page
- Export via html2pdf.js (canvas-based rendering)

---

## Technical Terms

### Prisma Upsert
Database operation that creates a record if it doesn't exist, or updates it if it does. Used heavily for IntakeResponse saves.

### Magic Link
Passwordless authentication where users receive an email with a unique, time-limited login link.

### RSC (React Server Components)
Components that render on the server, reducing client-side JavaScript. Most page layouts use RSC with "use client" directives for interactive elements.

### shadcn/ui
Component library built on Radix UI primitives. Components are copied into the project (not imported) for full customization control.

---

### html2pdf.js
Client-side PDF export library. Renders DOM elements to canvas via html2canvas, then assembles pages into a PDF via jsPDF. Used for all document screen exports.

### MASTER_PROMPT
The shared AI system prompt that defines the expert M&A strategist persona. Combined with Stage-specific prompts via `buildSystemPrompt()`.

---

*Last updated: 2026-02-11*
