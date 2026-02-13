import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import {
  generateBuyerCategoriesWithAI,
  transformAICategoriesToDB,
  shouldUseAI,
  enrichCategoriesWithCrunchbase,
} from "@/lib/ai-service";
// NOTE: Stage 1 (Rationale) has been REMOVED from the architecture.
// Stage 2 (Buyer Categories) is now the FIRST AI-generated output after intake.
// The rationale screen has been removed - users go directly to /universe.

const isDev = process.env.NODE_ENV === "development";
const useDatabase = process.env.USE_DATABASE === "true";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // In dev mode without database, return mock success
    if (isDev && !useDatabase) {
      return NextResponse.json({ success: true });
    }

    // Parse companyId from request body
    let companyId: string | null = null;
    try {
      const body = await req.json();
      companyId = body.companyId || null;
    } catch {
      // No body or parse error — will use latest company
    }

    // Get the company for this user — use companyId if provided, else latest
    const company = await prisma.company.findFirst({
      where: {
        userId: session.user.id,
        ...(companyId ? { id: companyId } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        intakeResponses: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        { error: "No company found. Please complete intake first." },
        { status: 404 }
      );
    }

    if (company.intakeResponses.length === 0) {
      return NextResponse.json(
        { error: "No intake responses found." },
        { status: 400 }
      );
    }

    // Build intake context from responses
    const intakeContext = company.intakeResponses.reduce((acc, response) => {
      acc[response.questionId] = response.responseText;
      return acc;
    }, {} as Record<string, string>);

    // Debug: Log what intake responses we have from the database
    console.log("[Intake Process] Total intake responses from DB:", company.intakeResponses.length);
    console.log("[Intake Process] Intake context keys:", Object.keys(intakeContext));
    console.log("[Intake Process] Intake context full data:", JSON.stringify(intakeContext, null, 2));

    // Extract company name - check new field first, then legacy
    const companyName = intakeContext["company-name"]
      || extractCompanyName(intakeContext["company-description"] || intakeContext["business-model"] || "", company.name);

    // Extract founder context from responses (new fields with legacy fallback)
    const whyExitNow = intakeContext["why-exit-now"] || "";
    const founderContextData = {
      energyLevel: extractEnergyLevel(whyExitNow || intakeContext["founder-situation"] || ""),
      timeHorizon: extractTimeHorizonFromDropdown(intakeContext["exit-timeline"]) || extractTimeHorizon(intakeContext["exit-timeline"] || ""),
      financialNeeds: undefined,
      biggestConstraint: extractConstraintFromExitReason(whyExitNow) || intakeContext["biggest-constraint"] || undefined,
      dealPreferences: Prisma.DbNull,
      inboundInterest: extractInboundFromAcquirers(intakeContext["potential-acquirers"]) || intakeContext["inbound-interest"] || undefined,
      warmContacts: intakeContext["potential-acquirers"] || intakeContext["warm-buyers"] || undefined,
      dealBreakers: intakeContext["deal-breakers"] || undefined,
    };

    // Upsert founder context
    await prisma.founderContext.upsert({
      where: { companyId: company.id },
      update: founderContextData,
      create: {
        companyId: company.id,
        ...founderContextData,
      },
    });

    // Clear ALL old generated data when reprocessing intake
    // This ensures fresh AI generation with zero stale data
    try {
      // Deep dives cascade from BuyerCategory, but delete explicitly for safety
      const diveCount = await prisma.categoryDeepDive.deleteMany({
        where: { category: { companyId: company.id } },
      });
      const catCount = await prisma.buyerCategory.deleteMany({
        where: { companyId: company.id },
      });
      const memoCount = await prisma.memo.deleteMany({
        where: { companyId: company.id },
      });
      const ratCount = await prisma.acquisitionRationale.deleteMany({
        where: { companyId: company.id },
      });
      console.log(`[Intake Process] Cleared stale data: ${catCount.count} categories, ${diveCount.count} deep dives, ${memoCount.count} memos, ${ratCount.count} rationales`);
    } catch (deleteError) {
      console.warn("[Intake Process] Could not clear old data (may not exist):", deleteError);
      // Continue anyway - this is not critical
    }

    // Update company with extracted info (new fields with legacy fallback)
    const businessDescription = intakeContext["company-description"] || intakeContext["business-model"] || "";
    const sector = extractSector(businessDescription);
    const stage = extractStageFromRevenue(intakeContext["arr-revenue"]) || extractStage(intakeContext["traction-metrics"] || "");

    await prisma.company.update({
      where: { id: company.id },
      data: {
        name: companyName,
        sector: sector || company.sector,
        stage: stage || company.stage,
        currentStep: "universe", // Skip rationale - go directly to buyer universe
      },
    });

    // ==========================================================================
    // STAGE 2: GENERATE BUYER CATEGORIES
    // ==========================================================================
    // Stage 1 (Rationale) has been REMOVED from the architecture.
    // Stage 2 (Buyer Categories) is now the FIRST AI-generated output after intake.
    // Users go directly from intake → /universe
    // ==========================================================================

    console.log("[Intake Process] Generating buyer categories (Stage 2 - first output after intake)");

    let categories: BuyerCategoryData[];

    if (shouldUseAI()) {
      console.log("[Intake Process] Using AI generation for buyer categories...");
      const aiCategories = await generateBuyerCategoriesWithAI(
        companyName,
        intakeContext
      );

      if (aiCategories && aiCategories.length > 0) {
        console.log(`[Intake Process] AI generated ${aiCategories.length} buyer categories`);
        categories = transformAICategoriesToDB(aiCategories);
        console.log("[Intake Process] Transformed to DB format, count:", categories.length);
      } else {
        console.log("[Intake Process] AI generation failed or returned 0 categories, falling back to rule-based");
        categories = generateBuyerCategories(companyName, intakeContext);
        console.log("[Intake Process] Rule-based generated:", categories.length, "categories");
      }
    } else {
      console.log("[Intake Process] AI not enabled, using rule-based generation");
      categories = generateBuyerCategories(companyName, intakeContext);
      console.log("[Intake Process] Rule-based generated:", categories.length, "categories");
    }

    // Sanity check - if still no categories, something is wrong
    if (categories.length === 0) {
      console.error("[Intake Process] CRITICAL: No buyer categories generated! This should not happen.");
    }

    // Enrich with Crunchbase M&A verification (if API key configured)
    console.log("[Intake Process] Enriching buyer categories with Crunchbase data...");
    categories = await enrichCategoriesWithCrunchbase(categories);
    console.log("[Intake Process] Enrichment complete, categories:", categories.length);

    // Create buyer categories in database
    console.log("[Intake Process] Creating buyer categories in database...");
    await prisma.buyerCategory.createMany({
      data: categories.map(cat => ({
        companyId: company.id,
        ...cat,
      })),
    });
    console.log("[Intake Process] Buyer categories created successfully");

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Intake Process] FATAL ERROR:", error);
    return NextResponse.json(
      { error: "Failed to process intake", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// =============================================================================
// Helper Functions
// =============================================================================

function extractCompanyName(businessModel: string, fallback: string): string {
  if (!businessModel) return fallback;

  // Look for explicit company name patterns
  const patterns = [
    /^(\w+)\s+is\s+/i,                    // "Beatvest is..."
    /^(\w+)\s+provides?\s+/i,             // "Beatvest provides..."
    /^(\w+)\s+helps?\s+/i,                // "Beatvest helps..."
    /^(\w+)\s+enables?\s+/i,              // "Beatvest enables..."
    /^(\w+)\s+offers?\s+/i,               // "Beatvest offers..."
    /^we\s+are\s+(\w+)/i,                 // "We are Beatvest"
    /company\s+(?:called|named)\s+(\w+)/i // "company called Beatvest"
  ];

  for (const pattern of patterns) {
    const match = businessModel.match(pattern);
    if (match && match[1] && match[1].length > 2 && match[1].length < 30) {
      // Verify it looks like a company name (starts with capital, not a common word)
      const name = match[1];
      const commonWords = ["we", "our", "the", "this", "that", "it", "is", "are", "a", "an"];
      if (!commonWords.includes(name.toLowerCase()) && /^[A-Z]/.test(name)) {
        return name;
      }
    }
  }

  return fallback;
}

function extractEnergyLevel(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes("burned") || lower.includes("exhausted") || lower.includes("tired") || lower.includes("fatigue")) {
    return "burned-out";
  }
  if (lower.includes("low energy") || lower.includes("struggling")) {
    return "low";
  }
  if (lower.includes("moderate") || lower.includes("okay") || lower.includes("fine") || lower.includes("manageable")) {
    return "moderate";
  }
  if (lower.includes("excited") || lower.includes("energized") || lower.includes("high energy") || lower.includes("passionate")) {
    return "high";
  }
  return null;
}

function extractTimeHorizon(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes("6 month") || lower.includes("asap") || lower.includes("immediately") || lower.includes("urgent")) {
    return "6-months";
  }
  if (lower.includes("1 year") || lower.includes("12 month") || lower.includes("next year") || lower.includes("12-18")) {
    return "1-year";
  }
  if (lower.includes("2 year") || lower.includes("24 month") || lower.includes("18-24")) {
    return "2-years";
  }
  if (lower.includes("flexible") || lower.includes("no rush") || lower.includes("whenever") || lower.includes("opportunistic")) {
    return "flexible";
  }
  return null;
}

// New helper: Extract time horizon from dropdown value
function extractTimeHorizonFromDropdown(value: string | undefined): string | null {
  if (!value) return null;
  const mapping: Record<string, string> = {
    "urgent": "6-months",
    "near-term": "1-year",
    "medium-term": "2-years",
    "flexible": "flexible",
    "exploring": "flexible",
  };
  return mapping[value] || null;
}

// New helper: Extract stage from revenue number
function extractStageFromRevenue(revenue: string | undefined): string | null {
  if (!revenue) return null;
  const cleanRevenue = revenue.replace(/,/g, "");
  const num = parseFloat(cleanRevenue);
  if (isNaN(num)) return null;

  if (num === 0) return "Pre-revenue";
  if (num < 500000) return "Early Stage";
  if (num < 10000000) return "Growth Stage";
  return "Mature";
}

// New helper: Extract constraint from why-exit-now response
function extractConstraintFromExitReason(text: string): string | undefined {
  if (!text) return undefined;
  const lower = text.toLowerCase();

  if (lower.includes("distribution") || lower.includes("sales capacity") || lower.includes("enterprise sales")) {
    return "Distribution/Sales capacity";
  }
  if (lower.includes("capital") || lower.includes("funding") || lower.includes("runway")) {
    return "Capital/Funding";
  }
  if (lower.includes("talent") || lower.includes("hiring") || lower.includes("team")) {
    return "Talent/Hiring";
  }
  if (lower.includes("time") || lower.includes("bandwidth") || lower.includes("energy")) {
    return "Founder bandwidth";
  }
  return undefined;
}

// New helper: Check for inbound interest from potential-acquirers response
function extractInboundFromAcquirers(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const lower = text.toLowerCase();

  if (lower.includes("reached out") || lower.includes("approached") ||
      lower.includes("expressed interest") || lower.includes("inbound")) {
    return text;
  }
  return undefined;
}

function extractSector(text: string): string | null {
  const lower = text.toLowerCase();

  // More specific matching
  if (lower.includes("insurance") || lower.includes("insurtech") || lower.includes("mga") || lower.includes("underwriting")) return "Insurance/Insurtech";
  if (lower.includes("crypto") || lower.includes("blockchain") || lower.includes("web3") || lower.includes("defi")) return "Crypto/Web3";
  if (lower.includes("battery") || lower.includes("energy storage") || lower.includes("renewable") || lower.includes("cleantech")) return "Energy/Cleantech";
  if (lower.includes("fintech") || lower.includes("payment") || lower.includes("banking") || lower.includes("lending")) return "Fintech";
  if (lower.includes("health") || lower.includes("medical") || lower.includes("wellness") || lower.includes("biotech")) return "Healthcare";
  if (lower.includes("saas") || lower.includes("software as a service") || lower.includes("subscription software")) return "SaaS";
  if (lower.includes("ecommerce") || lower.includes("e-commerce") || lower.includes("marketplace") || lower.includes("retail")) return "E-commerce";
  if (lower.includes("ai") || lower.includes("machine learning") || lower.includes("artificial intelligence")) return "AI/ML";
  if (lower.includes("enterprise") || lower.includes("b2b")) return "Enterprise Software";
  if (lower.includes("consumer") || lower.includes("b2c") || lower.includes("mobile app")) return "Consumer";

  return null;
}

function extractStage(text: string): string | null {
  const lower = text.toLowerCase();

  // Look for revenue signals
  if (lower.includes("pre-revenue") || lower.includes("no revenue") || lower.includes("$0")) return "Pre-revenue";
  if (lower.match(/\$\d+k/i) || lower.includes("early") || lower.includes("seed")) return "Early Stage";
  if (lower.match(/\$\d+m arr/i) || lower.includes("series") || lower.includes("growth")) return "Growth Stage";
  if (lower.includes("profitable") || lower.includes("mature") || lower.includes("established")) return "Mature";

  return null;
}

function extractValueDrivers(context: Record<string, string>): Array<{ driver: string; evidence: string; strength: string }> {
  const drivers: Array<{ driver: string; evidence: string; strength: string }> = [];

  // New fields FIRST, then legacy fallbacks (order matters!)
  const businessModel = context["company-description"] || context["business-model"] || "";
  const traction = context["arr-revenue"] || context["traction-metrics"] || "";
  const defensibility = context["defensibility"] || context["unfair-advantage"] || context["ip-and-assets"] || "";
  const competitive = defensibility || context["competitive-position"] || "";
  const uniqueAssets = defensibility || context["unique-assets"] || "";
  const customers = context["company-description"] || context["top-customers"] || context["target-customers"] || "";
  const constraint = context["why-exit-now"] || context["biggest-constraint"] || "";
  const ecosystem = context["geography-and-market"] || context["potential-acquirers"] || context["ecosystem-peers"] || "";

  // Technology/IP drivers
  if (uniqueAssets.toLowerCase().includes("proprietary") ||
      uniqueAssets.toLowerCase().includes("patent") ||
      uniqueAssets.toLowerCase().includes("algorithm") ||
      businessModel.toLowerCase().includes("proprietary")) {
    const evidence = extractRelevantSnippet(uniqueAssets || businessModel, ["proprietary", "patent", "algorithm", "technology"]);
    drivers.push({
      driver: "Proprietary Technology/IP",
      evidence: evidence || "Proprietary technology mentioned in intake",
      strength: "high",
    });
  }

  // Data asset drivers
  if (uniqueAssets.toLowerCase().includes("data") ||
      businessModel.toLowerCase().includes("data") ||
      competitive.toLowerCase().includes("data")) {
    const evidence = extractRelevantSnippet(uniqueAssets || competitive, ["data", "dataset", "training"]);
    drivers.push({
      driver: "Data Asset",
      evidence: evidence || "Significant data assets mentioned",
      strength: "high",
    });
  }

  // Customer relationships
  if (customers.toLowerCase().includes("enterprise") ||
      customers.toLowerCase().includes("logo") ||
      traction.toLowerCase().includes("customer") ||
      traction.toLowerCase().includes("client")) {
    const evidence = extractRelevantSnippet(customers || traction, ["customer", "client", "logo", "enterprise"]);
    drivers.push({
      driver: "Customer Relationships",
      evidence: evidence || "Established customer base",
      strength: customers.toLowerCase().includes("enterprise") ? "high" : "medium",
    });
  }

  // Retention/stickiness
  if (traction.toLowerCase().includes("retention") ||
      traction.toLowerCase().includes("nrr") ||
      traction.toLowerCase().includes("churn")) {
    const evidence = extractRelevantSnippet(traction, ["retention", "nrr", "churn"]);
    drivers.push({
      driver: "Customer Retention",
      evidence: evidence || "Strong retention metrics",
      strength: traction.toLowerCase().includes("1") && (traction.toLowerCase().includes("nrr") || traction.toLowerCase().includes("retention")) ? "high" : "medium",
    });
  }

  // Regulatory/licensing moat
  if (uniqueAssets.toLowerCase().includes("licen") ||
      uniqueAssets.toLowerCase().includes("regulat") ||
      businessModel.toLowerCase().includes("licen")) {
    const evidence = extractRelevantSnippet(uniqueAssets || businessModel, ["license", "licensed", "regulatory", "compliance"]);
    drivers.push({
      driver: "Regulatory/Licensing Moat",
      evidence: evidence || "Regulatory or licensing advantages",
      strength: "high",
    });
  }

  // Distribution/partnerships
  if (ecosystem.toLowerCase().includes("partner") ||
      uniqueAssets.toLowerCase().includes("partner") ||
      businessModel.toLowerCase().includes("partner")) {
    const evidence = extractRelevantSnippet(ecosystem || uniqueAssets, ["partner", "integration", "relationship"]);
    drivers.push({
      driver: "Distribution/Partnerships",
      evidence: evidence || "Strategic partnerships in place",
      strength: "medium",
    });
  }

  // Team/expertise (only if explicitly strong signal)
  if (uniqueAssets.toLowerCase().includes("team") ||
      competitive.toLowerCase().includes("expertise") ||
      competitive.toLowerCase().includes("domain")) {
    const evidence = extractRelevantSnippet(uniqueAssets || competitive, ["team", "expertise", "domain", "experience"]);
    drivers.push({
      driver: "Team & Domain Expertise",
      evidence: evidence || "Strong team capabilities",
      strength: "medium",
    });
  }

  return drivers;
}

function extractRelevantSnippet(text: string, keywords: string[]): string | null {
  const sentences = text.split(/[.!?\n]+/);
  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    if (keywords.some(kw => lower.includes(kw))) {
      const trimmed = sentence.trim();
      if (trimmed.length > 20 && trimmed.length < 200) {
        return trimmed;
      }
    }
  }
  return null;
}

