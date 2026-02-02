// =============================================================================
// Intake Questions - Two-Step Wizard Structure
// =============================================================================
// DESIGN PHILOSOPHY:
// - Step 1: Fast facts (dropdowns/numbers) for categorization
// - Step 2: Strategic depth (text) for AI to understand the business
// - Minimize dropdowns - they feel like filling forms
// - Business model + customer type inferred from descriptions

export type FieldType = 'text-short' | 'text-paragraph' | 'text-long' | 'dropdown' | 'currency';

export interface DropdownOption {
  value: string;
  label: string;
  showTextInput?: boolean; // If true, show a text input when this option is selected
}

export interface IntakeField {
  id: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  helperText?: string;
  options?: DropdownOption[]; // For dropdowns
  isRequired: boolean;
  step: 1 | 2;
}

// =============================================================================
// Step 1: Quick Facts (4 fields - minimal friction)
// =============================================================================

export const step1Fields: IntakeField[] = [
  {
    id: "company-name",
    label: "Company Name",
    type: "text-short",
    placeholder: "Acme Inc",
    isRequired: true,
    step: 1,
  },
  {
    id: "arr-revenue",
    label: "ARR / Annual Revenue",
    type: "currency",
    placeholder: "1,200,000",
    helperText: "Your best estimate of annual recurring or total revenue",
    isRequired: true,
    step: 1,
  },
  {
    id: "team-size",
    label: "Team Size",
    type: "dropdown",
    options: [
      { value: "solo", label: "Solo founder" },
      { value: "small", label: "2-10 people" },
      { value: "medium", label: "11-50 people" },
      { value: "large", label: "50+ people" },
    ],
    isRequired: true,
    step: 1,
  },
  {
    id: "exit-timeline",
    label: "Exit Timeline",
    type: "dropdown",
    options: [
      { value: "urgent", label: "Urgent (under 6 months)" },
      { value: "near-term", label: "Near-term (6-12 months)" },
      { value: "medium-term", label: "Medium-term (1-2 years)" },
      { value: "flexible", label: "Flexible / Opportunistic" },
      { value: "exploring", label: "Just exploring options" },
    ],
    isRequired: true,
    step: 1,
  },
];

// =============================================================================
// Step 2: Your Story (5 strategic questions)
// =============================================================================

export const step2Fields: IntakeField[] = [
  {
    id: "company-description",
    label: "What does your company do and who are your customers?",
    type: "text-long",
    placeholder: `Example: "We're a B2B SaaS that helps mid-market retailers optimize inventory using ML. We predict demand and reduce overstock by 30%. Customers are retail chains with 10-100 stores paying $50-200K/year. Revenue mix: 80% recurring SaaS, 20% implementation services."`,
    helperText: "Product, business model, customer types, and revenue mix",
    isRequired: true,
    step: 2,
  },
  {
    id: "financial-profile",
    label: "What's your financial profile?",
    type: "text-long",
    placeholder: `Example: "Gross margin: 75%. EBITDA: -15% (investing in growth). Burn: $200K/month, 18 months runway. CAC payback: 14 months. LTV:CAC: 4:1. Raised $8M total, last round 18 months ago at $25M post. No debt."`,
    helperText: "Margins, burn, runway, unit economics, and funding history",
    isRequired: true,
    step: 2,
  },
  {
    id: "geography-and-market",
    label: "Where do you operate and what's your market position?",
    type: "text-long",
    placeholder: `Example: "HQ in Austin, team in US/EU. Revenue: 70% US, 20% UK, 10% Germany. TAM: $5B inventory optimization market. We're #3 with ~2% share. Competitors: Blue Yonder (enterprise), Lokad (mid-market). Top 3 customers = 40% of revenue."`,
    helperText: "Geography, TAM, competitive position, customer concentration",
    isRequired: true,
    step: 2,
  },
  {
    id: "defensibility",
    label: "What makes your business hard to replicate?",
    type: "text-long",
    placeholder: `Example: "2 granted patents on forecasting algorithms. 3 years of proprietary inventory data from 50+ retailers - competitors can't get this. Integration into customers' ERP systems creates 18-month switching costs. Would take a competitor $5M and 2+ years to replicate."`,
    helperText: "Patents, proprietary data, licenses, relationships, switching costs",
    isRequired: true,
    step: 2,
  },
  {
    id: "why-exit-now",
    label: "Why are you considering an exit now?",
    type: "text-long",
    placeholder: `Example: "5 years in, energy at 6/10. Model works but enterprise sales is brutal - 6-9 month cycles. Board supportive of strategic exit. $10M tomorrow would extend runway but not solve our distribution constraint. Need an acquirer with existing retail relationships."`,
    helperText: "Founder energy, constraints, board dynamics, what would change your mind",
    isRequired: true,
    step: 2,
  },
];

// Combined list for iteration
export const allFields: IntakeField[] = [...step1Fields, ...step2Fields];

// =============================================================================
// Legacy Compatibility - Map old question IDs to new ones
// =============================================================================

