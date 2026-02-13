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