interface StructuredRationale {
  description: string;
  highlights: string[];
  blocker: string;
  unlock: string;
  fullText: string;
}

function generateContextualRationale(companyName: string, context: Record<string, string>): string {
  const structured = generateStructuredRationale(companyName, context);

  // Store as JSON string that can be parsed by the frontend
  return JSON.stringify(structured);
}

function generateStructuredRationale(companyName: string, context: Record<string, string>): StructuredRationale {
  // Extract all context fields
  const companyDescription = context["company-description"] || context["business-model"] || "";
  const arrRevenue = context["arr-revenue"] || "";
  const financialProfile = context["financial-profile"] || "";
  const defensibility = context["defensibility"] || context["unfair-advantage"] || "";
  const geographyAndMarket = context["geography-and-market"] || "";
  const whyExitNow = context["why-exit-now"] || context["biggest-constraint"] || "";
  const exitTimeline = context["exit-timeline"] || "";

  // Parse out specific data points from the intake
  const metrics = extractAllMetrics(companyDescription, financialProfile, arrRevenue);
  const customers = extractCustomerInfo(companyDescription);
  const moats = extractMoats(defensibility);
  const constraint = parseConstraint(whyExitNow);
  const founderEnergy = extractFounderEnergyLevel(whyExitNow);

  // ===== DESCRIPTION =====
  // Clear, dense explanation of what this company does
  const description = buildDescription(companyName, companyDescription, customers);

  // ===== HIGHLIGHTS (3-5 specific, high-value points) =====
  const highlights = buildHighlights(metrics, customers, moats, financialProfile, companyDescription, defensibility);

  // ===== CONSTRAINT (honest, specific) =====
  const blocker = buildConstraint(constraint, founderEnergy, exitTimeline, metrics, whyExitNow);

  // ===== OPPORTUNITY (specific to this company's situation) =====
  const unlock = buildOpportunity(constraint, metrics, moats, companyDescription, defensibility, whyExitNow);

  // ===== FULL TEXT (for edit mode) =====
  let fullText = `**What We Do**\n${description}\n\n`;
  fullText += `**Why It Matters**\n`;
  highlights.forEach(h => {
    fullText += `- ${h}\n`;
  });
  fullText += `\n**The Constraint**\n${blocker}\n\n`;
  fullText += `**The Opportunity**\n${unlock}`;

  return {
    description,
    highlights: highlights.slice(0, 5),
    blocker,
    unlock,
    fullText,
  };
}

