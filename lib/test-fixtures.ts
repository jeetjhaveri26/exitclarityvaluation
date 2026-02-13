/**
 * TEST COMPANY FIXTURES
 *
 * Diverse test companies for systematic prompt testing.
 * Each has full intake data matching the intake question IDs.
 *
 * Usage:
 *   import { TEST_COMPANIES } from "@/lib/test-fixtures";
 *   const wellx = TEST_COMPANIES.wellx;
 *   // wellx.name → "WellX"
 *   // wellx.intake → { "company-description": "...", ... }
 */

export interface TestCompany {
  name: string;
  intake: Record<string, string>;
}

export const TEST_COMPANIES: Record<string, TestCompany> = {
  // =========================================================================
  // 1. WellX — Insurtech / MGA + SaaS / $2.8M ARR / Dubai HQ
  //    Tests: dual business model, international, moderate founder energy
  // =========================================================================
  wellx: {
    name: "WellX",
    intake: {
      "company-name": "WellX",
      "company-description": `WellX operates a dual business model in insurtech:

1) Insurance MGA: We partner with carriers (Aflac, Cigna) to underwrite and distribute wellness-linked insurance products. Licensed in 12 US states with 6 more pending.

2) SaaS Platform: White-label wellness engagement platform deployed to employer groups through carrier partners. Gamified health challenges, biometric tracking, claims-linked rewards.

Revenue model: MGA commissions (40%) + platform fees per employee per month (60%). Currently serving 3 carrier partners, 45 employer groups, ~15,000 covered lives.`,
      "arr-revenue": "2800000",
      "team-size": "medium",
      "exit-timeline": "near-term",
      "financial-profile": `Gross margin: 65% blended (MGA lower, SaaS 80%+). EBITDA: 12% - profitable, self-sustaining. Burn: positive cash flow since Q3 2024. No debt. 18 months runway at current spend.`,
      "geography-and-market": `HQ Dubai, team of 28 across Dubai and Riyadh. US operations via MGA structure. Primary market: US group insurance through carrier partnerships. Secondary: GCC wellness market. Competitors: Virgin Pulse (acquired by Personify Health), Vitality, Limeade. We differentiate through insurance-native model vs bolt-on wellness.`,
      "defensibility": `Proprietary dataset: 3 years of behavioral data from 50K+ users linked to claims outcomes. 15-22% claims reduction in active wellness participants (validated by 2 carrier partners). MGA licenses in 12 states. Carrier integration certifications. Patent pending on wellness-claims correlation scoring.`,
      "why-exit-now": `5 years in. Energy: 6/10 - MGA works but carrier-by-carrier BD is exhausting. Every new carrier = 6-9 month sales cycle, compliance review, state licensing expansion. We can close 3-4 carriers per year max. A TPA or platform with 50+ carrier relationships could deploy us across their entire book in months. The math doesn't work selling one carrier at a time. Want to find a buyer who already has the distribution we need.`,
    },
  },

  // =========================================================================
  // 2. DataPulse Analytics — E-commerce analytics / SaaS / $2.5M ARR
  //    Tests: pure SaaS, B2B, SMB market, high energy founder
  // =========================================================================
  datapulse: {
    name: "DataPulse Analytics",
    intake: {
      "company-name": "DataPulse Analytics",
      "company-description": `DataPulse Analytics is a SaaS platform providing real-time analytics and customer intelligence for mid-market e-commerce brands ($5M-$100M GMV).

Core product: Unified dashboard combining Shopify/WooCommerce data, ad spend (Meta, Google, TikTok), and customer behavior into actionable insights. Key features: cohort analysis, LTV prediction, attribution modeling, automated reporting.

Customer base: 380+ e-commerce brands, avg deal size $6,500/yr. Top customers: Beardbrand ($18K/yr), Hexclad ($15K/yr), Ridge Wallet ($12K/yr). 92% of revenue from Shopify ecosystem. Net revenue retention: 115%.`,
      "arr-revenue": "2500000",
      "team-size": "small",
      "exit-timeline": "medium-term",
      "financial-profile": `ARR $2.5M. Gross margin: 82%. EBITDA: -5% (reinvesting in growth). Growth: 45% YoY. Burn: $15K/month net. 24 months runway. CAC payback: 8 months. LTV/CAC: 4.2x.`,
      "geography-and-market": `HQ Austin, TX. Fully remote team of 18. US-focused but 15% of customers international (UK, Australia). Competitors: Triple Whale ($30M+ ARR), Lifetimely (acquired by AMP), Polar Analytics, Glew. We win on mid-market positioning — Triple Whale targets larger brands, we own the $5M-$100M segment.`,
      "defensibility": `Deep Shopify integration (5 years of API access patterns). 380+ customer datasets create benchmarking capabilities competitors can't match. We can tell a brand how their metrics compare to similar-sized brands in their vertical. Switching costs: avg customer has 18 months of historical data in our platform. Migrating means losing trend analysis.`,
      "why-exit-now": `Energy: 8/10 — love this business but see the platform consolidation wave coming. Shopify is building native analytics, Triple Whale raised $25M. We're the right size to be a strategic tuck-in for a commerce platform or marketing suite before the window closes. Not under pressure but want to be strategic about timing. Would consider staying on to run the product post-acquisition.`,
    },
  },

  // =========================================================================
  // 3. ClimateLens — Climate risk / B2B / $1.2M ARR / Regulatory-driven
  //    Tests: small revenue, deep IP, regulatory moat, burned-out founder
  // =========================================================================
  climatelens: {
    name: "ClimateLens",
    intake: {
      "company-name": "ClimateLens",
      "company-description": `ClimateLens provides physical climate risk scoring for commercial real estate portfolios. We ingest property data, overlay proprietary climate models (flood, wildfire, heat stress, wind), and output risk scores + financial impact estimates that banks and insurers use for underwriting and portfolio management.

Two products:
1) API: Climate risk scores per-property, used by mortgage originators at point of underwriting. 3 bank clients, processing ~2,000 properties/month.
2) Portfolio Dashboard: Batch analysis of entire CRE portfolios (thousands of properties). Used by 2 insurance companies and 1 REIT for annual portfolio reviews.

Revenue: 70% from annual dashboard licenses, 30% from API per-query fees.`,
      "arr-revenue": "1200000",
      "team-size": "small",
      "exit-timeline": "near-term",
      "financial-profile": `ARR $1.2M. Gross margin: 75%. EBITDA: -15% (hiring climate scientists). Burn: $25K/month. 14 months runway. Highly seasonal — Q4 is 40% of new bookings (annual portfolio review cycle). Customer concentration: top 2 clients = 55% of revenue.`,
      "geography-and-market": `HQ Boston, team of 12 (6 climate scientists, 4 engineers, 2 BD). US market only. Competitors: Jupiter Intelligence ($50M+ raised), One Concern, ClimateCheck (consumer), Moody's RMS (enterprise). We sit in the mid-market gap — Jupiter targets F500, ClimateCheck is consumer, we serve regional banks and mid-size insurers who can't afford Jupiter but need more than ClimateCheck.`,
      "defensibility": `Proprietary climate models built by PhD team (3 published papers). 5 years of backtested data against actual loss events — 87% correlation. FEMA partnership for flood data. SEC climate disclosure rules (effective 2026) are creating mandatory demand. Our models are validated by 2 independent actuarial firms.`,
      "why-exit-now": `4 years in. Energy: 3/10 — exhausted. I'm a climate scientist, not a salesperson, and every deal requires 6 months of enterprise sales + compliance review. Burned through two sales hires who couldn't navigate regulated buyers. SEC disclosure rules will make this market explode in 18 months but I don't have the enterprise sales infrastructure to capture it. A data company or financial platform with existing bank relationships could 10x this overnight. I want to go back to research, not run a sales team.`,
    },
  },

  // =========================================================================
  // 4. FreightBridge — Logistics / Marketplace + SaaS / $5.2M ARR
  //    Tests: marketplace model, growth stage, high energy, distribution play
  // =========================================================================
  freightbridge: {
    name: "FreightBridge",
    intake: {
      "company-name": "FreightBridge",
      "company-description": `FreightBridge is a digital freight brokerage platform connecting mid-size shippers ($10M-$500M logistics spend) with vetted carrier networks.

Three revenue streams:
1) Brokerage commissions: 12-15% margin on freight transactions. $38M GMV in 2025.
2) SaaS TMS: Transportation management system for shippers to manage all carriers (including non-FreightBridge) in one dashboard. $2.1M ARR.
3) Data analytics: Freight rate benchmarking and lane optimization for enterprise shippers. $900K ARR.

Combined ARR: $5.2M. 180+ active shipper accounts, 4,200+ vetted carriers in network. Top customers: Rexnord ($320K/yr), Watts Water ($280K/yr), Parker Hannifin ($250K/yr).`,
      "arr-revenue": "5200000",
      "team-size": "medium",
      "exit-timeline": "medium-term",
      "financial-profile": `Combined revenue $5.2M ARR. Gross margin: 42% blended (brokerage lower at 15%, SaaS at 85%). EBITDA: 8%. Growth: 55% YoY. Burn: positive since Q1 2025. Raised $4M Series A in 2023. 30 months runway.`,
      "geography-and-market": `HQ Chicago, 45 employees (15 ops, 12 sales, 10 eng, 8 data). US domestic freight only. Competitors: Convoy (shut down), Uber Freight, Flexport, Echo Global Logistics (acquired by Jordan Company). We differentiate on mid-market focus — Uber Freight targets enterprise, traditional brokers are analog. The Convoy shutdown opened up 8% of digital freight market share.`,
      "defensibility": `Network effects: more carriers = better rates = more shippers = more carriers. 4,200 vetted carriers with performance scores (on-time, claims, communication). 18 months of lane-level pricing data across 15,000 lanes. TMS switching costs are high — avg implementation takes 3 months. API integrations with SAP, Oracle, and NetSuite ERPs.`,
      "why-exit-now": `Energy: 9/10 — loving the growth trajectory. Convoy's shutdown was a huge tailwind. But I see the endgame: logistics platforms are consolidating. Echo was acquired, Convoy shut down, Uber Freight is scaling. Within 3-5 years, there will be 3-4 major digital freight platforms. We're the right size to be a strategic acquisition for a platform that needs mid-market penetration and data capabilities. Want to ride the consolidation wave as an acquiree, not fight it as an independent. Open to staying on and running this as a division.`,
    },
  },
};

/**
 * Get a specific test company by key
 */
export function getTestCompany(key: string): TestCompany | null {
  return TEST_COMPANIES[key] || null;
}

/**
 * Get all test company keys
 */
export function getTestCompanyKeys(): string[] {
  return Object.keys(TEST_COMPANIES);
}
