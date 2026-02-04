import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
  shouldUseAI,
  enrichCategoriesWithCrunchbase,
} from "@/lib/ai-service";

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(req: Request) {
  console.log("[Rationale Confirm] Starting POST request");
  const startTime = Date.now();

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      console.log("[Rationale Confirm] Unauthorized - no session");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { confirmed, userEdits } = body;
    console.log("[Rationale Confirm] Received:", { confirmed, hasUserEdits: !!userEdits });

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      console.log("[Rationale Confirm] Dev mode without DB - returning mock success");
      return NextResponse.json({ success: true });
    }

    // Get the company for this user
    const company = await prisma.company.findUnique({
      where: { userId: session.user.id },
      include: {
        acquisitionRationale: true,
        intakeResponses: true,
      },
    });
    console.log("[Rationale Confirm] Company found:", company?.name || "none");

    if (!company || !company.acquisitionRationale) {
      console.log("[Rationale Confirm] No rationale found");
      return NextResponse.json(
        { error: "No rationale found. Please complete intake first." },
        { status: 404 }
      );
    }

    // Update the rationale
    await prisma.acquisitionRationale.update({
      where: { id: company.acquisitionRationale.id },
      data: {
        isConfirmed: confirmed,
        userEdits: userEdits || null,
      },
    });

    // If confirming, generate buyer categories
    if (confirmed) {
      // Build intake context
      const intakeContext = company.intakeResponses.reduce((acc, response) => {
        acc[response.questionId] = response.responseText;
        return acc;
      }, {} as Record<string, string>);
      console.log("[Rationale Confirm] Intake context keys:", Object.keys(intakeContext));

      // Try AI generation first, fall back to rule-based
      let categories: BuyerCategoryData[];

      if (shouldUseAI()) {
        console.log("[Rationale Confirm] Using AI generation for buyer categories...");
        const aiCategories = await generateBuyerCategoriesWithAI(
          company.name,
          intakeContext
        );

        if (aiCategories && aiCategories.length > 0) {
          console.log(`[Rationale Confirm] AI generated ${aiCategories.length} buyer categories`);
          categories = transformAICategoriesToDB(aiCategories);
          console.log("[Rationale Confirm] Transformed to DB format, count:", categories.length);
        } else {
          console.log("[Rationale Confirm] AI generation failed or returned 0 categories, falling back to rule-based");
          categories = generateBuyerCategories(
            company.name,
            intakeContext,
            userEdits || company.acquisitionRationale.rationaleText
          );
          console.log("[Rationale Confirm] Rule-based generated:", categories.length, "categories");
        }
      } else {
        console.log("[Rationale Confirm] AI not enabled, using rule-based generation");
        categories = generateBuyerCategories(
          company.name,
          intakeContext,
          userEdits || company.acquisitionRationale.rationaleText
        );
        console.log("[Rationale Confirm] Rule-based generated:", categories.length, "categories");
      }

      // Sanity check - if still no categories, something is wrong
      if (categories.length === 0) {
        console.error("[Rationale Confirm] CRITICAL: No buyer categories generated! This should not happen.");
      }

      // Enrich with Crunchbase M&A verification (if API key configured)
      // This validates buyer M&A activity and adds verified/unverified flags
      console.log("[Rationale Confirm] Enriching buyer categories with Crunchbase data...");
      categories = await enrichCategoriesWithCrunchbase(categories);
      console.log("[Rationale Confirm] Enrichment complete, categories:", categories.length);

      // Delete existing categories and create new ones
      console.log("[Rationale Confirm] Deleting existing categories...");
      await prisma.buyerCategory.deleteMany({
        where: { companyId: company.id },
      });

      console.log("[Rationale Confirm] Creating new categories...");
      await prisma.buyerCategory.createMany({
        data: categories.map(cat => ({
          companyId: company.id,
          ...cat,
        })),
      });
      console.log("[Rationale Confirm] Categories created successfully");

      // Update company step
      await prisma.company.update({
        where: { id: company.id },
        data: { currentStep: "universe" },
      });
      console.log("[Rationale Confirm] Company step updated to universe");
    }

    const duration = Date.now() - startTime;
    console.log(`[Rationale Confirm] Success in ${duration}ms`);
    return NextResponse.json({ success: true });
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`[Rationale Confirm] Error after ${duration}ms:`, error);
    return NextResponse.json(
      { error: "Failed to confirm rationale", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

interface BuyerCategoryData {
  name: string;
  description: string;
  fitScore: number;
  fitReasoning: string;
  strengths: string[];
  gaps: string[];
  exampleBuyers: Array<{ name: string; rationale: string; maActivity?: string }>;
  archetypeId: string;
  qualifierIds: string[];
}

function generateBuyerCategories(
  companyName: string,
  ctx: Record<string, string>,
  rationale: string
): BuyerCategoryData[] {
  const categories: BuyerCategoryData[] = [];

  // NEW field IDs (from redesigned intake)
  const companyDescription = ctx["company-description"] || "";
  const financialProfile = ctx["financial-profile"] || "";
  const geographyMarket = ctx["geography-and-market"] || "";
  const defensibility = ctx["defensibility"] || "";
  const whyExitNow = ctx["why-exit-now"] || "";
  const arrRevenue = ctx["arr-revenue"] || "";

  // LEGACY field IDs (for backward compatibility)
  const businessModel = ctx["business-model"] || companyDescription;
  const customers = ctx["target-customers"] || companyDescription;
  const traction = ctx["traction-metrics"] || `${arrRevenue} ${financialProfile}`;
  const competitive = ctx["competitive-position"] || geographyMarket;
  const uniqueAssets = ctx["unique-assets"] || defensibility;
  const constraint = ctx["biggest-constraint"] || whyExitNow;
  const ecosystem = ctx["ecosystem-peers"] || companyDescription;
  const warmBuyers = ctx["warm-buyers"] || whyExitNow;
  const inbound = ctx["inbound-interest"] || "";

  // Combine all available context for sector detection
  const combined = `${companyDescription} ${financialProfile} ${geographyMarket} ${defensibility} ${whyExitNow} ${businessModel} ${customers} ${traction} ${competitive} ${uniqueAssets} ${constraint} ${ecosystem} ${warmBuyers}`.toLowerCase();

  console.log("[generateBuyerCategories] Combined context length:", combined.length);

  // Extract key metrics for visceral descriptions
  const metrics = extractMetrics(traction);

  // Detect B2B vs B2C
  const isB2C = combined.includes("consumer") || combined.includes("b2c") ||
                combined.includes("user") && !combined.includes("enterprise") ||
                combined.includes("app") && combined.includes("download");
  const isB2B = combined.includes("enterprise") || combined.includes("b2b") ||
                combined.includes("bank") || combined.includes("carrier") ||
                combined.includes("company") || combined.includes("platform");

  // Detect sector
  const isInsurance = combined.includes("insurance") || combined.includes("mga") || combined.includes("carrier") || combined.includes("underwriting");
  const isCrypto = combined.includes("crypto") || combined.includes("blockchain") || combined.includes("web3") || combined.includes("defi");
  const isEnergy = combined.includes("battery") || combined.includes("energy storage") || combined.includes("renewable") || combined.includes("cleantech");
  const isFintech = combined.includes("fintech") || combined.includes("bank") && !isInsurance || combined.includes("payment");
  const isSaaS = combined.includes("saas") || combined.includes("arr") || combined.includes("subscription");

  // ==========================================================================
  // SECTOR-SPECIFIC BUYER CATEGORIES WITH VISCERAL DESCRIPTIONS
  // ==========================================================================

  if (isInsurance) {
    categories.push({
      name: "Insurance Carriers (Direct Acquirers)",
      description: `Large carriers who'd rather buy your ${metrics.engagement || "engagement capabilities"} than spend 2+ years building internally.`,
      fitScore: calculateFitScore(combined, ["carrier", "mga", "premium", "underwriting", "compliance", "policy"]),
      fitReasoning: buildVisceralFitReasoning(companyName, metrics, "carrier", constraint),
      strengths: extractStrengthsWithNumbers(ctx, metrics, "insurance"),
      gaps: extractGapsAvoidingContradiction(ctx, categories, "insurance"),
      exampleBuyers: [
        { name: "Aflac", rationale: "Looking to own engagement vs. license—your data proves it works", maActivity: "Acquired Empyrean, multiple insurtechs since 2020" },
        { name: "Swiss Re", rationale: "Building insurtech portfolio through Corporate Solutions arm", maActivity: "Active M&A in digital underwriting" },
        { name: "Allianz X", rationale: "Strategic tech investments that often convert to acquisitions", maActivity: "Simplesurance acquisition, ongoing deal flow" },
      ],
      archetypeId: "distribution-play",
      qualifierIds: [],
    });

    categories.push({
      name: "Insurance Tech Platforms",
      description: `Core system vendors (Guidewire, Duck Creek) adding capabilities to their suite—you become a feature they sell to 500+ carriers.`,
      fitScore: calculateFitScore(combined, ["integration", "api", "platform", "data"]) - 5,
      fitReasoning: `Platform vendors could embed ${companyName} into their core offering, instantly distributing to hundreds of carrier clients.`,
      strengths: ["API/integration with core systems already proven", "Carrier relationships overlap with their customer base", "Technology fills product gap"],
      gaps: ["May want you to fit their roadmap vs. yours", "Valuation tied to strategic value, not standalone revenue", "Longer integration timeline"],
      exampleBuyers: [
        { name: "Guidewire", rationale: "Adding engagement/analytics to core insurance suite", maActivity: "Acquired Cyence, HazardHub, ongoing M&A" },
        { name: "Duck Creek", rationale: "Expanding platform with distribution tech", maActivity: "Agility Solutions acquisition" },
        { name: "Majesco", rationale: "Building comprehensive digital platform", maActivity: "Regular capability acquisitions" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });

    // TPAs (Third Party Administrators) - key acquirers in insurance that process claims/admin
    const isMGA = combined.includes("mga") || combined.includes("managing general");
    const hasClaimsCapability = combined.includes("claim") || combined.includes("policy") || combined.includes("admin");

    if (isMGA || hasClaimsCapability || combined.includes("employer") || combined.includes("benefit")) {
      categories.push({
        name: "TPAs (Third Party Administrators)",
        description: `TPAs handle claims processing and benefits admin for self-insured employers. They're acquiring tech to differentiate—your ${metrics.engagement || "engagement"} capability makes their service stickier.`,
        fitScore: calculateFitScore(combined, ["claims", "admin", "employer", "benefit", "engagement", "wellness"]) + 3,
        fitReasoning: `TPAs compete on service quality and technology. Your platform could be deployed across their employer clients immediately, differentiating them from competitors using legacy systems.`,
        strengths: extractStrengthsWithNumbers(ctx, metrics, "insurance"),
        gaps: extractGapsAvoidingContradiction(ctx, categories, "insurance"),
        exampleBuyers: [
          { name: "Sedgwick", rationale: "Largest TPA—acquiring tech to modernize claims experience", maActivity: "Regular acquisitions to expand service capabilities" },
          { name: "CorVel", rationale: "Tech-forward TPA investing in digital tools", maActivity: "Acquired CERiS, focused on technology differentiation" },
          { name: "Gallagher Bassett", rationale: "Global TPA expanding digital capabilities", maActivity: "Active M&A for technology and geographic expansion" },
          { name: "Crawford & Company", rationale: "Building next-gen claims platform", maActivity: "Strategic tech investments ongoing" },
        ],
        archetypeId: "distribution-play",
        qualifierIds: [],
      });
    }
  }

  if (isCrypto) {
    categories.push({
      name: "Payment Networks (Visa, Mastercard, Stripe)",
      description: `Traditional payments giants racing to own crypto rails before it's table stakes. Your licenses took ${metrics.licensingTime || "years"}—they'd buy vs. wait.`,
      fitScore: calculateFitScore(combined, ["payment", "fiat", "compliance", "license", "bank"]),
      fitReasoning: buildVisceralFitReasoning(companyName, metrics, "payments", constraint),
      strengths: extractStrengthsWithNumbers(ctx, metrics, "crypto"),
      gaps: extractGapsAvoidingContradiction(ctx, categories, "crypto"),
      exampleBuyers: [
        { name: "Visa", rationale: "Accelerating crypto strategy—bought CurrencyCloud", maActivity: "Active crypto infrastructure buildout" },
        { name: "Mastercard", rationale: "Acquired CipherTrace for compliance, needs on-ramp", maActivity: "Building crypto rails through M&A" },
        { name: "Stripe", rationale: "Re-entering crypto after pause, needs compliant infrastructure", maActivity: "Major crypto product investment" },
      ],
      archetypeId: "distribution-play",
      qualifierIds: [],
    });

    categories.push({
      name: "Crypto Exchanges & Custodians",
      description: `Centralized exchanges (Coinbase, Kraken) wanting to own the fiat conversion instead of paying for it.`,
      fitScore: calculateFitScore(combined, ["exchange", "wallet", "custody", "fiat", "kyc"]) - 5,
      fitReasoning: `Exchanges pay 1-2% on every fiat conversion. Owning ${companyName} improves unit economics on millions of transactions.`,
      strengths: ["Direct improvement to take rate", "Regulatory compliance transfers", "Reduces third-party dependency"],
      gaps: ["Exchange volatility affects M&A appetite", "Regulatory scrutiny on combined entity", "Integration complexity with existing rails"],
      exampleBuyers: [
        { name: "Coinbase", rationale: "Vertical integration strategy—owns full stack where possible", maActivity: "Bison Trails, Agara, regular acquisitions" },
        { name: "Kraken", rationale: "Expanding fiat rails and geographic coverage", maActivity: "Crypto Facilities acquisition" },
        { name: "Circle", rationale: "Building USDC ecosystem infrastructure", maActivity: "Strategic infrastructure investments" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  if (isEnergy) {
    categories.push({
      name: "Storage Integrators (Stem, Fluence)",
      description: `Companies deploying ${metrics.capacity || "GWh of"} batteries want to own the intelligence layer that makes them perform.`,
      fitScore: calculateFitScore(combined, ["storage", "battery", "mwh", "gwh", "optimization", "monitoring"]),
      fitReasoning: buildVisceralFitReasoning(companyName, metrics, "storage", constraint),
      strengths: extractStrengthsWithNumbers(ctx, metrics, "energy"),
      gaps: extractGapsAvoidingContradiction(ctx, categories, "energy"),
      exampleBuyers: [
        { name: "Stem Inc", rationale: "Building Athena platform—acquired AlsoEnergy for monitoring", maActivity: "Public, actively acquiring software" },
        { name: "Fluence (Siemens/AES)", rationale: "Software differentiation for hardware projects", maActivity: "Nispera acquisition, building AI capabilities" },
        { name: "Tesla Energy", rationale: "Megapack ecosystem—may want intelligence layer", maActivity: "Vertical integration strategy" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });

    categories.push({
      name: "Utilities & IPPs",
      description: `Large utilities deploying storage portfolios who'd rather own monitoring than pay for it across 100+ sites.`,
      fitScore: calculateFitScore(combined, ["utility", "ipp", "portfolio", "asset", "grid"]) - 5,
      fitReasoning: `Utilities managing multi-GW storage portfolios can justify acquisition based on software savings alone—then gain strategic advantage.`,
      strengths: ["Own vs. license economics work at scale", "Portfolio-wide deployment value", "Data and learning advantages compound"],
      gaps: ["Very slow enterprise sales cycles", "May want exclusivity provisions", "Legacy system integration requirements"],
      exampleBuyers: [
        { name: "NextEra Energy", rationale: "Largest renewable portfolio, aggressive on storage", maActivity: "Regular technology investments" },
        { name: "AES Corporation", rationale: "Fluence JV shows appetite for storage tech", maActivity: "Strategic acquisitions in energy software" },
        { name: "Enel", rationale: "Global storage deployment, needs intelligence at scale", maActivity: "Active in energy transition M&A" },
      ],
      archetypeId: "distribution-play",
      qualifierIds: [],
    });
  }

  if (isFintech && !isInsurance && !isCrypto) {
    categories.push({
      name: "Banking Platform Vendors (FIS, Fiserv)",
      description: `Platform companies with 1000+ bank relationships who could roll you out as a feature tomorrow.`,
      fitScore: calculateFitScore(combined, ["bank", "platform", "integration", "api", "compliance"]),
      fitReasoning: buildVisceralFitReasoning(companyName, metrics, "platform", constraint),
      strengths: extractStrengthsWithNumbers(ctx, metrics, "fintech"),
      gaps: extractGapsAvoidingContradiction(ctx, categories, "fintech"),
      exampleBuyers: [
        { name: "FIS", rationale: "Adding engagement capabilities to core banking", maActivity: "Worldpay, regular capability acquisitions" },
        { name: "Fiserv", rationale: "Building out digital banking platform", maActivity: "First Data, Finxact acquisitions" },
        { name: "Jack Henry", rationale: "Expanding digital capabilities for community banks", maActivity: "Strategic technology investments" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });

    if (combined.includes("brokerage") || combined.includes("invest") || combined.includes("trading")) {
      categories.push({
        name: "Brokerage Infrastructure (DriveWealth, Alpaca)",
        description: `Brokerage-as-a-service providers looking for engagement features that drive activation and trading volume.`,
        fitScore: calculateFitScore(combined, ["brokerage", "trading", "invest", "retail"]) - 5,
        fitReasoning: `Brokerage infrastructure players measure success by trading volume. Your ${metrics.conversion || "conversion"} directly drives their revenue.`,
        strengths: ["Direct revenue impact through activation", "Increases platform stickiness", "Data insights on retail behavior"],
        gaps: ["Brokerage industry cyclicality", "Regulatory scrutiny on advice/education line", "Revenue model alignment"],
        exampleBuyers: [
          { name: "DriveWealth", rationale: "Adding engagement to brokerage-as-a-service", maActivity: "Well-funded, expansion mode" },
          { name: "Alpaca", rationale: "Building full-stack platform for fintech apps", maActivity: "Growing through partnerships" },
          { name: "Apex Clearing", rationale: "Expanding beyond clearing into platforms", maActivity: "Capability investments" },
        ],
        archetypeId: "distribution-play",
        qualifierIds: [],
      });
    }
  }

  // ==========================================================================
  // PE PLATFORMS - Only add if company has revenue/metrics that make sense
  // ==========================================================================

  const hasRealRevenue = metrics.revenue || metrics.arr || combined.includes("$") && combined.includes("arr");
  const hasGrowth = metrics.growth || combined.includes("growth");
  const hasProfitSignals = combined.includes("profit") || combined.includes("margin") || combined.includes("ebitda");

  if (hasRealRevenue && (hasGrowth || hasProfitSignals)) {
    // Create sector-specific PE name
    let peName = "PE-Backed Consolidators";
    let peDescription = `Private equity platforms in your space executing buy-and-build strategies.`;

    if (isInsurance) {
      peName = "Insurance Software Rollups";
      peDescription = `PE platforms consolidating insurance software—they add your ${metrics.arr || "revenue"} to their base and cross-sell.`;
    } else if (isCrypto) {
      peName = "Crypto Infrastructure Consolidators";
      peDescription = `PE/strategic players rolling up crypto infrastructure before market matures.`;
    } else if (isEnergy) {
      peName = "Energy Software Platforms";
      peDescription = `PE-backed energy software consolidators adding capabilities and revenue.`;
    } else if (isFintech) {
      peName = "Fintech Platform Rollups";
      peDescription = `PE platforms consolidating fintech point solutions into broader offerings.`;
    }

    categories.push({
      name: peName,
      description: peDescription,
      fitScore: hasProfitSignals ? 72 : 62,
      fitReasoning: hasProfitSignals
        ? `Your unit economics suggest a platform could acquire you at revenue multiple and improve margins through operational leverage.`
        : `Your growth profile fits a buy-and-build thesis where the platform provides operational scale.`,
      strengths: [
        metrics.arr ? `${metrics.arr} revenue adds to platform base` : "Revenue contribution to platform",
        metrics.retention ? `${metrics.retention} retention demonstrates sticky product` : "Customer relationships expand TAM",
        "Team operates well within platform structure",
      ],
      gaps: [
        "Valuation based on revenue multiple with quality adjustments",
        "Earnouts common to bridge valuation gaps",
        "Operations may be standardized post-acquisition",
      ],
      exampleBuyers: getPESectorExamples(combined),
      archetypeId: "merge-to-scale",
      qualifierIds: [],
    });
  }

  // ==========================================================================
  // IDENTIFIED TARGETS - Show as supplementary section, not ranked
  // ==========================================================================

  // Extract warm buyers the founder mentioned
  if (warmBuyers && warmBuyers.trim().length > 10) {
    const warmBuyerList = extractWarmBuyers(warmBuyers);
    if (warmBuyerList.length > 0) {
      // Check if any of these buyers already appear in our categories
      const existingBuyerNames = categories.flatMap(c => c.exampleBuyers.map(b => b.name.toLowerCase()));
      const newBuyers = warmBuyerList.filter(b => !existingBuyerNames.includes(b.name.toLowerCase()));

      if (newBuyers.length > 0) {
        // Instead of creating a separate category, we could add these to existing categories
        // For now, create a "Your Shortlist" category but with lower score so it doesn't dominate
        categories.push({
          name: "Your Shortlist",
          description: `Companies you identified as potential buyers. Your intuition matters—these deserve direct outreach.`,
          fitScore: 65, // Lower than computed categories so it doesn't always rank #1
          fitReasoning: `You named these companies for a reason. Validate whether they're actively acquiring in this space.`,
          strengths: [
            "You understand why they'd be interested",
            "May have existing relationships or warm intros",
            "Your market instinct is often accurate",
          ],
          gaps: [
            "Need to validate active acquisition appetite",
            "Timing and budget may not align",
            "Internal champion required to move forward",
          ],
          exampleBuyers: newBuyers,
          archetypeId: "capability-unlock",
          qualifierIds: [],
        });
      }
    }
  }

  // ==========================================================================
  // ECOSYSTEM - Only if we can be specific about who they are
  // ==========================================================================

  if (ecosystem && ecosystem.trim().length > 20) {
    const ecosystemCompanies = extractEcosystemCompanies(ecosystem);
    if (ecosystemCompanies.length >= 2) {
      // Create a specific name based on what these companies do
      let ecosystemName = "Adjacent Solution Providers";
      let ecosystemDesc = `Companies selling complementary products to your customers—they see you as expansion, not competition.`;

      // Try to be more specific
      if (combined.includes("guidewire") || combined.includes("duck creek")) {
        ecosystemName = "Insurance Platform Ecosystem";
        ecosystemDesc = "Core platform vendors and their partners who serve the same buyers you do.";
      } else if (combined.includes("plaid") || combined.includes("stripe")) {
        ecosystemName = "Financial Infrastructure Players";
        ecosystemDesc = "Infrastructure companies that could add your capabilities to their stack.";
      }

      categories.push({
        name: ecosystemName,
        description: ecosystemDesc,
        fitScore: 60, // Moderate—these need validation
        fitReasoning: `These companies already sell to your customers. Acquiring you means capturing more wallet share from relationships they already have.`,
        strengths: [
          "Already understand your customer profile",
          "Clear integration opportunity",
          "Existing customer relationships to leverage",
        ],
        gaps: [
          "May prefer partnership to acquisition",
          "Valuation expectations may not align",
          "Competitive dynamics if there's overlap",
        ],
        exampleBuyers: ecosystemCompanies.slice(0, 3),
        archetypeId: "distribution-play",
        qualifierIds: [],
      });
    }
  }

  // Ensure we have at least some categories
  // If we have 0 categories, we need to add generic ones as a fallback
  if (categories.length === 0) {
    console.log("[generateBuyerCategories] No sector-specific categories detected, adding generic fallback");

    // Add generic categories based on what we can infer
    const hasRevenue = combined.includes("arr") || combined.includes("revenue") || combined.includes("$");
    const isB2B = combined.includes("enterprise") || combined.includes("b2b") || combined.includes("platform") || combined.includes("bank") || combined.includes("company");
    const isSaaS = combined.includes("saas") || combined.includes("subscription") || combined.includes("software");

    if (isB2B || isSaaS) {
      categories.push({
        name: "Platform Vendors",
        description: `Companies that serve your same customers and could embed your capability into their existing offering.`,
        fitScore: 70,
        fitReasoning: `${companyName} could be a feature within a larger platform, instantly accessing their customer base.`,
        strengths: [
          "Access to platform's existing customer base",
          "Technical team and infrastructure",
          "Go-to-market resources",
        ],
        gaps: [
          "May have specific integration requirements",
          "Valuation tied to strategic fit",
          "Longer due diligence process",
        ],
        exampleBuyers: [
          { name: "Industry platform leaders", rationale: "Adding capabilities to expand wallet share" },
          { name: "Adjacent SaaS vendors", rationale: "Building comprehensive solution" },
        ],
        archetypeId: "capability-unlock",
        qualifierIds: [],
      });
    }

    if (hasRevenue) {
      categories.push({
        name: "PE-Backed Platforms",
        description: `Private equity portfolio companies in your space executing buy-and-build strategies.`,
        fitScore: 65,
        fitReasoning: `PE platforms are consolidating point solutions. Your revenue adds to their base and creates cross-sell opportunities.`,
        strengths: [
          "Revenue contribution to platform",
          "Customer relationships that expand TAM",
          "Team can operate within platform structure",
        ],
        gaps: [
          "Valuation based on revenue multiple with adjustments",
          "Earnouts common to bridge gaps",
          "Operations may be standardized post-acquisition",
        ],
        exampleBuyers: [
          { name: "Sector-focused PE platform", rationale: "Consolidating your vertical" },
          { name: "Growth equity platform", rationale: "Scaling through tuck-ins" },
        ],
        archetypeId: "merge-to-scale",
        qualifierIds: [],
      });
    }

    // Add at least one generic strategic category
    categories.push({
      name: "Strategic Acquirers",
      description: `Larger companies in adjacent or same market looking to acquire technology, talent, or market position.`,
      fitScore: 60,
      fitReasoning: `Strategic buyers acquire to accelerate their roadmap. ${companyName} could fill a gap they'd otherwise need to build.`,
      strengths: [
        "Technology or capability that fills a gap",
        "Customer relationships",
        "Team expertise",
      ],
      gaps: [
        "Integration complexity",
        "Cultural fit considerations",
        "Longer evaluation timeline",
      ],
      exampleBuyers: [
        { name: "Identify through research", rationale: "Map companies with adjacent products or same customers" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  // Ensure at least 3 categories if we have some but not enough
  if (categories.length < 3 && categories.length > 0) {
    // Only add a supplementary category if we have real insight
    // Check if there's ecosystem data we haven't used
    const ecosystemData = ctx["ecosystem-peers"] || companyDescription;
    const warmBuyersData = ctx["warm-buyers"] || whyExitNow;

    if (ecosystemData.length > 50 || warmBuyersData.length > 50) {
      // We have data to work with - create a "Further Research" category
      categories.push({
        name: "Explore Further",
        description: `Additional potential acquirers based on your ecosystem and market position. These require more research to validate fit.`,
        fitScore: 50,
        fitReasoning: `Based on ${companyName}'s market position, there may be additional buyers worth exploring. The companies below are starting points for research, not validated targets.`,
        strengths: [
          "Potential for undiscovered strategic fit",
          "May have less competitive process dynamics",
          "Could offer unique partnership paths",
        ],
        gaps: [
          "Requires validation of acquisition appetite",
          "May need longer education cycle",
          "Strategic fit needs confirmation",
        ],
        exampleBuyers: [
          { name: "Research needed", rationale: "Identify adjacent market leaders through industry analysis" },
          { name: "Advisor input", rationale: "Engage M&A advisors to map additional buyers" },
        ],
        archetypeId: "capability-unlock",
        qualifierIds: [],
      });
    }
    // If we don't have ecosystem data, don't add a fake category - quality over quantity
  }

  // Sort by fit score but ensure "Your Shortlist" doesn't dominate
  return categories.sort((a, b) => {
    // If one is "Your Shortlist", slightly deprioritize
    if (a.name === "Your Shortlist") return 1;
    if (b.name === "Your Shortlist") return -1;
    return b.fitScore - a.fitScore;
  });
}

// =============================================================================
// Helper Functions
// =============================================================================

interface ExtractedMetrics {
  revenue?: string;
  arr?: string;
  growth?: string;
  retention?: string;
  nrr?: string;
  customers?: string;
  engagement?: string;
  conversion?: string;
  capacity?: string;
  licensingTime?: string;
}

function extractMetrics(traction: string): ExtractedMetrics {
  const metrics: ExtractedMetrics = {};

  // Revenue/ARR
  const arrMatch = traction.match(/\$[\d.]+[MKB]?\s*ARR/i);
  if (arrMatch) metrics.arr = arrMatch[0];

  const revenueMatch = traction.match(/\$[\d.]+[MKB]?\s*(revenue|run rate)/i);
  if (revenueMatch) metrics.revenue = revenueMatch[0];

  // Growth
  const growthMatch = traction.match(/(\d+)%\s*(YoY|year-over-year|growth|QoQ)/i);
  if (growthMatch) metrics.growth = growthMatch[0];

  // Retention/NRR
  const nrrMatch = traction.match(/(\d+)%\s*NRR/i);
  if (nrrMatch) metrics.nrr = nrrMatch[0];

  const retentionMatch = traction.match(/(\d+)%\s*(retention|logo retention)/i);
  if (retentionMatch) metrics.retention = retentionMatch[0];

  // Customers
  const customerMatch = traction.match(/(\d+)\+?\s*(customers|clients|logos|enterprise)/i);
  if (customerMatch) metrics.customers = customerMatch[0];

  // Engagement (for insurtech/fintech)
  const engagementMatch = traction.match(/(\d+)%\s*(daily|weekly|monthly)?\s*(engagement|active|MAU)/i);
  if (engagementMatch) metrics.engagement = engagementMatch[0];

  // Conversion
  const conversionMatch = traction.match(/(\d+)%\s*conversion/i);
  if (conversionMatch) metrics.conversion = conversionMatch[0];

  // Energy capacity
  const capacityMatch = traction.match(/[\d.]+\s*(GWh|MWh|MW|GW)/i);
  if (capacityMatch) metrics.capacity = capacityMatch[0];

  return metrics;
}

function calculateFitScore(combined: string, keywords: string[]): number {
  let score = 58; // Base score
  const matches = keywords.filter(kw => combined.includes(kw)).length;
  score += matches * 7;
  // Add variance based on content
  const hashCode = combined.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0);
  score += (Math.abs(hashCode) % 8);
  return Math.min(score, 88); // Cap at 88
}

function buildVisceralFitReasoning(
  companyName: string,
  metrics: ExtractedMetrics,
  buyerType: string,
  constraint: string
): string {
  let reasoning = "";

  if (buyerType === "carrier" && metrics.engagement) {
    reasoning = `Carriers spend millions trying to get ${metrics.engagement || "engagement"} with policyholders—you've proven it's possible. They'd buy you to stop paying for it and own the capability.`;
  } else if (buyerType === "payments" && metrics.customers) {
    reasoning = `Payment networks need compliant crypto rails yesterday. Your ${metrics.customers || "customer base"} and licenses took years to build—that's what they're buying.`;
  } else if (buyerType === "storage" && metrics.capacity) {
    reasoning = `Your ${metrics.capacity || "battery data"} is training data for optimization algorithms. Storage integrators can't replicate that without years of deployment.`;
  } else if (buyerType === "platform" && metrics.customers) {
    reasoning = `Platform vendors have ${metrics.customers ? "hundreds of clients" : "massive distribution"}. Your capabilities become a feature they sell across their entire base.`;
  } else if (constraint) {
    reasoning = `Your constraint—${constraint.split('.')[0].toLowerCase()}—is what they solve. They have distribution, you have the product.`;
  } else {
    reasoning = `${companyName} offers capabilities these buyers would take 2+ years to build internally. Acquisition accelerates their roadmap.`;
  }

  return reasoning;
}

function extractStrengthsWithNumbers(
  ctx: Record<string, string>,
  metrics: ExtractedMetrics,
  sector: string
): string[] {
  const strengths: string[] = [];
  const uniqueAssets = ctx["unique-assets"] || "";
  const traction = ctx["traction-metrics"] || "";

  // Helper to clean markdown and formatting
  const cleanText = (text: string): string => {
    return text
      .replace(/\*\*/g, '')         // Remove bold markers
      .replace(/^[-•*\d.)\s]+/, '') // Remove list markers
      .replace(/\s+/g, ' ')         // Normalize spaces
      .trim();
  };

  // Lead with metrics if we have them
  if (metrics.arr) {
    strengths.push(`${metrics.arr} in recurring revenue`);
  }
  if (metrics.retention) {
    strengths.push(`${metrics.retention} customer retention`);
  }
  if (metrics.engagement) {
    strengths.push(`${metrics.engagement} user engagement (industry avg often <20%)`);
  }
  if (metrics.nrr) {
    strengths.push(`${metrics.nrr} net revenue retention`);
  }
  if (metrics.capacity) {
    strengths.push(`${metrics.capacity} under management—hard-to-replicate dataset`);
  }

  // Extract specific metrics from traction if not captured
  if (traction && strengths.length < 4) {
    // Look for specific numbers that indicate strengths
    const premiumMatch = traction.match(/\$[\d.]+[MKB]?\s*(?:gross\s+written\s+)?premium/i);
    if (premiumMatch) strengths.push(cleanText(premiumMatch[0]));

    const lossRatioMatch = traction.match(/[\d]+%\s*loss\s*ratio/i);
    if (lossRatioMatch && strengths.length < 4) strengths.push(cleanText(lossRatioMatch[0]) + " (outperforming industry)");

    const partnerMatch = traction.match(/(\d+)\s*(?:carrier|partner)\s*(?:partnerships?|relationships?)/i);
    if (partnerMatch && strengths.length < 4) strengths.push(`${partnerMatch[1]} carrier/partner relationships`);

    const policyMatch = traction.match(/([\d,]+)\s*(?:active\s+)?policyholders?/i);
    if (policyMatch && strengths.length < 4) strengths.push(`${policyMatch[1]} active policyholders`);
  }

  // Add from unique assets - cleaned
  if (uniqueAssets && strengths.length < 4) {
    const lines = uniqueAssets.split('\n').filter(l => l.trim().length > 10);
    for (const line of lines) {
      if (strengths.length >= 4) break;
      const cleaned = cleanText(line);
      // Only add if it's meaningful and not already covered
      if (cleaned.length > 10 && cleaned.length < 80) {
        // Avoid duplicating metrics already captured
        const isDuplicate = strengths.some(s =>
          s.toLowerCase().includes(cleaned.toLowerCase().slice(0, 15))
        );
        if (!isDuplicate) {
          strengths.push(cleaned);
        }
      }
    }
  }

  // Ensure we have at least 3 - sector-specific defaults
  if (strengths.length < 3) {
    switch (sector) {
      case "insurance":
        if (!strengths.some(s => s.toLowerCase().includes("licen") || s.toLowerCase().includes("mga"))) {
          strengths.push("MGA/regulatory licenses");
        }
        if (!strengths.some(s => s.toLowerCase().includes("carrier"))) {
          strengths.push("Established carrier relationships");
        }
        break;
      case "crypto":
        if (!strengths.some(s => s.toLowerCase().includes("licen"))) {
          strengths.push("Multi-jurisdiction licensing");
        }
        if (!strengths.some(s => s.toLowerCase().includes("bank"))) {
          strengths.push("Direct banking relationships");
        }
        break;
      case "energy":
        if (!strengths.some(s => s.toLowerCase().includes("data"))) {
          strengths.push("Battery performance dataset");
        }
        if (!strengths.some(s => s.toLowerCase().includes("agnostic"))) {
          strengths.push("Hardware-agnostic platform");
        }
        break;
      case "fintech":
        if (!strengths.some(s => s.toLowerCase().includes("bank"))) {
          strengths.push("Bank/fintech customer base");
        }
        if (!strengths.some(s => s.toLowerCase().includes("compliance"))) {
          strengths.push("Compliance infrastructure");
        }
        break;
    }
  }

  return strengths.slice(0, 4);
}

function extractGapsAvoidingContradiction(
  ctx: Record<string, string>,
  existingCategories: BuyerCategoryData[],
  sector: string
): string[] {
  const gaps: string[] = [];
  const constraint = ctx["biggest-constraint"] || "";

  // Helper to clean markdown
  const cleanText = (text: string): string => {
    return text
      .replace(/\*\*/g, '')
      .replace(/^[-•*\d.)\s]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Get strengths already mentioned to avoid contradiction
  const allStrengths = existingCategories.flatMap(c => c.strengths).join(' ').toLowerCase();

  // Add sector-specific gaps FIRST (these are universal for the category)
  switch (sector) {
    case "insurance":
      gaps.push("Insurance M&A processes move slowly (6-12 months)");
      if (!allStrengths.includes("regulatory")) {
        gaps.push("Regulatory approvals required for change of control");
      }
      break;
    case "crypto":
      gaps.push("Market volatility affects deal timing and appetite");
      if (!allStrengths.includes("regulatory")) {
        gaps.push("Regulatory uncertainty in crypto space");
      }
      break;
    case "energy":
      gaps.push("Long utility/enterprise sales cycles (9-12 months)");
      if (!allStrengths.includes("integration")) {
        gaps.push("Technical integration with legacy systems");
      }
      break;
    case "fintech":
      gaps.push("Bank procurement and security review timelines");
      if (!allStrengths.includes("compliance")) {
        gaps.push("Intensive compliance due diligence");
      }
      break;
    default:
      gaps.push("Integration complexity");
      gaps.push("Valuation alignment");
  }

  // Add constraint only if it's meaningful and not a contradiction
  // But phrase it as "need to address" not "self-identified"
  if (constraint && gaps.length < 3) {
    const cleanedConstraint = cleanText(constraint.split('\n')[0]);
    const constraintLower = cleanedConstraint.toLowerCase();

    // Only add if meaningful and not contradicting strengths
    if (cleanedConstraint.length > 15 && cleanedConstraint.length < 100) {
      const isDuplicate = allStrengths.includes(constraintLower.slice(0, 20));
      if (!isDuplicate) {
        // Phrase it constructively
        if (constraintLower.includes("distribution") || constraintLower.includes("sales")) {
          gaps.push("Scaling sales independently is the bottleneck");
        } else if (constraintLower.includes("capital") || constraintLower.includes("fund")) {
          gaps.push("Capital requirements to accelerate growth");
        } else if (constraintLower.includes("team") || constraintLower.includes("hiring")) {
          gaps.push("Building specialized team capacity takes time");
        } else {
          // Only use direct constraint text if it's clear
          gaps.push(`Need to address: ${cleanedConstraint.toLowerCase().slice(0, 60)}`);
        }
      }
    }
  }

  return gaps.slice(0, 3);
}

function getPESectorExamples(combined: string): Array<{ name: string; rationale: string; maActivity?: string }> {
  if (combined.includes("insurance") || combined.includes("insurtech")) {
    return [
      { name: "Constellation Software", rationale: "Acquires vertical software including insurance", maActivity: "100+ acquisitions, long-term holder" },
      { name: "Vista Equity portfolio", rationale: "Insurance software in several portfolios", maActivity: "Active platform building" },
    ];
  }
  if (combined.includes("fintech") || combined.includes("bank")) {
    return [
      { name: "FTV Capital portfolio", rationale: "Enterprise fintech focus", maActivity: "Growth equity to buyout bridge" },
      { name: "General Atlantic portfolio", rationale: "Fintech platform investments", maActivity: "Global scale operations" },
    ];
  }
  if (combined.includes("energy") || combined.includes("cleantech")) {
    return [
      { name: "Energy Impact Partners portfolio", rationale: "Utility-backed energy software investor", maActivity: "Strategic consolidation plays" },
      { name: "Brookfield portfolio", rationale: "Infrastructure software investments", maActivity: "Large-scale energy transition focus" },
    ];
  }
  if (combined.includes("crypto")) {
    return [
      { name: "Paradigm portfolio", rationale: "Crypto infrastructure investments", maActivity: "Active in infrastructure rollups" },
      { name: "a16z crypto portfolio", rationale: "Building crypto infrastructure thesis", maActivity: "Platform strategy" },
    ];
  }

  return [
    { name: "Sector-focused PE platform", rationale: "Consolidating your vertical", maActivity: "Buy-and-build strategy" },
    { name: "Growth equity platform", rationale: "Scaling through tuck-ins", maActivity: "Add-on acquisition focus" },
  ];
}

function extractWarmBuyers(warmBuyers: string): Array<{ name: string; rationale: string; maActivity?: string }> {
  const buyers: Array<{ name: string; rationale: string; maActivity?: string }> = [];

  const lines = warmBuyers.split(/[\n]+/);
  lines.forEach(line => {
    // Match patterns like "1. **Company** - reason" or "Company - reason"
    const match = line.match(/(?:\d+\.\s*)?(?:\*\*)?([A-Z][a-zA-Z\s&]+?)(?:\*\*)?\s*[-–:]\s*(.+)/);
    if (match) {
      const name = match[1].trim();
      // Skip generic words
      if (name.length > 2 && name.length < 40 && !["They", "We", "The", "Our", "Because"].includes(name)) {
        buyers.push({
          name,
          rationale: match[2].trim().substring(0, 100),
        });
      }
    } else {
      // Try to extract just company name
      const nameMatch = line.match(/(?:\d+\.\s*)?(?:\*\*)?([A-Z][a-zA-Z]+(?:\s+[A-Z]?[a-zA-Z]+)?)/);
      if (nameMatch && nameMatch[1].length > 2 && nameMatch[1].length < 40) {
        buyers.push({
          name: nameMatch[1],
          rationale: "You identified as potential acquirer",
        });
      }
    }
  });

  return buyers.slice(0, 4);
}

function extractEcosystemCompanies(ecosystem: string): Array<{ name: string; rationale: string; maActivity?: string }> {
  const companies: Array<{ name: string; rationale: string; maActivity?: string }> = [];

  // Known company names to look for
  const knownCompanies = [
    "Guidewire", "Duck Creek", "Majesco", "Verisk", "LexisNexis",
    "Plaid", "Stripe", "FIS", "Fiserv", "Jack Henry",
    "Stem", "Fluence", "Tesla", "NextEra", "ChargePoint",
    "Coinbase", "Circle", "Kraken", "Chainalysis", "Fireblocks"
  ];

  const ecosystemLower = ecosystem.toLowerCase();
  knownCompanies.forEach(company => {
    if (ecosystemLower.includes(company.toLowerCase())) {
      companies.push({
        name: company,
        rationale: "Part of your ecosystem—sells to same buyers",
      });
    }
  });

  // Also try to extract unknown companies
  const lines = ecosystem.split(/[,\n]+/);
  lines.forEach(line => {
    const cleaned = line.replace(/^[-•*\d.)\s]+/, '').trim();
    const nameMatch = cleaned.match(/^([A-Z][a-zA-Z]+(?:\s+[A-Z]?[a-zA-Z]+)?)/);
    if (nameMatch && nameMatch[1].length > 2 && nameMatch[1].length < 30) {
      const name = nameMatch[1];
      if (!companies.some(c => c.name.toLowerCase() === name.toLowerCase())) {
        companies.push({
          name,
          rationale: "Ecosystem player you identified",
        });
      }
    }
  });

  return companies.slice(0, 4);
}