// =============================================================================
// NEW HELPER FUNCTIONS - Quality-focused extraction and generation
// =============================================================================

interface ParsedMetrics {
  arr: string | null;
  arrNum: number;
  growth: string | null;
  retention: string | null;
  retentionNum: number;
  grossMargin: string | null;
  ebitda: string | null;
  runway: string | null;
  customers: string | null;
  customersNum: number;
}

function extractAllMetrics(companyDesc: string, financialProfile: string, arrRevenue: string): ParsedMetrics {
  const combined = `${companyDesc} ${financialProfile}`.toLowerCase();
  const result: ParsedMetrics = {
    arr: null,
    arrNum: 0,
    growth: null,
    retention: null,
    retentionNum: 0,
    grossMargin: null,
    ebitda: null,
    runway: null,
    customers: null,
    customersNum: 0,
  };

  // ARR from dedicated field
  if (arrRevenue) {
    const cleanRevenue = arrRevenue.replace(/,/g, '');
    const num = parseFloat(cleanRevenue);
    if (!isNaN(num) && num > 0) {
      result.arrNum = num;
      if (num >= 1000000) {
        result.arr = `$${(num / 1000000).toFixed(1)}M`;
      } else if (num >= 1000) {
        result.arr = `$${Math.round(num / 1000)}K`;
      } else {
        result.arr = `$${num}`;
      }
    }
  }

  // ARR from text if not from field
  if (!result.arr) {
    const arrMatch = combined.match(/\$?([\d.,]+)\s*(m|mm|k)?\s*arr/i);
    if (arrMatch) {
      const amount = parseFloat(arrMatch[1].replace(/,/g, ''));
      const unit = (arrMatch[2] || '').toLowerCase();
      if (unit === 'm' || unit === 'mm') {
        result.arr = `$${amount}M`;
        result.arrNum = amount * 1000000;
      } else if (unit === 'k') {
        result.arr = `$${amount}K`;
        result.arrNum = amount * 1000;
      } else if (amount >= 1000000) {
        result.arr = `$${(amount / 1000000).toFixed(1)}M`;
        result.arrNum = amount;
      }
    }
  }

  // Growth rate
  const growthMatch = combined.match(/([\d]+)\s*%?\s*(?:yoy|year.over.year|growth|growing)/i);
  if (growthMatch) {
    result.growth = `${growthMatch[1]}%`;
  }

  // Retention / NRR
  const retMatch = combined.match(/([\d]+)\s*%?\s*(?:nrr|net\s*retention|logo\s*retention|retention)/i);
  if (retMatch) {
    result.retention = `${retMatch[1]}%`;
    result.retentionNum = parseInt(retMatch[1]);
  }

  // Zero churn check
  if (combined.includes("zero churn") || combined.includes("0% churn") || combined.includes("100% retention")) {
    if (!result.retention) {
      result.retention = "100%";
      result.retentionNum = 100;
    }
  }

  // Gross margin
  const marginMatch = combined.match(/gross\s*margin[:\s]*([\d]+)\s*%/i);
  if (marginMatch) {
    result.grossMargin = `${marginMatch[1]}%`;
  }

  // EBITDA
  const ebitdaMatch = combined.match(/ebitda[:\s]*(-?[\d]+)\s*%/i);
  if (ebitdaMatch) {
    result.ebitda = `${ebitdaMatch[1]}%`;
  }

  // Runway
  const runwayMatch = combined.match(/([\d]+)\s*months?\s*runway/i);
  if (runwayMatch) {
    result.runway = `${runwayMatch[1]} months`;
  }

  // Customer count
  const custMatch = combined.match(/([\d,]+)\s*(?:customers?|clients?|logos?|banks?|enterprises?)/i);
  if (custMatch) {
    const num = parseInt(custMatch[1].replace(/,/g, ''));
    result.customers = `${num}`;
    result.customersNum = num;
  }

  return result;
}

