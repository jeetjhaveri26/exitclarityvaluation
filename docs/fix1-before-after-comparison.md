# Fix #1: Context Helpers — Before vs After Comparison

**Date:** 2026-02-12
**Test:** Stage 2 (Buyer Categories) for WellX

---

## What Was Fixed

5 functions in `lib/ai-prompts.ts`:

| Function | Before | After |
|----------|--------|-------|
| `extractCustomerLogos()` | Regex failed on `"Aflac ($500K/yr)"` format, returned `"Not extracted"` | Fixed regex to prefer "Top customers:" over generic "Customers:", correctly parses `Name ($amount)` format |
| `buildCustomerContext()` | Looked for dead `top-customers` field, returned `"Not provided"` | Extracts customer-relevant lines from `company-description` |
| `buildBuyerContext()` | Looked for dead `potential-acquirers` field, returned `"Not provided"` | Extracts buyer/acquirer mentions from `why-exit-now`, competitor info from `company-description` and `geography-and-market` |
| `buildIPContext()` | Looked for dead `ip-and-assets` field, returned `"Not provided"` | Falls through to `defensibility` field (where IP info now lives) |
| `buildDealConstraintsContext()` | Looked for dead `deal-constraints` field, returned `"Not provided"` | Falls through to `why-exit-now` field (where constraint info now lives) |

**Note:** Fixes 2-5 affect Stage 4A prompts (`buildCoreValueDriversPrompt`, `buildMarketContextPrompt`), not Stage 2. The Stage 2 prompt was already correctly wired. Only Fix 1 (`extractCustomerLogos`) directly impacts Stage 2 output.

---

## Prompt Differences

### BEFORE
```
**CUSTOMER LOGOS: Not extracted**
```

### AFTER
```
**CUSTOMER LOGOS: Aflac, Blue Shield CA, Cigna, Oscar Health**

CRITICAL: Use these logos to derive additional buyer intelligence:
1. Which of these customers have historically acquired their vendors?
2. Who are these customers' COMPETITORS who might want the same capability?
3. What platforms/infrastructure providers also serve these customers?
These often yield the highest-probability buyers.
```

The customer logos section now triggers the full buyer intelligence reasoning block in the prompt, giving the AI 4 real company names to reason about.

---

## API Call Metrics

| Metric | BEFORE | AFTER |
|--------|--------|-------|
| Input tokens | 9,150 | 9,228 |
| Output tokens | 3,729 | 4,000 (hit max) |
| Response length | 16,044 chars | 16,560 chars |
| Stop reason | `end_turn` | `max_tokens` |
| Duration | 125s | 131s |
| "Not provided" in prompt | 0 | 0 |
| Customer logos extracted | 0 | 4 (Aflac, Blue Shield CA, Cigna, Oscar Health) |

The AFTER response hit `max_tokens` (4000), meaning the AI had more to say and was truncated mid-JSON. The 5th category was cut off. This suggests increasing `max_tokens` for Stage 2 would be beneficial.

---

## Category Comparison

### BEFORE (4 categories, complete)
1. **Health Insurance Carriers with Direct-to-Consumer Distribution** (fit: 85)
2. **PE-Backed Insurance Technology Platforms** (fit: 78)
3. **Benefits Administration Platforms (Series B+ Funded)** (fit: 72)
4. **Wellness Technology Leaders Seeking Insurance Entry** (fit: 68)

### AFTER (5 categories, 5th truncated at max_tokens)
1. **Digital-First Insurance Carriers (Series C+)** (fit: 85)
2. **PE-Backed Insurance MGAs/MGUs** (fit: 82)
3. **Health Tech Platforms (Series B+) Targeting Employers** (fit: 75)
4. **Traditional Insurance Carriers Building Digital Capabilities** (fit: 70)
5. **Benefits Administration Platforms** (truncated)

### Quality Observations

**Both runs are high-quality.** Key differences:

1. **AFTER names Aflac as acquirer** — Because customer logos were extracted, the AI identified Aflac (WellX's top customer at $500K/yr) as a potential acquirer in Category 4 ("Traditional Insurance Carriers Building Digital Capabilities"). BEFORE run did not have this insight.

2. **AFTER includes PE-Backed MGAs** — Category 2 in AFTER specifically targets MGA consolidators (Amynta Group, Ryan Specialty Group, Acrisure) which is a more specific and actionable buyer category than BEFORE's generic "PE-Backed Insurance Technology Platforms."

3. **AFTER adds Traditional Carriers** — Category 4 in AFTER ("Traditional Insurance Carriers Building Digital Capabilities") featuring Aflac, Humana, Guardian Life is an entirely new category not present in BEFORE. This was likely triggered by the AI seeing Aflac in the customer logos and reasoning "if they're already paying, they might acquire."

4. **AFTER hit token limit** — The richer prompt triggered more detailed reasoning, causing the response to exceed 4000 tokens. 5th category was truncated.

---

## Conclusion

**Fix #1 is working.** The customer logo extraction gives the AI real company names to reason about, producing:
- A new buyer category (Traditional Carriers) anchored by actual customer Aflac
- More specific PE buyer category (MGAs/MGUs vs generic "Insurance Technology Platforms")
- 5 categories instead of 4 (though 5th was truncated)

**Recommended follow-up:** Increase `max_tokens` from 4000 to 5000 for Stage 2 to prevent truncation.
