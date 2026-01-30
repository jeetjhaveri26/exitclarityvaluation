// =============================================================================
// Intake Questions - Structured for Buyer Universe Mapping
// =============================================================================

export interface IntakeQuestion {
  id: string;
  category: "company" | "founder" | "market" | "relationships";
  question: string;
  prompt: string;
  placeholder: string;
  isRequired: boolean;
}

export const intakeQuestions: IntakeQuestion[] = [
  // ===== COMPANY CONTEXT =====
  {
    id: "business-model",
    category: "company",
    question: "What does your company do?",
    prompt: "Describe your business model, what you offer, and how customers use your product or service. What problem do you solve?",
    placeholder: "We provide [product/service] that helps [customer type] to [outcome]. Our revenue comes from [model]...",
    isRequired: true,
  },
  {
    id: "target-customers",
    category: "company",
    question: "Who are your customers?",
    prompt: "Who buys from you? What types of companies or users, and what defines your ideal customer? Include any notable logos.",
    placeholder: "Our customers are typically [type] companies with [characteristics]. Key customers include...",
    isRequired: true,
  },
  {
    id: "traction-metrics",
    category: "company",
    question: "What traction have you achieved?",
    prompt: "Share key metrics: revenue, growth rate, customer count, retention, margins. Be specific with numbers.",
    placeholder: "We're at $X ARR, growing Y% year-over-year. We have Z customers with W% retention...",
    isRequired: true,
  },
  {
    id: "competitive-position",
    category: "company",
    question: "What's your competitive position?",
    prompt: "Who are your competitors? What makes you different? Why do customers choose you over alternatives?",
    placeholder: "Our main competitors are [X, Y, Z]. We differentiate through...",
    isRequired: true,
  },
  {
    id: "unique-assets",
    category: "company",
    question: "What unique assets do you have?",
    prompt: "Any proprietary technology, IP, data assets, exclusive partnerships, or hard-to-replicate capabilities?",
    placeholder: "We have [patents/proprietary tech/unique data/exclusive relationships] that...",
    isRequired: false,
  },

  // ===== FOUNDER CONTEXT =====
  {
    id: "founder-situation",
    category: "founder",
    question: "What's your current situation as a founder?",
    prompt: "How are you feeling about the business? Energy level, excitement, frustration? How long have you been at it?",
    placeholder: "I've been running this for X years. Right now I'm feeling... My energy level is...",
    isRequired: true,
  },
  {
    id: "exit-timeline",
    category: "founder",
    question: "What's your ideal timeline?",
    prompt: "When would you ideally want to exit? Are there any time pressures (runway, personal, market)?",
    placeholder: "Ideally I'd exit in [timeframe]. [Any time pressures or flexibility]...",
    isRequired: true,
  },
  {
    id: "deal-breakers",
    category: "founder",
    question: "What would make you NOT sell?",
    prompt: "What terms, buyer types, or situations would be dealbreakers for you?",
    placeholder: "I wouldn't sell if... I need to ensure that...",
    isRequired: false,
  },
  {
    id: "deal-preferences",
    category: "founder",
    question: "What matters most in a deal?",
    prompt: "Cash vs equity preference? Comfort with earnouts? Willingness to stay on post-acquisition?",
    placeholder: "I'd prefer [cash/equity mix]. For earnouts, I'm [comfortable/uncomfortable] because... I'd [want/not want] to stay on for...",
    isRequired: false,
  },

  // ===== MARKET & RELATIONSHIPS =====
  {
    id: "biggest-constraint",
    category: "market",
    question: "What's your biggest constraint right now?",
    prompt: "What's the ceiling you'd hit even if you executed perfectly? Distribution, capital, talent, time, technology?",
    placeholder: "Our biggest constraint is [X]. Even with perfect execution, we'd struggle to...",
    isRequired: true,
  },
  {
    id: "ecosystem-peers",
    category: "relationships",
    question: "Who else sells to your customers?",
    prompt: "What other companies (not competitors) sell to the same buyers? Partners, complementary products, adjacent players?",
    placeholder: "Our customers also buy from [companies]. We often see [X] and [Y] in the same deals...",
    isRequired: true,
  },
  {
    id: "inbound-interest",
    category: "relationships",
    question: "Have you had acquisition interest?",
    prompt: "Has anyone reached out about acquiring you? Who? How serious? Any ongoing conversations?",
    placeholder: "We've had [no interest / informal conversations / serious interest] from...",
    isRequired: false,
  },
  {
    id: "warm-buyers",
    category: "relationships",
    question: "If you had to sell in 6 months, who would you call?",
    prompt: "Gut check: which 3-5 companies would you reach out to first? Why them?",
    placeholder: "I'd probably call [Company A] because... [Company B] because...",
    isRequired: false,
  },
];