interface CustomerInfo {
  type: string | null;  // B2B, B2C, Enterprise, etc.
  segment: string | null;  // Banks, Insurance, Retail, etc.
  topLogos: string[];
  concentration: string | null;
}

function extractCustomerInfo(companyDesc: string): CustomerInfo {
  const result: CustomerInfo = {
    type: null,
    segment: null,
    topLogos: [],
    concentration: null,
  };

  const lower = companyDesc.toLowerCase();

  // Customer type
  if (lower.includes("enterprise") || lower.includes("b2b enterprise")) {
    result.type = "Enterprise B2B";
  } else if (lower.includes("b2b")) {
    result.type = "B2B";
  } else if (lower.includes("b2c") || lower.includes("consumer")) {
    result.type = "B2C";
  }

  // Customer segment
  if (lower.includes("bank")) result.segment = "Banks";
  else if (lower.includes("insurance") || lower.includes("carrier")) result.segment = "Insurance";
  else if (lower.includes("enterprise")) result.segment = "Enterprise";
  else if (lower.includes("retail")) result.segment = "Retail";

  // Extract named customers (look for patterns like "Top customers: X, Y, Z")
  const customerPatterns = [
    /top\s*customers?[:\s]*([^.]+)/i,
    /customers?[:\s]*([A-Z][a-zA-Z]+(?:\s*\([^)]+\))?(?:,\s*[A-Z][a-zA-Z]+(?:\s*\([^)]+\))?)*)/,
    /(?:including|such as)\s*([A-Z][a-zA-Z]+(?:,\s*[A-Z][a-zA-Z]+)*)/i,
  ];

  for (const pattern of customerPatterns) {
    const match = companyDesc.match(pattern);
    if (match && match[1]) {
      // Extract company names (capitalized words)
      const names = match[1].match(/[A-Z][a-zA-Z]+(?:\s+[A-Z]?[a-zA-Z]+)?/g);
      if (names) {
        result.topLogos = names.slice(0, 4).filter(n =>
          n.length > 2 && !["Top", "Key", "Main", "Including", "Such", "Bank", "The"].includes(n)
        );
      }
      break;
    }
  }

  // Customer concentration
  const concMatch = companyDesc.match(/top\s*(\d)\s*(?:customers?)?.*?(\d+)%/i);
  if (concMatch) {
    result.concentration = `Top ${concMatch[1]} = ${concMatch[2]}% of revenue`;
  }

  return result;
}

interface MoatInfo {
  hasPatents: boolean;
  hasProprietaryData: boolean;
  hasLicenses: boolean;
  hasIntegrations: boolean;
  hasSwitchingCosts: boolean;
  description: string | null;
}

function extractMoats(defensibility: string): MoatInfo {
  const lower = defensibility.toLowerCase();

  const result: MoatInfo = {
    hasPatents: lower.includes("patent"),
    hasProprietaryData: lower.includes("proprietary") && lower.includes("data"),
    hasLicenses: lower.includes("license") || lower.includes("mga") || lower.includes("regulatory"),
    hasIntegrations: lower.includes("integration") || lower.includes("certified"),
    hasSwitchingCosts: lower.includes("switching cost") || lower.includes("sticky"),
    description: null,
  };

  // Extract most compelling moat description
  const sentences = defensibility.split(/[.!?\n]+/).filter(s => s.trim().length > 20);
  if (sentences.length > 0) {
    // Find the most specific sentence (has numbers or specific claims)
    const specific = sentences.find(s =>
      /\d/.test(s) || s.toLowerCase().includes("proprietary") || s.toLowerCase().includes("patent")
    );
    result.description = (specific || sentences[0]).trim();
  }

  return result;
}