export const legacyFieldMapping: Record<string, string> = {
  // Old ID -> New ID
  "business-model": "company-description", // Now part of company description
  "target-customers": "company-description", // Now part of company description
  "top-customers": "company-description", // Merged into company description
  "customer-type": "company-description", // Dropdown removed, inferred from description
  "traction-metrics": "arr-revenue", // Now currency input
  "competitive-position": "defensibility", // Merged into defensibility
  "unique-assets": "defensibility", // Merged into defensibility
  "unfair-advantage": "defensibility", // Renamed
  "ip-and-assets": "defensibility", // Merged into defensibility
  "founder-situation": "why-exit-now", // Merged
  "exit-timeline": "exit-timeline", // Same but now dropdown
  "deal-breakers": "why-exit-now", // Merged
  "deal-preferences": "why-exit-now", // Merged
  "deal-constraints": "why-exit-now", // Merged
  "biggest-constraint": "why-exit-now", // Merged
  "ecosystem-peers": "company-description", // Can be inferred
  "inbound-interest": "why-exit-now", // Merged
  "warm-buyers": "why-exit-now", // Merged
  "potential-acquirers": "why-exit-now", // Merged
  "growth-rate": "company-description", // Dropdown removed, can be inferred
};

// Helper to get new field ID from legacy ID
export function getNewFieldId(legacyId: string): string {
  return legacyFieldMapping[legacyId] || legacyId;
}

// =============================================================================
// Legacy IntakeQuestion interface for backward compatibility
// =============================================================================

export interface IntakeQuestion {
  id: string;
  category: "company" | "founder" | "market" | "relationships";
  question: string;
  prompt: string;
  placeholder: string;
  isRequired: boolean;
}

// Convert new fields to legacy format for backward compatibility
export const intakeQuestions: IntakeQuestion[] = allFields.map(field => ({
  id: field.id,
  category: field.step === 1 ? "company" : "founder",
  question: field.label,
  prompt: field.helperText || "",
  placeholder: field.placeholder || "",
  isRequired: field.isRequired,
}));

// Legacy question categories
export const questionCategories = [
  {
    id: "step1",
    title: "Quick Facts",
    description: "Basic information about your company",
    questions: intakeQuestions.filter(q => step1Fields.some(f => f.id === q.id)),
  },
  {
    id: "step2",
    title: "Your Story",
    description: "Tell us more about your situation",
    questions: intakeQuestions.filter(q => step2Fields.some(f => f.id === q.id)),
  },
];

// =============================================================================
// Dev Test Data - Company Profiles for Testing
// =============================================================================

export interface TestCompanyProfile {
  name: string;
  responses: { [questionId: string]: string };
}