// Group questions by category for UI
export const questionCategories = [
  {
    id: "company",
    title: "Your Company",
    description: "Help us understand your business",
    questions: intakeQuestions.filter(q => q.category === "company"),
  },
  {
    id: "founder",
    title: "Your Situation",
    description: "Your personal context and preferences",
    questions: intakeQuestions.filter(q => q.category === "founder"),
  },
  {
    id: "market",
    title: "Market Position",
    description: "Constraints and opportunities",
    questions: intakeQuestions.filter(q => q.category === "market"),
  },
  {
    id: "relationships",
    title: "Relationships",
    description: "Ecosystem and buyer landscape",
    questions: intakeQuestions.filter(q => q.category === "relationships"),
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
      "business-model": `WellX is an insurance MGA (Managing General Agent) with a dual business model:

1. **Co-branded Insurance Products**: We partner with insurance carriers to design and distribute wellness-linked insurance. We handle underwriting, pricing, and distribution; carriers provide the balance sheet.

2. **Wellness App Licensing**: We license our proprietary wellness engagement platform to insurers. The app gamifies healthy behaviors, tracks wellness metrics, and provides personalized health recommendations.

Revenue: MGA commissions (15-20% of premium) + SaaS licensing fees for the wellness platform.`,

      "target-customers": `**Insurance Products (B2B2C):**
- Mid-size health/life carriers ($500M-$5B premium)
- Regional insurers wanting wellness differentiation
- Employers seeking group health plans with engagement

**Wellness Platform Licensing:**
- Large insurers wanting white-label technology
- Corporate wellness programs
- Healthcare systems with value-based care models

Key logos: Aflac, Blue Shield of California, Cigna, Oscar Health`,

      "traction-metrics": `**MGA Business:**
- $45M Gross Written Premium annually
- 85% loss ratio (industry avg: 95%)
- 12 carrier partnerships
- 180,000 active policyholders

**Wellness Platform:**
- $2.8M ARR from licensing
- 8 enterprise clients
- 420,000 MAU, 68% daily engagement (industry: 12%)
- 135% NRR

**Combined:** $8M revenue run rate, 40% YoY growth`,

      "competitive-position": `We position as "engagement-first insurtech" - not just selling policies but transforming the insurer-customer relationship.

**Competitors:**
- Vitality (Discovery): Pioneer but expensive, complex implementation
- Dacadoo: Pure wellness platform, no insurance expertise
- League: Benefits platform, less engagement focus
- Traditional MGAs: No tech differentiation

**Our edge:** Dual model creates stickiness, proprietary engagement algorithms with proven claims reduction, 6-week implementation vs 6 months.`,

      "unique-assets": `- Proprietary engagement algorithms with 3 years of behavioral data
- MGA licenses in 42 states
- 12 carrier relationships with integration work already done
- Claims reduction data proving 23% improvement in pilot programs`,

      "founder-situation": `Running this for 5 years. Energy is moderate - the MGA side is working but scaling requires carrier-by-carrier BD which is exhausting. Excited about the tech side but frustrated that we can't move faster. The insurance industry moves slowly.`,

      "exit-timeline": `Ideally 12-18 months. We have 24 months runway but I think the market timing is good - insurers are actively looking for engagement solutions post-COVID.`,

      "deal-breakers": `I won't sell to a buyer who would gut the team. We have 35 people who've been building this - their outcomes matter. Also won't sell to someone who'd just buy and shelf the tech.`,

      "deal-preferences": `Would prefer 60-70% cash, comfortable with some equity in a larger platform. Earnouts are fine if tied to metrics I can control (not buyer's sales execution). Would stay 2 years max.`,

      "biggest-constraint": `Enterprise sales capacity. Every carrier deal requires 6-12 months of relationship building, security reviews, and integration work. We can only run 3-4 active carrier BD processes at once.`,

      "ecosystem-peers": `Our customers also buy from:
- Guidewire, Duck Creek (core insurance platforms)
- Verisk, LexisNexis (data/analytics)
- Livongo, Omada (digital health)
- Benefits admin platforms (Benefitfocus, Businessolver)`,

      "inbound-interest": `Two large carriers have made informal inquiries about acquiring us vs. licensing. One Big 4 consulting firm asked about partnership/investment. Nothing formal.`,

      "warm-buyers": `1. **Swiss Re** - They've invested in similar insurtechs, would add to their portfolio
2. **Aflac** - Already our biggest customer, would own vs license
3. **Guidewire** - They're building out engagement capabilities
4. **Livongo/Teladoc** - Insurance distribution for their health platform`,
    },
  },
  {
    name: "Transak",
    responses: {
      "business-model": `Transak is crypto on-off ramp infrastructure. We enable users to buy/sell cryptocurrency with fiat (cards, bank transfers) directly within any app or website.

We provide embeddable widgets and APIs. Apps integrate our SDK in days instead of months of compliance work. We handle payment processing, KYC/AML, bank relationships, and regulatory licensing.

Revenue: 1-3% fee per transaction, revenue share with high-volume partners.`,

      "target-customers": `**Primary - Crypto/Web3:**
- Wallets (MetaMask, Trust Wallet)
- Exchanges (DEX and CEX)
- DeFi protocols, NFT marketplaces
- Crypto games/metaverse

**Secondary - Traditional Finance:**
- Neobanks adding crypto
- Trading platforms expanding to digital assets
- Remittance companies

Key logos: MetaMask, Coinbase Wallet, OpenSea, Uniswap`,

      "traction-metrics": `- $500M annual GTV
- 120% YoY growth
- $12M net revenue (2.4% take rate)
- 350+ integrated partners
- 5M+ unique users processed
- 160 countries, 75+ cryptocurrencies
- Licensed in US, EU, UK
- 99.7% uptime, <2% fraud`,

      "competitive-position": `We're "Stripe for crypto" - developer-friendly infrastructure for fiat-crypto conversion.

**Competitors:**
- MoonPay: Larger but more expensive, less dev-focused
- Wyre: Shut down recently
- Ramp Network: Strong in Europe, weaker globally
- Simplex: Older tech, higher fees

**Our edge:** Broadest geo coverage (150+ countries), fastest integration time, most payment methods, regulatory-first approach.`,

      "unique-assets": `- Licenses in 15+ jurisdictions (took 2 years to build)
- Direct bank relationships in key markets
- 350+ integration partnerships (network effects)
- Compliance infrastructure and processes`,

      "founder-situation": `4 years in. Energy is high - crypto is volatile but our infrastructure model means we grow regardless of which way prices move. Team of 85, well-funded. The opportunity is massive.`,

      "exit-timeline": `Flexible - could see 2-3 year horizon. Would consider earlier for the right strategic fit. We're not under pressure but the window for infrastructure acquisitions is good right now.`,

      "deal-breakers": `Won't sell to someone who'd compromise our regulatory standing. We've built trust with regulators over years - won't work with a buyer who'd cut corners. Also need to protect our partner relationships.`,

      "deal-preferences": `Given our growth, would want significant equity component in a larger platform. Cash for founders but equity for the ride. No earnouts tied to crypto prices (too volatile). Would stay 2-3 years to ensure integration.`,

      "biggest-constraint": `Bank relationships. Every new market requires new banking partners, and banks are still nervous about crypto. We're always one bank partnership away from unlocking a new region.`,

      "ecosystem-peers": `Partners include:
- Circle, Paxos (stablecoin issuers)
- Coinbase, Kraken (exchanges)
- Fireblocks (custody)
- Chainalysis (compliance)

These companies' customers are our customers.`,

      "inbound-interest": `Ongoing conversations with 3 parties:
1. Major payment processor exploring crypto
2. Large exchange wanting to own the on-ramp
3. Traditional bank building crypto offering

All preliminary but serious interest.`,

      "warm-buyers": `1. **Stripe** - They've been building crypto, would accelerate
2. **Circle** - Own USDC, want to own the fiat conversion
3. **Coinbase** - Already partner, could vertically integrate
4. **Visa/Mastercard** - Building crypto rails, need on-ramp capability`,
    },
  },
  {
    name: "Altergo",
    responses: {
      "business-model": `Altergo is battery intelligence SaaS for the energy storage industry. We help utilities, storage operators, and fleet managers optimize performance, lifespan, and revenue of battery assets.

Product: Real-time monitoring, predictive maintenance, revenue optimization, warranty tracking.

Revenue: SaaS subscription at $2-5 per kWh monitored annually. A 100 MWh project = $200-500K/year. Plus implementation fees.`,

      "target-customers": `**Primary - Storage Asset Owners:**
- Independent Power Producers with grid-scale storage
- Utilities building storage portfolios
- Renewable developers (solar/wind + batteries)
- PE firms investing in storage assets

**Secondary:**
- EV fleet operators
- Telecom tower backup
- Data center UPS

Key logos: NextEra Energy, EDF Renewables, Blackstone Infrastructure, Proterra`,

      "traction-metrics": `- $4.2M ARR
- 85% YoY growth
- 28 enterprise customers
- 2.1 GWh under management
- 145% NRR (expansion as customers add capacity)
- 95% logo retention
- $150K ACV average
- Customers report 15% battery lifespan improvement, 40% reduction in unplanned downtime`,

      "competitive-position": `"Mission control for battery assets" - monitoring, prediction, and optimization unified.

**Competitors:**
- Stem Inc: Hardware + software bundled, less flexible
- Fluence (Siemens/AES): Project-focused, not pure SaaS
- TWAICE: German, strong in automotive
- In-house solutions: Many try to build internally

**Our edge:** Hardware-agnostic, largest training dataset (2.1 GWh), purpose-built for grid-scale, financial modeling integration.`,

      "unique-assets": `- 2.1 GWh of battery performance data (ML training advantage)
- Integrations with all major BMS providers
- Predictive models validated across multiple chemistries
- Tesla Megapack monitoring partnership`,

      "founder-situation": `3 years in. Energy is high - we're riding the energy transition wave. Storage deployments are growing 30%+ annually. Team of 45, raised $12M Series A. Excited about the market but need to scale faster than organically possible.`,

      "exit-timeline": `18-24 months ideally. The market is consolidating and strategics are actively acquiring. We want to be acquired while we're a premium asset, not when we need it.`,

      "deal-breakers": `Won't sell to a battery manufacturer who'd make us hardware-locked. Our value is being agnostic. Also won't sell to Chinese acquirer given US infrastructure sensitivity.`,

      "deal-preferences": `Prefer significant equity in acquirer (energy transition is a 20-year trend). Cash for early investors who need liquidity. Would do modest earnout tied to ARR milestones. Want to stay and build - this is a career mission.`,

      "biggest-constraint": `Enterprise sales cycles. Every utility deal is 9-12 months with procurement, security, legal. We need more at-bats. A strategic acquirer with existing utility relationships would 10x our distribution.`,

      "ecosystem-peers": `Our customers also buy from:
- Stem, Fluence, Powin (storage integrators)
- Enphase, SolarEdge (solar + storage)
- AutoGrid, Enbala (grid orchestration)
- ChargePoint, EVgo (EV charging)`,

      "inbound-interest": `Strong interest from:
- 2 large energy companies wanting battery intelligence capability
- 1 storage integrator exploring tuck-in acquisition
- PE firm interested in rolling up energy software

One is in preliminary diligence.`,

      "warm-buyers": `1. **Stem Inc** - Public, actively acquiring, we'd be strategic add
2. **Fluence** - Siemens/AES JV, building software layer
3. **Schneider Electric** - Building energy management portfolio
4. **NextEra** - Our customer, might want to own vs. buy`,
    },
  },
  {
    name: "Beatvest",
    responses: {
      "business-model": `Beatvest is a financial literacy plugin for banks. We help banks convert retail customers into active investors through embedded education.

Product: White-label learning modules, personalized content, gamified lessons, paper trading simulators, brokerage integration for conversion.

Revenue: Platform license ($50K-200K/year based on bank size) + revenue share on brokerage conversions.`,

      "target-customers": `**Primary - Banks:**
- Regional/national banks with 100K+ retail customers
- Digital banks/neobanks seeking engagement
- Credit unions adding investment services
- Banks launching brokerage offerings

**Secondary:**
- Wealth managers reaching younger demographics
- Insurance companies cross-selling investments
- Fintech apps adding education

Key logos: ING Bank, Ally Bank, Monzo, Deutsche Bank (pilot)`,

      "traction-metrics": `- $1.8M ARR
- 110% YoY growth
- 12 bank customers
- 850K end users with access
- 35% monthly active rate
- 12% conversion rate to brokerage
- 3x higher investment activity vs non-users
- 140% NRR
- 100% logo retention (no churn)`,

      "competitive-position": `"The engagement layer that turns banking customers into investors."

**Competitors:**
- Zogo: Gamified literacy but not bank-focused
- EverFi: Corporate wellness, different market
- In-house content: Banks building their own (usually poor)
- Robo-advisors: Betterment, Wealthfront (different model)

**Our edge:** Purpose-built for bank integration, conversion-optimized, personalization based on transaction data, measurable ROI.`,

      "unique-assets": `- Integration partnerships with core banking platforms
- Conversion data across 850K users
- Content library tested across multiple demographics
- Compliance-approved in US, EU, UK regulatory environments`,

      "founder-situation": `4 years in. Moderate energy - we've proven the model works but bank sales cycles are brutal. Each deal is 6-9 months. Excited about the vision (democratizing investing) but frustrated by pace.`,

      "exit-timeline": `12-18 months. We're seeing platform companies actively acquiring engagement features. Don't want to miss the window. Also, a platform acquirer would dramatically accelerate our reach.`,

      "deal-breakers": `Won't sell to a buyer who'd use the platform to push unsuitable investment products. Our credibility is based on being educational and unbiased. Also need our bank relationships protected.`,

      "deal-preferences": `Prefer cash-heavy deal given our stage. Some equity in a larger platform is fine. Would do earnout tied to user engagement metrics (we can control that). Would stay 1-2 years to ensure integration.`,

      "biggest-constraint": `Distribution. We're selling to banks one by one. A platform company (FIS, Fiserv) that already has 1000+ bank relationships could roll us out across their base immediately.`,

      "ecosystem-peers": `Banks also buy from:
- FIS, Fiserv, Jack Henry (core platforms)
- Plaid, MX (data connectivity)
- DriveWealth, Alpaca (brokerage infrastructure)
- Q2, Alkami (digital banking platforms)`,

      "inbound-interest": `Preliminary conversations with:
- Two platform companies exploring engagement features
- One brokerage infrastructure player wanting end-user engagement
- A large bank considering build vs. buy`,

      "warm-buyers": `1. **FIS** - Have the bank relationships, need engagement
2. **Fiserv** - Same thesis, competing with FIS
3. **DriveWealth** - We drive conversions to their brokerage
4. **Plaid** - Building engagement features, made acquisitions`,
    },
  },
  {
    name: "Badchain",
    responses: {
      "business-model": `Badchain is a meme coin launch platform - "Shopify for meme coins." Infrastructure for anyone to create, launch, and manage community tokens.

Product: No-code token creation, liquidity pool management, community tools (governance, airdrops), marketing toolkit, anti-rug features.

Revenue: Launch fee ($500-2K), 0.5% trading volume on our DEX, premium features ($99-499/mo).`,

      "target-customers": `**Primary - Creators:**
- Crypto influencers monetizing audiences
- Online communities tokenizing (Discord, Reddit, Telegram)
- Content creators exploring Web3
- Existing projects rebranding

**Secondary:**
- Traders wanting early meme coin access
- NFT projects adding token layers`,

      "traction-metrics": `- 1,200+ tokens launched
- $180M total trading volume
- 85K unique wallet addresses
- $2.4M revenue (last 12 months)
- 300% QoQ growth in launches
- 15 tokens exceeded $1M market cap
- $1,800 average revenue per launch
- 78% gross margin`,

      "competitive-position": `The "legitimate" meme coin launchpad - adding structure to chaos.

**Competitors:**
- Pump.fun: Simpler, more viral, zero safety features
- PinkSale: Token launchpad, not meme-focused
- DxSale: Older, poor UX
- DIY launches: High friction

**Our edge:** Anti-rug features, integrated DEX, community tools, verified creator program, marketing partnerships.

**Risks:** Regulatory uncertainty, reputational risk, market dependence on crypto sentiment.`,

      "unique-assets": `- 120K Discord community
- Influencer network (20+ on revenue share)
- Audit firm partnerships (CertiK, Hacken)
- Dextools verified launchpad listing`,

      "founder-situation": `2 years in. Energy is... complicated. The business is profitable and growing but the space has reputational issues. Meme coins are controversial. I'm proud of adding legitimacy but wondering if this is what I want to build long-term.`,

      "exit-timeline": `Would sell opportunistically if the right offer came. Not actively seeking but open. The regulatory landscape could change quickly - might be better to exit while the market is hot.`,

      "deal-breakers": `Won't sell to anyone who'd remove the anti-rug features. That's our whole differentiation. Also concerned about regulatory scrutiny on the acquirer.`,

      "deal-preferences": `Want mostly cash given the market volatility. Crypto equity is too correlated with our business. Minimal earnout - don't want to be tied to meme coin market performance. Would exit fully, not looking to stay.`,

      "biggest-constraint": `Legitimacy. We're doing things right but the meme coin space has a bad reputation. Serious crypto players are hesitant to associate. We need a strategic partner who can provide credibility.`,

      "ecosystem-peers": `Our users also use:
- Pump.fun, PinkSale (competitors)
- Uniswap, PancakeSwap (DEXs)
- Dexscreener, Dextools (analytics)
- Friend.tech, Farcaster (social tokens)`,

      "inbound-interest": `Some informal interest from:
- A larger DEX exploring launchpad functionality
- A crypto exchange wanting meme coin exposure
But regulatory concerns make acquirers cautious.`,

      "warm-buyers": `1. **Dextools** - Already partnered, could vertically integrate
2. **A major DEX** - Add launchpad to their offering
3. **Crypto exchange** - Want the meme coin trading volume
Most likely: acqui-hire or tech acquisition if market turns.`,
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