interface ConstraintInfo {
  type: "distribution" | "capital" | "talent" | "time" | "relationships" | "unknown";
  description: string;
  founderEnergy: number | null;
}

function parseConstraint(whyExitNow: string): ConstraintInfo {
  const lower = whyExitNow.toLowerCase();

  let type: ConstraintInfo["type"] = "unknown";
  let description = "";

  if (lower.includes("distribution") || lower.includes("sales") || lower.includes("enterprise sales") || lower.includes("sales cycles")) {
    type = "distribution";
    description = "Enterprise sales is the bottleneck — long cycles, limited BD capacity.";
  } else if (lower.includes("capital") || lower.includes("funding") || lower.includes("runway")) {
    type = "capital";
    description = "Growth requires capital that's expensive to raise independently.";
  } else if (lower.includes("team") || lower.includes("hiring") || lower.includes("talent")) {
    type = "talent";
    description = "Scaling requires specialized talent that's hard to attract as a standalone.";
  } else if (lower.includes("energy") || lower.includes("tired") || lower.includes("burned") || lower.includes("exhausted")) {
    type = "time";
    description = "After years of building, the founder is ready for the right partnership.";
  } else if (lower.includes("bank") || lower.includes("relationship") || lower.includes("partner")) {
    type = "relationships";
    description = "Growth depends on relationships that take years to develop.";
  } else {
    // Try to extract from text
    const firstSentence = whyExitNow.split(/[.!?\n]/)[0].trim();
    if (firstSentence.length > 20 && firstSentence.length < 200) {
      description = firstSentence;
    } else {
      description = "The company has proven the model but needs resources to scale.";
    }
  }

  // Extract founder energy level
  let founderEnergy: number | null = null;
  const energyMatch = whyExitNow.match(/energy[:\s]*(\d+)\s*\/\s*10/i);
  if (energyMatch) {
    founderEnergy = parseInt(energyMatch[1]);
  }

  return { type, description, founderEnergy };
}

function extractFounderEnergyLevel(whyExitNow: string): number | null {
  const match = whyExitNow.match(/energy[:\s]*(\d+)\s*\/\s*10/i);
  return match ? parseInt(match[1]) : null;
}

function buildDescription(companyName: string, companyDesc: string, customers: CustomerInfo): string {
  // Clean up the description
  let clean = companyDesc
    .replace(/\*\*/g, '')  // Remove markdown
    .replace(/\n+/g, ' ')  // Normalize newlines
    .trim();

  // Get first 2-3 meaningful sentences
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(s => s.length > 20);

  if (sentences.length === 0) {
    return `${companyName} provides solutions for ${customers.segment || "businesses"}.`;
  }

  // Use first sentence as is (it usually explains what they do)
  let desc = sentences[0].trim();
  if (!desc.endsWith('.')) desc += '.';

  // Add second sentence if it's explanatory (not a list)
  if (sentences.length > 1) {
    const second = sentences[1].trim();
    if (second.length > 30 && second.length < 200 && !second.includes(':')) {
      desc += ' ' + (second.endsWith('.') ? second : second + '.');
    }
  }

  return desc;
}

