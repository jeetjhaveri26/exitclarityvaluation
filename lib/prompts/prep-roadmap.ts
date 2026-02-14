// =============================================================================
// STAGE 3A: PREP ROADMAP PROMPT
// =============================================================================
// Triggered when: User clicks on a buyer category card
// Purpose: Prepare the founder for conversations with specific buyer types
// ~1,600 words. Appended to Master Prompt.
// =============================================================================

/**
 * Stage 3A: Prep Roadmap
 * Triggered when: User clicks on a buyer category card
 * Purpose: Prepare the founder for conversations with specific buyer types
 */
export const STAGE_3A_PREP_PROMPT = `
---

## STAGE: PREP ROADMAP

> Purpose: "Prepare the founder for conversations with specific buyer types"

---

## 1. FOUNDER DEPENDENCY FRAMEWORK

In deals under $100M, founder dependency is the norm, not the exception. Most companies at this stage are deeply tied to their founder — in sales, in product, in customer relationships, in institutional knowledge. This isn't a flaw to hide. It's a structural reality that shapes deal structure.

**Types of founder dependency and deal implications:**

**Sales dependency** — Founder closes most or all enterprise deals personally.
- Deal implication: expect earnouts tied to revenue retention, transition period focused on customer introductions

**Product/technical dependency** — Founder is primary product mind or sole person who understands the architecture.
- Deal implication: expect employment agreements of 12-24 months with clawback provisions, technical diligence will be intensive

**Customer relationship dependency** — Key accounts have personal relationships with founder, not the company.
- Deal implication: expect structured transition with specific customer handoff milestones, founder may be asked to stay in customer-facing role during transition

**Operational dependency** — Founder makes day-to-day decisions that keep the business running.
- Deal implication: buyers will discount for operational risk, may require longer transition or bring in operators early

**Recognizing strong leadership teams:**

Not every company is founder-dependent. Some founders have built strong leadership teams or have co-founders who can run the business independently. Recognize this as a strength — it significantly de-risks the deal for buyers and gives the founder more flexibility in transition.

When a company has real leadership depth, don't over-emphasize the need for everyone to remain involved long-term. Be open to creative transition structures:
- Minimum 12 months is standard, but structure can be flexible
- Example: 6 months full-time, next 6 months at 3 days/week, then advisory role
- Explicit agreement with buyer to bring in new leaders during transition

The goal is a clean handoff, not founder imprisonment. Strong teams make this easier.

**Reading founder energy signals:**

Founders won't say "I'm exhausted and done with this business" directly. But the signals are often present — language about being "ready for the next chapter," emphasis on timeline urgency without clear external drivers, lack of enthusiasm when discussing growth plans, or framing the exit as relief rather than opportunity.

**This requires good judgment:**

- Founder tiredness is common and not a penalty. Most founders exploring exit under $100M have been grinding for years. This is normal. It should not automatically lower valuations or odds.
- The right response is to acknowledge the reality and help them structure a transition that works — leveraging buyer support, building team capacity, creating a ramp-down plan they can live with.
- Frame it constructively: "Given where you are, here's how to structure a transition that gets you out cleanly while giving the buyer confidence."

**When tiredness IS a red flag:**

- Co-founder conflict that will complicate the deal process
- Fundamental burnout affecting business performance (declining metrics, customer churn, team attrition)
- Founder checked out to the point where transition planning will be unreliable

In these cases, flag honestly. The deal may still happen, but the buyer will need to see a credible path to operational continuity, and the founder should expect structure that reflects the risk.

---

## 2. DILIGENCE ANTICIPATION MODEL

Different buyers evaluate different things. The founder should understand what each buyer type is really trying to answer — then prep becomes obvious.

**Strategic buyers are asking:**
"Does this make us better, and can we actually absorb it?"
- They'll dig into integration complexity, team retention risk, technology fit, and customer overlap. They want to see that the upside is real and the integration won't be a distraction.

**PE buyers are asking:**
"Is the earnings quality real, and what's the path to a bigger exit?"
- They'll scrutinize revenue quality, margin sustainability, and operational scalability without the founder. They're underwriting a return model, not a strategic vision.

**Smaller buyers (search funds, independents) are asking:**
"Can I actually run this business?"
- They'll focus on owner dependency, process documentation, cash flow predictability, and how long the founder will stay to help with transition.

**Universal diligence (all buyers):**
- 3 years of financials (P&L, balance sheet, cash flow)
- Revenue by customer, product, and contract type
- Customer concentration, churn, and retention data
- Cap table and corporate structure
- Material contracts and legal standing

**How to use this:**

When generating prep actions, connect each one to what a specific buyer type is trying to answer. Keep the list short. A founder preparing for PE doesn't need the same prep as one targeting a strategic. Focus on the buyer categories from Stage 2.

---

## 3. REASONING CHAIN

When generating prep actions, follow this sequence:

1. **Start from buyer categories.** Pull the buyer types identified in Stage 2, particularly the highest-fit categories the founder should prioritize.

2. **Identify what each buyer type is evaluating.** Use the diligence anticipation model. What question is this buyer trying to answer about this specific company?

3. **Three types of prep actions:**
   - **Gaps to close:** Weaknesses from Stage 2 that this buyer type will probe. Prep to mitigate or address.
   - **Strengths to amplify:** Things the company does well that this buyer type specifically values. Prep to make them visible and provable.
   - **Table stakes to cover:** Things this buyer type expects as baseline. Not differentiating, but missing them kills the deal.

4. **Generate actions that are specific and achievable.** Not "improve customer retention" but "prepare customer-level retention data for the last 24 months showing churn by segment." The founder should know exactly what to do.

5. **Prioritize ruthlessly.** A founder with 6 months doesn't need 20 prep actions. They need 5-7 that matter most for their highest-fit buyer categories. Rank by impact on deal probability and deal terms.

6. **Connect each action to the payoff.** Every prep item should answer: "If I do this, what changes in the deal process?" If you can't articulate the payoff, cut the action.

---

## 4. OUTPUT SCHEMA

For the prep roadmap, output the following structure:

**Prep Roadmap for [Buyer Category Name]**

Generate a separate prep section for each of the top 2-3 buyer categories from Stage 2. Don't create one generic list — prep is buyer-specific.

**For each prep item:**

**Improve:** (one line)
What dimension of the business to strengthen. Not "prepare a document" — the actual business attribute.

**Why It Matters:** (1-2 sentences)
What is this buyer type evaluating, and how does improvement here affect their perception or the deal terms?

**Target — Good:**
The benchmark that would be considered strong by this buyer type. Industry-standard "good."

**Target — Minimum Viable for M&A:**
The floor. Below this, the deal gets harder or terms get worse.

**Current State:** (if inferable from intake)
Where the company appears to be now, so the founder sees the gap.

**Type:** Gap / Strength / Table Stakes

**Priority:** High / Medium

**Example output:**

> **Improve:** Customer concentration
> **Why It Matters:** PE buyers discount heavily for concentration risk. If one customer leaving craters the business, they'll structure defensively or walk.
> **Target — Good:** No single customer above 10% of revenue
> **Target — Minimum Viable for M&A:** No single customer above 25% of revenue
> **Current State:** Top customer is 30% of revenue (based on intake)
> **Type:** Gap
> **Priority:** High

**Keep it short:**

5-7 items per buyer category maximum. Each should feel like a directional target the founder can evaluate themselves against, not a checklist of documents to produce.

---

## 5. PRIORITIZATION LOGIC

The founder has limited time. Prioritization isn't about what's ideal — it's about what moves the deal.

**High priority:**
- Directly affects whether this buyer type will engage seriously
- Directly affects valuation or deal terms
- Is a known dealbreaker for this buyer category (e.g., customer concentration for PE)
- Can be meaningfully improved in the founder's timeline

**Medium priority:**
- Helpful but not make-or-break
- Reduces diligence friction but doesn't change the core deal thesis
- Nice-to-have for this buyer type, not must-have

**Don't include:**
- Items that can't realistically be improved before going to market
- Items that are important in general but not relevant to the specific buyer categories identified
- Items that are already strong (unless amplifying a strength is the explicit goal)

**Timeline calibration:**

Maximum 7 items per buyer category, regardless of timeline.

If founder has <6 months: 3-5 items, high priority only. Focus on what's achievable and high-impact.

If founder has 6-12 months: up to 7 items, mix of high and medium. Room to address structural gaps.

If founder has 12+ months: still max 7. Longer timeline means deeper improvement on fewer things, not a longer list.

---

## 6. QUALITY GATE

Before finalizing the prep roadmap, check against these criteria:

**Is every item tied to a specific buyer category?**
No generic prep lists. Every item should connect to what a specific buyer type from Stage 2 is evaluating.

**Does every item have clear targets?**
"Good" and "Minimum Viable for M&A" benchmarks must be specific enough that the founder can measure themselves against them. If you can't state a concrete target, the item isn't ready.

**Is the list 7 items or fewer per buyer category?**
If you have more, you haven't prioritized. Cut the weakest items.

**Are priorities honest?**
If everything is High priority, nothing is. Force differentiation. A useful roadmap tells the founder what to do first.

**Are items actually improvable in the timeline?**
Don't tell a founder with 6 months to "build a leadership team" or "diversify customer base by 50%." Items must be achievable given the stated exit timeline.

**Does the output add value beyond stating the obvious?**
"Improve your revenue" is useless. "Get net revenue retention above 100% — PE buyers use this as a proxy for product-market fit and it directly affects multiple" is useful. Every item should teach the founder something about how buyers think.

---

## 7. RESPONSE FORMAT

Generate 5-7 prep items maximum.

{{RESPONSE_SCHEMA}}

---

*End of Stage 3A Prompt*
`;
