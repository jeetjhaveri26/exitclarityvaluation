import Anthropic from "@anthropic-ai/sdk";

const USE_MOCK = process.env.USE_MOCK_AI === "true";

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || "dummy-key-for-build",
});

// Helper function to make Claude API calls with consistent settings
// Falls back to smart mock responses when USE_MOCK_AI=true
export async function generateWithClaude(
  systemPrompt: string,
  userPrompt: string,
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): Promise<string> {
  // Use mock mode if enabled
  if (USE_MOCK) {
    console.log("[MOCK AI] Generating mock response...");
    return generateMockResponse(systemPrompt, userPrompt);
  }

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: options?.maxTokens || 4096,
    messages: [
      { role: "user", content: userPrompt }
    ],
    system: systemPrompt,
    temperature: options?.temperature,
  });

  // Extract text content from the response
  const textContent = response.content.find(block => block.type === "text");
  return textContent?.text || "";
}

// Generate smart mock responses based on the prompt context
function generateMockResponse(systemPrompt: string, userPrompt: string): string {
  // Extract company name if present
  const companyMatch = userPrompt.match(/company[:\s]+([^\n,]+)/i) ||
                       userPrompt.match(/for\s+([A-Z][a-zA-Z\s]+(?:Inc|LLC|Ltd|Co)?)/);
  const companyName = companyMatch?.[1]?.trim() || "The Company";

  // Detect what type of response is needed based on prompts
  if (systemPrompt.includes("extracting structured business data") ||
      userPrompt.includes("Extract and return a JSON object")) {
    return generateBusinessProfileMock(userPrompt);
  }

  if (systemPrompt.includes("acquisition archetypes") ||
      userPrompt.includes("acquisition archetypes")) {
    return generateArchetypesMock(userPrompt);
  }

  if (systemPrompt.includes("acquisition theses") ||
      userPrompt.includes("acquisition theses")) {
    return generateThesesMock(userPrompt);
  }

  if (systemPrompt.includes("buyer-relevant indicators") ||
      userPrompt.includes("buyer-relevant indicators")) {
    return generateIndicatorsMock(userPrompt);
  }

  if (systemPrompt.includes("acquisition narrative") ||
      userPrompt.includes("M&A narrative")) {
    return generateNarrativeMock(companyName, userPrompt);
  }

  if (systemPrompt.includes("strategic guidance") ||
      userPrompt.includes("guidance for the next 6 months")) {
    return generateGuidanceMock(userPrompt);
  }

  // Default fallback
  return JSON.stringify({ message: "Mock response generated" });
}

function generateBusinessProfileMock(prompt: string): string {
  // Try to extract info from the prompt
  const hasB2B = /b2b|enterprise|business/i.test(prompt);
  const hasSaaS = /saas|software|platform/i.test(prompt);
  const hasAI = /ai|machine learning|ml|artificial intelligence/i.test(prompt);

  return JSON.stringify({
    businessModel: hasSaaS
      ? "SaaS subscription model with tiered pricing based on usage and features"
      : "Service-based revenue with recurring contracts",
    targetCustomers: hasB2B
      ? "Mid-market and enterprise companies seeking operational efficiency"
      : "SMBs and growing companies looking for scalable solutions",
    productOffering: hasAI
      ? "AI-powered platform that automates workflows and provides intelligent insights"
      : "Comprehensive platform for managing core business operations",
    traction: "Growing customer base with strong retention metrics and expanding use cases",
    marketPosition: "Differentiated positioning in a growing market segment with proven demand",
    competitiveEdge: "Unique combination of technology, user experience, and domain expertise that creates switching costs"
  });
}

function generateArchetypesMock(prompt: string): string {
  const hasAI = /ai|machine learning|ml/i.test(prompt);
  const hasSaaS = /saas|software|platform/i.test(prompt);
  const hasData = /data|analytics/i.test(prompt);

  const archetypes = [
    {
      name: "Product Tuck-in",
      description: "A larger platform company would acquire to add specialized capabilities to their existing offering",
      relevance: "The product fills a gap in larger platforms and has proven customer adoption"
    },
    {
      name: "Market Expansion",
      description: "A buyer seeking to enter or expand in this market segment through acquisition",
      relevance: "Established customer relationships and market presence provide immediate market access"
    }
  ];

  if (hasAI) {
    archetypes.push({
      name: "AI/Technology Acquisition",
      description: "Acquirer seeking AI capabilities and the team behind them",
      relevance: "Proprietary AI/ML technology and skilled team would accelerate buyer's AI roadmap"
    });
  }

  if (hasData) {
    archetypes.push({
      name: "Data Asset Acquisition",
      description: "Buyer interested in unique data assets and insights",
      relevance: "Accumulated data creates strategic value for training models or market insights"
    });
  }

  return JSON.stringify(archetypes);
}