function buildHighlights(
  metrics: ParsedMetrics,
  customers: CustomerInfo,
  moats: MoatInfo,
  financialProfile: string,
  companyDesc: string,
  defensibility: string
): string[] {
  const highlights: string[] = [];
  const allText = `${companyDesc} ${financialProfile} ${defensibility}`.toLowerCase();

  // ==========================================================================
  // 1. TRACTION - Lead with revenue + growth or retention
  // ==========================================================================
  if (metrics.arr) {
    // Look for growth rate in text
    const growthMatch = allText.match(/(\d+)\s*\+?\s*%?\s*(?:yoy|year.over.year|growth|growing)/i);
    const growth = growthMatch ? growthMatch[1] : metrics.growth?.replace('%', '');

    if (growth && parseInt(growth) >= 50) {
      highlights.push(`**${metrics.arr} ARR** growing **${growth}%+ YoY** — exceptional growth trajectory`);
    } else if (growth && parseInt(growth) >= 30) {
      highlights.push(`**${metrics.arr} ARR** growing **${growth}% YoY** — strong product-market fit`);
    } else {
      highlights.push(`**${metrics.arr} ARR** with enterprise customers validates the model`);
    }
  }

  // ==========================================================================
  // 2. RETENTION / CHURN - Critical signal
  // ==========================================================================
  const hasZeroChurn = allText.includes("zero churn") || allText.includes("0% churn") ||
                       allText.includes("100% logo retention") || allText.includes("100% retention");

  if (hasZeroChurn) {
    // Look for time period
    const yearsMatch = allText.match(/(\d+)\s*years?/i);
    if (yearsMatch) {
      highlights.push(`**100% logo retention** — zero customer churn in ${yearsMatch[1]} years`);
    } else {
      highlights.push(`**100% logo retention** — zero customer churn demonstrates product stickiness`);
    }
  } else if (metrics.retention && metrics.retentionNum >= 100) {
    highlights.push(`**${metrics.retention} net revenue retention** — customers expand over time`);
  }

  // ==========================================================================
  // 3. ENTERPRISE CUSTOMERS - Extract specific logos with details
  // ==========================================================================
  // Look for customer patterns like "ING Bank ($300K/yr, 200K users)"
  const customerMatches = companyDesc.match(/([A-Z][a-zA-Z]+(?:\s+[A-Z]?[a-zA-Z]+)?)\s*\(\$[\d,]+K?\/yr[^)]*\)/g);
  if (customerMatches && customerMatches.length > 0) {
    const logos = customerMatches.slice(0, 3).map(m => m.split('(')[0].trim());
    highlights.push(`**Enterprise customers** including ${logos.join(', ')} with $150-300K+ contracts`);
  } else if (customers.topLogos.length > 0) {
    highlights.push(`**Enterprise customers** including ${customers.topLogos.slice(0, 3).join(', ')}`);
  }

  // ==========================================================================
  // 4. PROPRIETARY DATA - Extract specific numbers
  // ==========================================================================
  // Look for patterns like "850K users" or "proprietary dataset: 850K users"
  const dataMatch = defensibility.match(/(\d+[KkMm]?\+?)\s*users?/i) ||
                    companyDesc.match(/(\d+[KkMm]?\+?)\s*users?/i);
  const conversionMatch = defensibility.match(/(\d+)-?(\d+)?%\s*conversion/i);

  if (dataMatch) {
    let dataHighlight = `**Proprietary dataset** from ${dataMatch[1]} users`;
    if (conversionMatch) {
      const convRate = conversionMatch[2] ? `${conversionMatch[1]}-${conversionMatch[2]}%` : `${conversionMatch[1]}%`;
      dataHighlight += ` — ${convRate} conversion rate (industry-leading)`;
    } else {
      dataHighlight += ` — unique behavioral data competitors can't replicate`;
    }
    highlights.push(dataHighlight);
  }

  // ==========================================================================
  // 5. COMPLIANCE / REGULATORY APPROVALS - Specific jurisdictions
  // ==========================================================================
  // Look for patterns like "SEC", "FCA", "compliance-approved in US, EU, UK"
  const complianceJurisdictions: string[] = [];
  if (allText.includes('sec')) complianceJurisdictions.push('SEC (US)');
  if (allText.includes('fca')) complianceJurisdictions.push('FCA (UK)');
  if (allText.includes('eu') && allText.includes('compliance')) complianceJurisdictions.push('EU');
  if (allText.includes('mifid')) complianceJurisdictions.push('MiFID II');

  // Look for time to achieve
  const complianceTimeMatch = allText.match(/took\s*(\d+)\s*months?/i);

  if (complianceJurisdictions.length >= 2) {
    let complianceHighlight = `**Compliance-approved** in ${complianceJurisdictions.join(', ')}`;
    if (complianceTimeMatch) {
      complianceHighlight += ` — took ${complianceTimeMatch[1]} months to build`;
    }
    highlights.push(complianceHighlight);
  }

  // ==========================================================================
  // 6. INTEGRATIONS - Specific platforms
  // ==========================================================================
  const integrationPlatforms: string[] = [];
  if (allText.includes('fis') && (allText.includes('integration') || allText.includes('certified'))) {
    integrationPlatforms.push('FIS');
  }
  if (allText.includes('fiserv') && (allText.includes('integration') || allText.includes('certified'))) {
    integrationPlatforms.push('Fiserv');
  }
  if (allText.includes('guidewire')) integrationPlatforms.push('Guidewire');
  if (allText.includes('duck creek')) integrationPlatforms.push('Duck Creek');

  if (integrationPlatforms.length > 0) {
    highlights.push(`**${integrationPlatforms.join(' and ')} integration certified** — banks are sticky once integrated`);
  }

  // ==========================================================================
  // 7. UNIT ECONOMICS - Gross margin, LTV:CAC
  // ==========================================================================
  if (metrics.grossMargin && parseInt(metrics.grossMargin) >= 75) {
    highlights.push(`**${metrics.grossMargin} gross margin** — pure software economics`);
  }

  // LTV:CAC ratio
  const ltvCacMatch = allText.match(/ltv\s*:\s*cac\s*:?\s*(\d+)\s*:\s*1/i) ||
                      allText.match(/(\d+)\s*:\s*1\s*ltv/i);
  if (ltvCacMatch && parseInt(ltvCacMatch[1]) >= 5) {
    highlights.push(`**${ltvCacMatch[1]}:1 LTV:CAC** — healthy unit economics despite long sales cycles`);
  }

  // ==========================================================================
  // 8. UNIQUE PRODUCT CAPABILITIES
  // ==========================================================================
  // Look for unique product features
  const hasWhiteLabel = allText.includes('white-label') || allText.includes('white label');
  const hasGamification = allText.includes('gamif');
  const hasBrokerageIntegration = allText.includes('brokerage integration');

  const capabilities: string[] = [];
  if (hasWhiteLabel) capabilities.push('white-label platform');
  if (hasGamification) capabilities.push('gamified learning');
  if (hasBrokerageIntegration) capabilities.push('brokerage integration');

  if (capabilities.length >= 2 && highlights.length < 5) {
    highlights.push(`**Full-stack solution**: ${capabilities.join(', ')} — not just point solution`);
  }

  // ==========================================================================
  // 9. REVENUE MODEL - Recurring + conversion share
  // ==========================================================================
  const hasRecurring = allText.includes('platform fee') || allText.includes('subscription') || allText.includes('arr');
  const hasConversionShare = allText.includes('conversion') && (allText.includes('share') || allText.includes('revenue'));

  if (hasRecurring && hasConversionShare && highlights.length < 6) {
    highlights.push(`**Dual revenue model**: platform fees + conversion revenue share — aligned incentives with customers`);
  }

  // Filter out any empty or malformed highlights, cap at 5
  return highlights
    .filter(h => h.length > 20 && !h.includes('**:') && !h.includes('**: '))
    .slice(0, 5);
}

function buildConstraint(
  constraint: ConstraintInfo,
  founderEnergy: number | null,
  exitTimeline: string,
  metrics: ParsedMetrics,
  whyExitNow: string
): string {
  const parts: string[] = [];
  const lower = whyExitNow.toLowerCase();

  // First acknowledge what's working - be specific
  if (metrics.arr) {
    const achievements: string[] = [`${metrics.arr} ARR`];
    if (metrics.retention && metrics.retentionNum === 100) {
      achievements.push('zero churn');
    }
    if (metrics.grossMargin && parseInt(metrics.grossMargin) >= 80) {
      achievements.push(`${metrics.grossMargin} margins`);
    }
    parts.push(`The model works: ${achievements.join(', ')}.`);
  }

  // Extract specific constraint details from the text
  // Look for sales cycle mentions
  const salesCycleMatch = lower.match(/(\d+)[-–]?(\d+)?\s*months?\s*(?:each|cycle|sales)/i);
  const runwayMatch = lower.match(/(\d+)\s*months?\s*runway/i);

  // Now the actual constraint - be specific to what they said
  switch (constraint.type) {
    case "distribution":
      if (salesCycleMatch) {
        const cycleLength = salesCycleMatch[2] ? `${salesCycleMatch[1]}-${salesCycleMatch[2]}` : salesCycleMatch[1];
        parts.push(`The constraint is distribution: ${cycleLength}-month sales cycles mean the team can only run a few active deals at once. Selling one-by-one is exhausting.`);
      } else {
        parts.push(`The constraint is distribution: enterprise sales cycles are long and the team can only run a few active deals at once.`);
      }
      break;
    case "capital":
      if (runwayMatch) {
        parts.push(`With ${runwayMatch[1]} months runway, another raise is possible but doesn't solve the core problem. More capital extends the timeline but doesn't change the growth bottleneck.`);
      } else {
        parts.push(`Growth requires capital, but fundraising doesn't solve the underlying constraint — it just extends the runway.`);
      }
      break;
    case "talent":
      parts.push(`Scaling requires specialized talent that's hard to attract as a standalone. The team is lean and stretched.`);
      break;
    case "relationships":
      // Look for specific platform mentions
      const platformMatch = whyExitNow.match(/(FIS|Fiserv|Guidewire|platform)/i);
      if (platformMatch) {
        parts.push(`Growth is gated by bank relationships that take years to build. A platform like ${platformMatch[1]} could deploy this across thousands of customers instantly.`);
      } else {
        parts.push(`Growth depends on relationships that take years to develop independently.`);
      }
      break;
    case "time":
      parts.push(`After years of building, the team is ready for the right partnership rather than another multi-year grind.`);
      break;
    default:
      parts.push(constraint.description);
  }

  // Founder energy - be direct
  if (founderEnergy !== null && founderEnergy <= 6) {
    parts.push(`Founder energy: ${founderEnergy}/10. There's capacity to execute a transition, but not appetite for another 3-5 year independent build.`);
  }

  return parts.join(' ');
}