export const testCompanyProfiles: TestCompanyProfile[] = [
  {
    name: "WellX",
    responses: {
      // Step 1: Quick Facts
      "company-name": "WellX",
      "arr-revenue": "8000000",
      "team-size": "medium",
      "exit-timeline": "near-term",
      // Step 2: Your Story (5 questions)
      "company-description": `WellX operates a dual business model in insurtech:

1) Insurance MGA: We partner with carriers to design and distribute wellness-linked insurance products. MGA licenses in 42 states, relationships with 12 carriers.

2) Wellness Platform: We license our engagement platform to insurers. The app gamifies healthy behaviors and provides personalized health recommendations.

Customers: enterprise insurance carriers (B2B). Top customers: Aflac ($500K/yr), Blue Shield CA ($400K/yr), Cigna ($300K/yr), Oscar Health ($250K/yr). All have expanded scope, zero churn. Revenue mix: 60% MGA commissions, 40% SaaS licensing. Growing 35% YoY.`,
      "financial-profile": `Gross margin: 65% blended (MGA lower, SaaS 80%+). EBITDA: 12% - profitable, self-sustaining. No burn. CAC payback: 18 months. LTV:CAC: 5:1. Raised $6M total (Seed + Series A), last round 2 years ago at $20M post. No debt. Board: 2 VCs, supportive of strategic exit.`,
      "geography-and-market": `HQ Chicago, team of 28 across US. Revenue: 95% US, 5% Canada. TAM: $15B wellness-linked insurance (growing 20% annually). We're a pioneer - no direct competitors combining MGA + engagement. Indirect: Virgin Pulse (wellness only), Bright Health (carrier only). Top 4 customers = 55% of revenue.`,
      "defensibility": `1 granted patent on wellness-behavior-to-claims-risk correlation. Proprietary dataset: 3 years of behavioral data from 500K+ users linked to claims outcomes - unique in industry. MGA licenses in 42 states (took 18 months, $500K to build). 23% claims reduction proven in pilots. Would cost acquirer $5M+ and 2+ years to replicate.`,
      "why-exit-now": `5 years in. Energy: 6/10 - MGA works but carrier-by-carrier BD is exhausting. Every deal is 6-12 months, can only run 3-4 active processes at once.

Profitable so no pressure, but board supportive of strategic exit. $10M tomorrow wouldn't solve distribution - need acquirer with existing carrier relationships to 10x our reach.`,
    },
  },
  {
    name: "Transak",
    responses: {
      // Step 1: Quick Facts
      "company-name": "Transak",
      "arr-revenue": "12000000",
      "team-size": "large",
      "exit-timeline": "flexible",
      // Step 2: Your Story (5 questions)
      "company-description": `Transak is crypto on-off ramp infrastructure. We enable users to buy/sell crypto with fiat directly in any app via embeddable widgets and APIs.

We handle payment processing, KYC/AML, bank relationships, and regulatory licensing - the hard compliance stuff so customers don't have to.

Customers: crypto/web3 companies (B2B developers). Top customers: MetaMask ($50M+ monthly volume), OpenSea ($20M+), Uniswap ($10M+), Coinbase Wallet. Revenue: 1-3% transaction fees. $12M ARR, 100%+ YoY growth. $500M+ monthly volume, 350+ integrations.`,
      "financial-profile": `Gross margin: 45% (payment processing costs). EBITDA: -20% (investing in compliance/expansion). Burn: $400K/month. Runway: 24 months. CAC payback: 3 months (devs integrate fast). LTV:CAC: 8:1. Raised $28M through Series B 8 months ago at $120M post. No debt. Board: Ribbit, Coatue.`,
      "geography-and-market": `HQ Miami, team of 65 across US, UK, India, Singapore. Revenue: 40% US, 30% EU, 20% Asia, 10% other. TAM: $50B crypto on-ramp market by 2025. #2 player globally behind MoonPay (~15% share each). Competitors: Wyre (acquired), Ramp, Sardine. MetaMask = 25% of volume.`,
      "defensibility": `3 patents pending on fraud detection and KYC optimization. Licenses in 15+ jurisdictions (US MSB, UK FCA, EU, Singapore MAS). Bank relationships in 8 countries - took 2 years, $3M to build. 99.7% uptime, <2% fraud rate. Compliance infrastructure would cost acquirer $10M+ and 2+ years to replicate.`,
      "why-exit-now": `4 years in. Energy: 9/10 - we love this. Not under pressure, well-funded with 24 months runway.

But: window for infrastructure acquisitions is good. Payment companies building crypto capabilities will pay premium for compliant infrastructure. Board open to strategic if >$200M. Stripe corp dev has reached out twice.`,
    },
  },
  {
    name: "Beatvest",
    responses: {
      // Step 1: Quick Facts
      "company-name": "Beatvest",
      "arr-revenue": "1800000",
      "team-size": "small",
      "exit-timeline": "near-term",
      // Step 2: Your Story (5 questions)
      "company-description": `Beatvest is a B2B SaaS financial literacy plugin for banks. We help banks convert retail customers into active investors through embedded education.

White-label platform: learning modules, gamified lessons, paper trading simulators, brokerage integration. Banks embed us in their mobile apps.

Customers: large banks (B2B enterprise). Top customers: ING Bank ($300K/yr, 200K users), Ally Bank ($250K/yr, 15% conversion), Monzo ($200K/yr), Deutsche Bank ($150K pilot → $400K). Pricing: $150-300K platform fees + conversion revenue share. $1.8M ARR, 100%+ YoY growth.`,
      "financial-profile": `Gross margin: 85% (pure software). EBITDA: -30% (investing in content/sales). Burn: $80K/month. Runway: 14 months. CAC payback: 24 months (slow bank sales). LTV:CAC: 6:1. Raised $4M Seed 18 months ago. No debt. Investors: angels + small fund, supportive of exit.`,
      "geography-and-market": `HQ Berlin, team of 12 across Germany, UK, US. Revenue: 50% EU, 30% US, 20% UK. TAM: $3B financial education market. Niche but growing as banks fight neobanks. Competitors: mostly point solutions (Envestnet for tools, content providers). No one combines education + conversion like us. Top 4 = 60% revenue.`,
      "defensibility": `No patents (content business). Proprietary conversion dataset: 850K users showing what content drives investment behavior - 12-15% conversion (industry-leading). Content library compliance-approved in US (SEC), EU, UK (FCA) - took 18 months. FIS and Fiserv integration certifications. 100% logo retention - zero churn in 4 years.`,
      "why-exit-now": `4 years in. Energy: 5/10 - model works but bank sales cycles brutal (6-9 months each). Selling one by one is exhausting. Team lean and stretched.

14 months runway, don't want to raise again. $10M would extend runway but not solve distribution. Need platform with existing bank relationships - FIS/Fiserv could deploy us across thousands of banks instantly.`,
    },
  },
];

// =============================================================================
// Helper Functions
// =============================================================================

// Get test responses - cycles through companies based on timestamp
export function getDevTestResponses(): { [questionId: string]: string } {
  const index = Math.floor(Date.now() / 60000) % testCompanyProfiles.length;
  return testCompanyProfiles[index].responses;
}

// Get current test company name
export function getDevTestCompanyName(): string {
  const index = Math.floor(Date.now() / 60000) % testCompanyProfiles.length;
  return testCompanyProfiles[index].name;
}

// Get specific test company
export function getTestCompanyByName(name: string): TestCompanyProfile | undefined {
  return testCompanyProfiles.find(p => p.name === name);
}

// Legacy export for backward compatibility
export const devTestResponses = testCompanyProfiles[0].responses;