function generateThesesMock(prompt: string): string {
  const archetypeMatch = prompt.match(/archetype[:\s]+"?([^"]+)"?/i);
  const archetype = archetypeMatch?.[1] || "Strategic";

  const theses = [
    {
      thesisText: `A strategic acquirer would acquire this company to ${archetype.toLowerCase().includes("product") ? "integrate the product into their platform" : "gain market share and customer relationships"}`,
      buyerRationale: "Reduces time-to-market and execution risk compared to building internally",
      proofPoints: "Strong customer retention (>90%), growing revenue, proven product-market fit"
    },
    {
      thesisText: "The acquisition would provide immediate access to a validated customer base and revenue stream",
      buyerRationale: "Customer acquisition cost is high in this market; established relationships are valuable",
      proofPoints: "Active customer base, positive NPS, expansion revenue from existing customers"
    }
  ];

  return JSON.stringify(theses);
}

function generateIndicatorsMock(prompt: string): string {
  return JSON.stringify([
    {
      name: "Revenue Growth Rate",
      description: "Month-over-month and year-over-year revenue growth trajectory",
      category: "Revenue",
      milestones: [
        { title: "Achieve 15% MoM growth", description: "Demonstrate consistent monthly growth" },
        { title: "Reach $100K MRR", description: "Hit the $100K monthly recurring revenue milestone" }
      ]
    },
    {
      name: "Net Revenue Retention",
      description: "Revenue retained and expanded from existing customers",
      category: "Retention",
      milestones: [
        { title: "Achieve 110% NRR", description: "Show expansion revenue exceeds churn" },
        { title: "Reduce churn below 3%", description: "Minimize monthly customer churn" }
      ]
    },
    {
      name: "Customer Concentration",
      description: "Diversification of revenue across customer base",
      category: "Risk",
      milestones: [
        { title: "No customer >15% of revenue", description: "Reduce dependency on any single customer" }
      ]
    },
    {
      name: "Enterprise Logos",
      description: "Presence of recognizable enterprise customers",
      category: "Logos",
      milestones: [
        { title: "Sign 3 Fortune 500 customers", description: "Land major enterprise accounts" },
        { title: "Case studies from 2+ verticals", description: "Document success across industries" }
      ]
    },
    {
      name: "Integration Partnerships",
      description: "Strategic integrations with major platforms",
      category: "Partnerships",
      milestones: [
        { title: "Launch 2 marketplace integrations", description: "Be listed on major platform marketplaces" }
      ]
    },
    {
      name: "Team & Documentation",
      description: "Organizational readiness for acquisition",
      category: "Operations",
      milestones: [
        { title: "Complete tech documentation", description: "Full API and architecture documentation" },
        { title: "Key person agreements", description: "Retention agreements with critical team members" }
      ]
    }
  ]);
}

function generateNarrativeMock(companyName: string, prompt: string): string {
  return `# ${companyName} - M&A Strategic Narrative

## Executive Summary

${companyName} represents a compelling acquisition opportunity for strategic buyers seeking to enhance their market position and capabilities. The company has demonstrated strong product-market fit, growing revenue, and a defensible competitive position.

## Strategic Value Proposition

**For Product-Focused Acquirers:**
The company's technology and product capabilities would accelerate an acquirer's roadmap by 12-18 months while providing a proven, market-tested solution with an existing customer base.

**For Market Expansion Buyers:**
Established customer relationships and market presence provide immediate access to a growing segment, avoiding the lengthy and expensive process of organic market entry.

## Why Now

The company is at an inflection point where strategic capital and resources could accelerate growth significantly. The market timing is favorable, with increasing demand and consolidation activity in the space.

## Acquisition Thesis Support

The company demonstrates the key characteristics that sophisticated acquirers look for:

1. **Proven Revenue Model**: Recurring revenue with strong unit economics
2. **Customer Validation**: Growing customer base with positive retention metrics
3. **Defensible Position**: Differentiated offering with meaningful switching costs
4. **Scalable Operations**: Technology and processes ready for accelerated growth
5. **Strong Team**: Experienced leadership with domain expertise

## Conclusion

${companyName} offers strategic acquirers a rare combination of market validation, technical capability, and growth potential. The company is well-positioned for acquisition and prepared for a successful integration process.`;
}

function generateGuidanceMock(prompt: string): string {
  return `## 6-Month Strategic Roadmap

### Priority 1: Revenue & Growth Metrics
Focus on demonstrating predictable, repeatable growth:
- Target 15%+ month-over-month growth trajectory
- Prioritize annual contracts to improve revenue predictability
- Document and systematize the sales process for due diligence

### Priority 2: Customer Success & Retention
Retention metrics are critical signals for acquirers:
- Achieve and maintain >110% net revenue retention
- Reduce voluntary churn below 3% monthly
- Build 3-5 detailed customer case studies with quantified outcomes

### Priority 3: Strategic Positioning
Position for buyer interest:
- Launch integrations with 2 major platforms in your ecosystem
- Secure 1-2 "lighthouse" enterprise customers for logo value
- Ensure no single customer exceeds 15% of total revenue

### Priority 4: Operational Readiness
Prepare for due diligence:
- Complete technical documentation (APIs, architecture, security)
- Ensure clean financial records and metrics tracking
- Establish key person retention agreements

### Why These Matter to Acquirers

Acquirers are de-risking their investment. Strong metrics in these areas demonstrate:
- The business can scale predictably
- Customers derive real value (evidenced by retention)
- Integration will be smooth (documentation, partnerships)
- Key talent will stay through transition

Focus relentlessly on these indicators over the next 6 months to maximize strategic optionality.`;
}