function buildOpportunity(
  constraint: ConstraintInfo,
  metrics: ParsedMetrics,
  moats: MoatInfo,
  companyDesc: string,
  defensibility: string,
  whyExitNow: string
): string {
  const parts: string[] = [];
  const allText = `${companyDesc} ${defensibility} ${whyExitNow}`.toLowerCase();

  // ==========================================================================
  // WHAT THE ACQUIRER GETS - Be very specific
  // ==========================================================================
  const acquirerGets: string[] = [];

  // Revenue
  if (metrics.arr) {
    acquirerGets.push(`${metrics.arr} of proven revenue`);
  }

  // Data asset - extract specific numbers
  const userDataMatch = defensibility.match(/(\d+[KkMm]?\+?)\s*users?/i);
  if (userDataMatch) {
    acquirerGets.push(`proprietary dataset from ${userDataMatch[1]} users`);
  } else if (moats.hasProprietaryData) {
    acquirerGets.push("proprietary data assets");
  }

  // Compliance/regulatory
  const complianceMatch = allText.match(/compliance.approved.*?(US|EU|UK|SEC|FCA)/gi);
  if (complianceMatch && complianceMatch.length > 0) {
    acquirerGets.push("multi-jurisdiction compliance approvals");
  } else if (moats.hasLicenses) {
    acquirerGets.push("regulatory licenses");
  }

  // Integrations
  const integrations: string[] = [];
  if (allText.includes('fis') && allText.includes('integration')) integrations.push('FIS');
  if (allText.includes('fiserv') && allText.includes('integration')) integrations.push('Fiserv');
  if (integrations.length > 0) {
    acquirerGets.push(`${integrations.join('/')} certifications`);
  }

  // Zero churn
  if (allText.includes('zero churn') || allText.includes('100% retention')) {
    acquirerGets.push("a product with zero customer churn");
  }

  if (acquirerGets.length > 0) {
    parts.push(`The right acquirer gets ${acquirerGets.slice(0, 3).join(", ")}.`);
  }

  // ==========================================================================
  // WHAT THE COMPANY GETS - Tied to their specific constraint
  // ==========================================================================

  // Look for specific platform mentions in why-exit-now
  const platformMatch = whyExitNow.match(/(FIS|Fiserv|Guidewire|platform)/gi);
  const scaleMatch = whyExitNow.match(/thousands?\s*(?:of)?\s*(?:banks?|customers?|clients?)/i);

  switch (constraint.type) {
    case "distribution":
      if (platformMatch && scaleMatch) {
        parts.push(`In return: instant deployment across the acquirer's existing customer base. A platform like ${platformMatch[0]} could roll this out to thousands of banks overnight.`);
      } else if (scaleMatch) {
        parts.push(`In return: instant access to ${scaleMatch[0]} instead of selling one-by-one.`);
      } else {
        parts.push(`In return: established distribution that would take years to build independently.`);
      }
      parts.push(`Banks are sticky once integrated — the acquirer's existing relationships become instant deployment opportunities.`);
      break;
    case "capital":
      parts.push(`In return: resources to accelerate without the fundraising distraction.`);
      parts.push(`More capital doesn't solve distribution; the right partner has both.`);
      break;
    case "relationships":
      if (platformMatch) {
        parts.push(`In return: ${platformMatch[0]}'s existing bank relationships become deployment channels.`);
      } else {
        parts.push(`In return: established relationships that unlock new markets instantly.`);
      }
      parts.push(`What takes a startup years to build, the right acquirer already has.`);
      break;
    default:
      parts.push(`In return: scale and distribution that are impossible to build independently.`);
      parts.push(`The right partner has already solved the constraint that limits growth.`);
  }

  return parts.join(' ');
}

