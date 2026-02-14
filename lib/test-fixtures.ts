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
  //    Tests: dual business model, GCC market, moderate founder energy
  // =========================================================================
  wellx: {
    name: "WellX",
    intake: {
      "company-name": "WellX",
      "company-description": `WellX operates a dual business model in insurtech:

1) Insurance MGA: We partner with carriers to design and distribute wellness-linked insurance products. MGA licenses in Dubai & Saudi. Customers for MGA: We partner with Enterprise Insurers like QIC and launch co-branded products sold via broker network to SMEs in GCC.

2) Wellness Platform: We license our engagement platform to insurers. The app gamifies healthy behaviors and provides personalized health recommendations. Customers for Wellness: Enterprise insurance carriers (B2B) who want to engage their users with a wellness app or add on to their app.`,
      "arr-revenue": "2800000",
      "team-size": "medium",
      "exit-timeline": "near-term",
      "financial-profile": `Revenue mix: 60% MGA commissions, 40% SaaS licensing. Growing 35% YoY. Gross margin: 65% blended (MGA lower, SaaS 80%+). EBITDA: 12%. Burning about $25K/month. Raised $3M total, last round 2 years ago at $20M post.`,
      "geography-and-market": `HQ Dubai, team of 28 across US. Revenue: 60% in Dubai and 40% in Saudi.`,
      "defensibility": `Proprietary dataset: 3 years of behavioral data from 100K+ users. Struggling to link it directly with claims outcomes. MGA licenses in Dubai & Saudi. Relationships with brokers, reinsurers, brand in the region and tech team with the application.`,
      "why-exit-now": `5 years in. Energy: 6/10 - MGA works but carrier-by-carrier BD is exhausting. Every deal is 6-12 months. Burning cash and fundraising has been difficult. Either market is small or inability to link claims to wellness.`,
    },
  },

  // =========================================================================
  // 2. Transak — Crypto on-off ramp / Infrastructure / $12M ARR
  //    Tests: high revenue, crypto/fintech, well-funded, flexible timeline
  // =========================================================================
  transak: {
    name: "Transak",
    intake: {
      "company-name": "Transak",
      "company-description": `Transak is crypto on-off ramp infrastructure. We enable users to buy/sell crypto with fiat directly in any app via embeddable widgets and APIs.

We handle payment processing, KYC/AML, bank relationships, and regulatory licensing - the hard compliance stuff so customers don't have to.

Customers: crypto/web3 companies (B2B developers). Top customers: MetaMask ($50M+ monthly volume), OpenSea ($20M+), Uniswap ($10M+), Coinbase Wallet. Revenue: 1-3% transaction fees. $12M revenue, 40%+ YoY growth. 50+ integrations.`,
      "arr-revenue": "12000000",
      "team-size": "large",
      "exit-timeline": "flexible",
      "financial-profile": `Gross margin: 45% (payment processing costs). EBITDA: -20% (investing in compliance/expansion). Burn: $400K/month. Runway: 24 months. Raised $20M through Series B at $150M post. No debt. Board: IDG, Tether.`,
      "geography-and-market": `HQ Miami, team of 65 across US, UK, India, Singapore. Revenue: 40% US, 30% EU, 20% Asia, 10% other. #2 player globally behind MoonPay (~15% share each).`,
      "defensibility": `3 patents pending on fraud detection and KYC optimization. Licenses in 15+ jurisdictions (US MSB, UK FCA, EU, Singapore MAS). Bank relationships in 8 countries - took 2 years. 99.7% uptime, <2% fraud rate. Compliance infrastructure.`,
      "why-exit-now": `5 years in. Energy: 7/10. Not under pressure, well-funded with 24 months runway. We were not able to raise at the ideal valuation given our numbers and competition is ramping up and has raised a lot more money. Lot of action in AI, crypto markets are down. Board would be open to strategic if >$250M.`,
    },
  },

  // =========================================================================
  // 3. Beatvest — Financial literacy / B2B SaaS / $300K ARR / Berlin
  //    Tests: early revenue, co-founder issues, short runway, Germany-only
  // =========================================================================
  beatvest: {
    name: "Beatvest",
    intake: {
      "company-name": "Beatvest",
      "company-description": `Beatvest is a B2B SaaS financial literacy plugin for banks in Germany. We help banks convert retail customers into active investors through embedded education.

White-label platform: learning modules, gamified lessons, paper trading simulators, brokerage integration. Banks embed us in their mobile apps.

Customers: large banks (B2B enterprise). Doing some ad-hoc deals here and there with most of it being service or one-time engagements. Practically no full scale implementation yet. But many interested customers.`,
      "arr-revenue": "300000",
      "team-size": "small",
      "exit-timeline": "near-term",
      "financial-profile": `Gross margin: 85% (pure software). EBITDA: -30% (investing in content/sales). Burn: $40K/month. Runway: 6 months. Raised $2.5M Seed 18 months ago. No debt. Investors: angels + small fund, would be supportive of exit.`,
      "geography-and-market": `HQ Berlin, team of 12 across Germany. TAM: $1B+ financial education market. Niche but growing as banks fight neobanks. No one combines education + conversion like us.`,
      "defensibility": `No patents (content business). Proprietary conversion dataset: 50K users showing what content drives investment behavior - 12-15% conversion (industry-leading). Content library compliance-approved in Germany.`,
      "why-exit-now": `4 years in. Energy: 5/10 - model works but bank sales cycles brutal (6-9 months each). Selling one by one is exhausting. Team lean and stretched. Co-founders have different ways of working and while they may agree on strategy, the execution plans don't effortlessly align. We can continue working with each other, but its not picture perfect. No energy to raise again. Need a platform with existing bank relationships that could deploy us across thousands of banks instantly or align deeply with one bank and improve their conversions meaningfully.`,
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