// =============================================================================
// BUYER CATEGORY GENERATION (Moved from /api/rationale/confirm)
// =============================================================================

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
  ctx: Record<string, string>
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

  // Combine all available context for sector detection
  const combined = `${companyDescription} ${financialProfile} ${geographyMarket} ${defensibility} ${whyExitNow} ${businessModel} ${customers} ${traction} ${competitive} ${uniqueAssets} ${constraint} ${ecosystem} ${warmBuyers}`.toLowerCase();

  console.log("[generateBuyerCategories] Combined context length:", combined.length);

  // Extract key metrics for visceral descriptions
  const metrics = extractBuyerMetrics(traction);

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
      fitScore: calculateBuyerFitScore(combined, ["carrier", "mga", "premium", "underwriting", "compliance", "policy"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "carrier", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "insurance"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "insurance"),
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
      fitScore: calculateBuyerFitScore(combined, ["integration", "api", "platform", "data"]) - 5,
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
  }

  if (isCrypto) {
    categories.push({
      name: "Payment Networks (Visa, Mastercard, Stripe)",
      description: `Traditional payments giants racing to own crypto rails before it's table stakes. Your licenses took ${metrics.licensingTime || "years"}—they'd buy vs. wait.`,
      fitScore: calculateBuyerFitScore(combined, ["payment", "fiat", "compliance", "license", "bank"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "payments", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "crypto"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "crypto"),
      exampleBuyers: [
        { name: "Visa", rationale: "Accelerating crypto strategy—bought CurrencyCloud", maActivity: "Active crypto infrastructure buildout" },
        { name: "Mastercard", rationale: "Acquired CipherTrace for compliance, needs on-ramp", maActivity: "Building crypto rails through M&A" },
        { name: "Stripe", rationale: "Re-entering crypto after pause, needs compliant infrastructure", maActivity: "Major crypto product investment" },
      ],
      archetypeId: "distribution-play",
      qualifierIds: [],
    });
  }

  if (isEnergy) {
    categories.push({
      name: "Storage Integrators (Stem, Fluence)",
      description: `Companies deploying ${metrics.capacity || "GWh of"} batteries want to own the intelligence layer that makes them perform.`,
      fitScore: calculateBuyerFitScore(combined, ["storage", "battery", "mwh", "gwh", "optimization", "monitoring"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "storage", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "energy"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "energy"),
      exampleBuyers: [
        { name: "Stem Inc", rationale: "Building Athena platform—acquired AlsoEnergy for monitoring", maActivity: "Public, actively acquiring software" },
        { name: "Fluence (Siemens/AES)", rationale: "Software differentiation for hardware projects", maActivity: "Nispera acquisition, building AI capabilities" },
        { name: "Tesla Energy", rationale: "Megapack ecosystem—may want intelligence layer", maActivity: "Vertical integration strategy" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  if (isFintech && !isInsurance && !isCrypto) {
    categories.push({
      name: "Banking Platform Vendors (FIS, Fiserv)",
      description: `Platform companies with 1000+ bank relationships who could roll you out as a feature tomorrow.`,
      fitScore: calculateBuyerFitScore(combined, ["bank", "platform", "integration", "api", "compliance"]),
      fitReasoning: buildBuyerVisceralFitReasoning(companyName, metrics, "platform", constraint),
      strengths: extractBuyerStrengthsWithNumbers(ctx, metrics, "fintech"),
      gaps: extractBuyerGapsAvoidingContradiction(ctx, categories, "fintech"),
      exampleBuyers: [
        { name: "FIS", rationale: "Adding engagement capabilities to core banking", maActivity: "Worldpay, regular capability acquisitions" },
        { name: "Fiserv", rationale: "Building out digital banking platform", maActivity: "First Data, Finxact acquisitions" },
        { name: "Jack Henry", rationale: "Expanding digital capabilities for community banks", maActivity: "Strategic technology investments" },
      ],
      archetypeId: "capability-unlock",
      qualifierIds: [],
    });
  }

  // ==========================================================================
  // PE PLATFORMS - Only add if company has revenue/metrics that make sense
  // ==========================================================================

  const hasRealRevenue = metrics.revenue || metrics.arr || combined.includes("$") && combined.includes("arr");
  const hasGrowth = metrics.growth || combined.includes("growth");
  const hasProfitSignals = combined.includes("profit") || combined.includes("margin") || combined.includes("ebitda");

  if (hasRealRevenue && (hasGrowth || hasProfitSignals)) {
    let peName = "PE-Backed Consolidators";
    let peDescription = `Private equity platforms in your space executing buy-and-build strategies.`;

    if (isInsurance) {
      peName = "Insurance Software Rollups";
      peDescription = `PE platforms consolidating insurance software—they add your ${metrics.arr || "revenue"} to their base and cross-sell.`;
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
      exampleBuyers: [
        { name: "Constellation Software", rationale: "Acquires vertical software", maActivity: "100+ acquisitions, long-term holder" },
        { name: "Vista Equity portfolio", rationale: "Software consolidation focus", maActivity: "Active platform building" },
      ],
      archetypeId: "merge-to-scale",
      qualifierIds: [],
    });
  }

  // Ensure we have at least some categories
  if (categories.length === 0) {
    console.log("[generateBuyerCategories] No sector-specific categories detected, adding generic fallback");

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

  // Sort by fit score
  return categories.sort((a, b) => b.fitScore - a.fitScore);
}

// =============================================================================
// Buyer Category Helper Functions
// =============================================================================

interface BuyerExtractedMetrics {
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

function extractBuyerMetrics(traction: string): BuyerExtractedMetrics {
  const metrics: BuyerExtractedMetrics = {};

  const arrMatch = traction.match(/\$[\d.]+[MKB]?\s*ARR/i);
  if (arrMatch) metrics.arr = arrMatch[0];

  const revenueMatch = traction.match(/\$[\d.]+[MKB]?\s*(revenue|run rate)/i);
  if (revenueMatch) metrics.revenue = revenueMatch[0];

  const growthMatch = traction.match(/(\d+)%\s*(YoY|year-over-year|growth|QoQ)/i);
  if (growthMatch) metrics.growth = growthMatch[0];

  const nrrMatch = traction.match(/(\d+)%\s*NRR/i);
  if (nrrMatch) metrics.nrr = nrrMatch[0];

  const retentionMatch = traction.match(/(\d+)%\s*(retention|logo retention)/i);
  if (retentionMatch) metrics.retention = retentionMatch[0];

  const engagementMatch = traction.match(/(\d+)%\s*(daily|weekly|monthly)?\s*(engagement|active|MAU)/i);
  if (engagementMatch) metrics.engagement = engagementMatch[0];

  const conversionMatch = traction.match(/(\d+)%\s*conversion/i);
  if (conversionMatch) metrics.conversion = conversionMatch[0];

  const capacityMatch = traction.match(/[\d.]+\s*(GWh|MWh|MW|GW)/i);
  if (capacityMatch) metrics.capacity = capacityMatch[0];

  return metrics;
}

function calculateBuyerFitScore(combined: string, keywords: string[]): number {
  let score = 58;
  const matches = keywords.filter(kw => combined.includes(kw)).length;
  score += matches * 7;
  const hashCode = combined.split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0);
  score += (Math.abs(hashCode) % 8);
  return Math.min(score, 88);
}

function buildBuyerVisceralFitReasoning(
  companyName: string,
  metrics: BuyerExtractedMetrics,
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

function extractBuyerStrengthsWithNumbers(
  ctx: Record<string, string>,
  metrics: BuyerExtractedMetrics,
  sector: string
): string[] {
  const strengths: string[] = [];
  const uniqueAssets = ctx["unique-assets"] || ctx["defensibility"] || "";

  if (metrics.arr) {
    strengths.push(`${metrics.arr} in recurring revenue`);
  }
  if (metrics.retention) {
    strengths.push(`${metrics.retention} customer retention`);
  }
  if (metrics.engagement) {
    strengths.push(`${metrics.engagement} user engagement`);
  }
  if (metrics.nrr) {
    strengths.push(`${metrics.nrr} net revenue retention`);
  }
  if (metrics.capacity) {
    strengths.push(`${metrics.capacity} under management`);
  }

  // Sector-specific defaults
  if (strengths.length < 3) {
    switch (sector) {
      case "insurance":
        strengths.push("MGA/regulatory licenses");
        strengths.push("Established carrier relationships");
        break;
      case "crypto":
        strengths.push("Multi-jurisdiction licensing");
        strengths.push("Direct banking relationships");
        break;
      case "energy":
        strengths.push("Battery performance dataset");
        strengths.push("Hardware-agnostic platform");
        break;
      case "fintech":
        strengths.push("Bank/fintech customer base");
        strengths.push("Compliance infrastructure");
        break;
    }
  }

  return strengths.slice(0, 4);
}

function extractBuyerGapsAvoidingContradiction(
  ctx: Record<string, string>,
  existingCategories: BuyerCategoryData[],
  sector: string
): string[] {
  const gaps: string[] = [];

  switch (sector) {
    case "insurance":
      gaps.push("Insurance M&A processes move slowly (6-12 months)");
      gaps.push("Regulatory approvals required for change of control");
      break;
    case "crypto":
      gaps.push("Market volatility affects deal timing and appetite");
      gaps.push("Regulatory uncertainty in crypto space");
      break;
    case "energy":
      gaps.push("Long utility/enterprise sales cycles (9-12 months)");
      gaps.push("Technical integration with legacy systems");
      break;
    case "fintech":
      gaps.push("Bank procurement and security review timelines");
      gaps.push("Intensive compliance due diligence");
      break;
    default:
      gaps.push("Integration complexity");
      gaps.push("Valuation alignment");
  }

  return gaps.slice(0, 3);
}
