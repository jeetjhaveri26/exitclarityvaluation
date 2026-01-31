import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { generateRationaleWithAI, shouldUseAI } from "@/lib/ai-service";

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

    // Get the company for this user
    const company = await prisma.company.findUnique({
      where: { userId: session.user.id },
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

    // Always extract company name from business model (fresh from intake, not stale)
    const companyName = extractCompanyName(intakeContext["business-model"] || "", company.name);

    // Extract founder context from responses
    const founderContextData = {
      energyLevel: extractEnergyLevel(intakeContext["founder-situation"] || ""),
      timeHorizon: extractTimeHorizon(intakeContext["exit-timeline"] || ""),
      financialNeeds: undefined,
      biggestConstraint: intakeContext["biggest-constraint"] || undefined,
      dealPreferences: Prisma.DbNull,
      inboundInterest: intakeContext["inbound-interest"] || undefined,
      warmContacts: intakeContext["warm-buyers"] || undefined,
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

    // Update company with extracted info
    const sector = extractSector(intakeContext["business-model"] || "");
    const stage = extractStage(intakeContext["traction-metrics"] || "");

    await prisma.company.update({
      where: { id: company.id },
      data: {
        name: companyName,
        sector: sector || company.sector,
        stage: stage || company.stage,
        currentStep: "rationale",
      },
    });

    // Generate contextual acquisition rationale
    // Try AI first if available, fall back to template
    let rationaleText: string;
    let valueDrivers: Array<{ driver: string; evidence: string; strength: string }>;

    if (shouldUseAI()) {
      console.log("[Intake Process] Using AI for rationale generation...");
      try {
        const aiRationale = await generateRationaleWithAI(companyName, intakeContext);
        if (aiRationale) {
          // AI returns structured format, convert to JSON string for storage
          rationaleText = JSON.stringify({
            description: aiRationale.description,
            highlights: aiRationale.highlights,
            blocker: aiRationale.blocker,
            unlock: aiRationale.unlock,
            fullText: `**What We Do**\n${aiRationale.description}\n\n**Why It Matters**\n${aiRationale.highlights.map(h => `- ${h}`).join('\n')}\n\n**The Constraint**\n${aiRationale.blocker}\n\n**The Opportunity**\n${aiRationale.unlock}`,
          });
          // Extract value drivers from the actual intake (AI doesn't return these)
          valueDrivers = extractValueDrivers(intakeContext);
          console.log("[Intake Process] AI rationale generated successfully");
        } else {
          console.log("[Intake Process] AI returned null, falling back to template");
          rationaleText = generateContextualRationale(companyName, intakeContext);
          valueDrivers = extractValueDrivers(intakeContext);
        }
      } catch (error) {
        console.error("[Intake Process] AI generation failed, falling back to template:", error);
        rationaleText = generateContextualRationale(companyName, intakeContext);
        valueDrivers = extractValueDrivers(intakeContext);
      }
    } else {
      console.log("[Intake Process] AI not available, using template generation");
      rationaleText = generateContextualRationale(companyName, intakeContext);
      valueDrivers = extractValueDrivers(intakeContext);
    }

    // Upsert acquisition rationale
    await prisma.acquisitionRationale.upsert({
      where: { companyId: company.id },
      update: {
        rationaleText,
        valueDrivers,
        isConfirmed: false,
      },
      create: {
        companyId: company.id,
        rationaleText,
        valueDrivers,
        isConfirmed: false,
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to process intake" },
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

  const businessModel = context["business-model"] || "";
  const traction = context["traction-metrics"] || "";
  const competitive = context["competitive-position"] || "";
  const uniqueAssets = context["unique-assets"] || "";
  const customers = context["target-customers"] || "";
  const constraint = context["biggest-constraint"] || "";
  const ecosystem = context["ecosystem-peers"] || "";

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
  const businessModel = context["business-model"] || "";
  const traction = context["traction-metrics"] || "";
  const competitive = context["competitive-position"] || "";
  const uniqueAssets = context["unique-assets"] || "";
  const customers = context["target-customers"] || "";
  const constraint = context["biggest-constraint"] || "";
  const ecosystem = context["ecosystem-peers"] || "";
  const founderSituation = context["founder-situation"] || "";
  const exitTimeline = context["exit-timeline"] || "";

  // Extract metrics for use throughout
  const metrics = extractMetrics(traction);

  // ===== DESCRIPTION (Paul Graham style) =====
  // Like explaining to a smart friend: What it does, why it matters, how it fits into the world
  const description = generatePaulGrahamDescription(
    companyName,
    businessModel,
    customers,
    competitive,
    uniqueAssets,
    metrics
  );

  // ===== HIGHLIGHTS =====
  // Crisp, specific reasons this company is worth considering
  const highlights = generateHighlights(
    traction,
    competitive,
    uniqueAssets,
    customers,
    ecosystem,
    metrics
  );

  // ===== BLOCKER (Multi-factor, honest assessment) =====
  // Not verbatim - synthesize the real constraints including founder energy
  const blocker = generateConstraintAnalysis(
    constraint,
    founderSituation,
    exitTimeline,
    traction,
    metrics
  );

  // ===== UNLOCK (Insightful win-win) =====
  // What the right partner unlocks - make founders go "they get it"
  const unlock = generateOpportunityInsight(
    constraint,
    businessModel,
    competitive,
    uniqueAssets,
    ecosystem,
    metrics
  );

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
// Paul Graham-Style Description Generator
// =============================================================================

function generatePaulGrahamDescription(
  companyName: string,
  businessModel: string,
  customers: string,
  competitive: string,
  uniqueAssets: string,
  metrics: ReturnType<typeof extractMetrics>
): string {
  // Parse business model more carefully - preserve structure, handle colons
  // Split on actual sentence endings, not on colons or numbers
  const cleanModel = businessModel
    .replace(/\n\d+\.\s*/g, ' ')  // Remove numbered list markers
    .replace(/\*\*/g, '')          // Remove markdown bold
    .replace(/\n+/g, ' ')          // Normalize newlines
    .trim();

  // Extract first 2-3 meaningful sentences
  const sentences = cleanModel
    .split(/(?<=[.!?])\s+/)
    .filter(s => s.trim().length > 15)
    .slice(0, 3);

  // Build description with structure
  const parts: string[] = [];

  // Part 1: Core business (first sentence or two)
  if (sentences.length > 0) {
    // Use the first sentence as-is, it usually explains what they do
    let firstPart = sentences[0].trim();
    if (!firstPart.endsWith('.')) firstPart += '.';
    parts.push(firstPart);

    // If there's a second sentence that explains HOW (not just listing things), include it
    if (sentences.length > 1) {
      const second = sentences[1].trim();
      // Only include if it's explanatory, not a list
      if (second.length > 20 && second.length < 200 && !second.includes(':')) {
        parts.push(second.endsWith('.') ? second : second + '.');
      }
    }
  }

  // Part 2: Who they serve (synthesize from customers)
  if (customers) {
    const customerClean = customers.replace(/\*\*/g, '').replace(/\n+/g, ' ').trim();
    // Look for customer type in first line
    const customerMatch = customerClean.match(/(?:primary|target|key|main)?\s*(?:customers?)?[:\-\s]*([^.\n]+)/i);
    if (customerMatch && customerMatch[1] && customerMatch[1].length > 10 && customerMatch[1].length < 100) {
      const customerDesc = customerMatch[1].trim().toLowerCase();
      if (!parts.some(p => p.toLowerCase().includes(customerDesc.substring(0, 20)))) {
        parts.push(`The company primarily serves ${customerDesc}.`);
      }
    }
  }

  // Part 3: Traction proof (metrics make it real)
  if (metrics.arr || metrics.revenue) {
    const amount = metrics.arr || metrics.revenue;
    if (metrics.retention && parseFloat(metrics.retention) > 100) {
      parts.push(`At ${amount} with ${metrics.retention} net retention, the product clearly solves a real problem.`);
    } else if (metrics.growth && parseFloat(metrics.growth) > 30) {
      parts.push(`The business has reached ${amount}, growing ${metrics.growth} year-over-year.`);
    } else if (metrics.customers) {
      parts.push(`With ${amount} revenue and ${metrics.customers} customers, the model is validated.`);
    }
  }

  // Combine into 2-4 sentences max
  let description = parts.slice(0, 4).join(' ');

  // Final cleanup
  description = description
    .replace(/\s+/g, ' ')
    .replace(/\.\s*\./g, '.')
    .trim();

  // Fallback if empty
  if (!description || description.length < 30) {
    description = `${companyName} ${cleanModel.split(/[.!?]/)[0].trim().toLowerCase()}.`;
  }

  return description;
}

function extractCoreProduct(businessModel: string): string | null {
  const lower = businessModel.toLowerCase();

  // Look for product patterns
  const patterns = [
    /(?:provides?|offers?|builds?|develops?)\s+([^.]+?)(?:\s+(?:for|to|that)\s+)/i,
    /is\s+(?:a|an)\s+([^.]+?)(?:\s+(?:for|to|that)\s+)/i,
    /(?:platform|product|service|solution|tool|software)\s+(?:that|for|to)\s+([^.]+)/i,
  ];

  for (const pattern of patterns) {
    const match = businessModel.match(pattern);
    if (match && match[1] && match[1].length > 10 && match[1].length < 100) {
      return `provides ${match[1].trim().toLowerCase()}`;
    }
  }

  // Fallback: look for key verbs
  if (lower.includes("helps")) {
    const helpMatch = businessModel.match(/helps?\s+([^.]+?)(?:\.|$)/i);
    if (helpMatch) return `helps ${helpMatch[1].trim().toLowerCase()}`;
  }

  if (lower.includes("enables")) {
    const enableMatch = businessModel.match(/enables?\s+([^.]+?)(?:\.|$)/i);
    if (enableMatch) return `enables ${enableMatch[1].trim().toLowerCase()}`;
  }

  return null;
}

function extractTargetBuyer(customers: string): string | null {
  if (!customers) return null;

  // Look for customer type patterns
  const patterns = [
    /(?:primary|main|target|key)(?:\s+customers?)?\s*[-:]\s*([^.\n]+)/i,
    /(?:sells?\s+to|serves?|targets?)\s+([^.]+?)(?:\.|$)/i,
    /customers?\s+(?:are|include)\s+([^.]+?)(?:\.|$)/i,
  ];

  for (const pattern of patterns) {
    const match = customers.match(pattern);
    if (match && match[1] && match[1].length > 5 && match[1].length < 80) {
      return match[1].trim().toLowerCase();
    }
  }

  // Fallback: first meaningful line
  const firstLine = customers.split(/[.\n]/)[0].trim();
  if (firstLine.length > 10 && firstLine.length < 80) {
    return firstLine.toLowerCase();
  }

  return null;
}

function extractValueProposition(businessModel: string, competitive: string): string | null {
  const combined = businessModel + " " + competitive;

  // Look for "why this matters" signals
  const patterns = [
    /(?:this\s+)?(?:allows?|enables?|means?)\s+([^.]+?)(?:\.|$)/i,
    /(?:result|outcome|benefit)\s+(?:is|being)\s+([^.]+?)(?:\.|$)/i,
    /(?:instead\s+of|rather\s+than|unlike)\s+([^.]+?),\s*([^.]+?)(?:\.|$)/i,
  ];

  for (const pattern of patterns) {
    const match = combined.match(pattern);
    if (match && match[1]) {
      const prop = match[1].trim();
      if (prop.length > 20 && prop.length < 150) {
        return prop.charAt(0).toUpperCase() + prop.slice(1) + '.';
      }
    }
  }

  return null;
}

function extractDifferentiator(competitive: string, uniqueAssets: string): string | null {
  const combined = competitive + " " + uniqueAssets;
  const lower = combined.toLowerCase();

  // Look for differentiation signals
  if (lower.includes("proprietary") || lower.includes("patent")) {
    const match = combined.match(/(?:proprietary|patented?)\s+([^.]+?)(?:\.|$)/i);
    if (match && match[1]) {
      return `The proprietary ${match[1].trim().toLowerCase()} creates a defensible moat.`;
    }
  }

  if (lower.includes("only") || lower.includes("first")) {
    const match = combined.match(/(?:only|first)\s+([^.]+?)(?:\.|$)/i);
    if (match && match[1] && match[1].length < 100) {
      return match[0].trim().charAt(0).toUpperCase() + match[0].trim().slice(1);
    }
  }

  if (lower.includes("edge") || lower.includes("differentiat")) {
    const match = combined.match(/(?:our\s+)?(?:edge|differentiat[a-z]*)[:\s]+([^.]+?)(?:\.|$)/i);
    if (match && match[1]) {
      return match[1].trim().charAt(0).toUpperCase() + match[1].trim().slice(1) + '.';
    }
  }

  return null;
}

// =============================================================================
// Highlights Generator
// =============================================================================

function generateHighlights(
  traction: string,
  competitive: string,
  uniqueAssets: string,
  customers: string,
  ecosystem: string,
  metrics: ReturnType<typeof extractMetrics>
): string[] {
  const highlights: string[] = [];

  // Helper to validate a metric value exists and is meaningful
  const isValidMetric = (val: string | undefined): boolean => {
    if (!val) return false;
    // Check it's not empty or garbage like "$" or "$."
    return val.length > 1 && !val.match(/^\$\.?$/);
  };

  // 1. Lead with strongest traction metric - ONLY if valid
  if (isValidMetric(metrics.arr)) {
    if (isValidMetric(metrics.growth) && parseFloat(metrics.growth!) > 50) {
      highlights.push(`**${metrics.arr} ARR** growing **${metrics.growth} YoY** — clear product-market fit`);
    } else if (isValidMetric(metrics.retention) && parseFloat(metrics.retention!) > 100) {
      highlights.push(`**${metrics.arr} ARR** with **${metrics.retention} NRR** — customers expand over time`);
    } else {
      highlights.push(`**${metrics.arr} ARR** with paying customers validates market demand`);
    }
  } else if (isValidMetric(metrics.revenue)) {
    highlights.push(`**${metrics.revenue} revenue** proves customers will pay`);
  } else if (isValidMetric(metrics.customers)) {
    highlights.push(`**${metrics.customers}+ customers** using the product`);
  }

  // 2. Retention as separate highlight if strong and not already included
  if (isValidMetric(metrics.retention) && parseFloat(metrics.retention!) >= 100 && !highlights[0]?.includes('NRR')) {
    highlights.push(`**${metrics.retention} net retention** — existing customers expand, low churn`);
  }

  // 3. Defensibility / Moat
  const assetLower = (uniqueAssets + competitive).toLowerCase();
  if (assetLower.includes("proprietary") || assetLower.includes("patent")) {
    const snippet = extractRelevantSnippet(uniqueAssets || competitive, ["proprietary", "patent", "algorithm"]);
    if (snippet && snippet.length > 20 && snippet.length < 100) {
      highlights.push(`**Proprietary technology**: ${snippet}`);
    } else {
      highlights.push(`**Proprietary technology** that would take competitors years to replicate`);
    }
  }

  if (assetLower.includes("data") && !highlights.some(h => h.toLowerCase().includes("data"))) {
    const dataSnippet = extractRelevantSnippet(uniqueAssets, ["data", "dataset"]);
    if (dataSnippet && dataSnippet.length > 20 && dataSnippet.length < 100) {
      highlights.push(`**Data moat**: ${dataSnippet}`);
    }
  }

  if (assetLower.includes("licen") || assetLower.includes("mga") || assetLower.includes("regulat")) {
    const licenseSnippet = extractRelevantSnippet(uniqueAssets || competitive, ["license", "mga", "regulatory", "compliance", "states"]);
    if (licenseSnippet && licenseSnippet.length > 15 && licenseSnippet.length < 100) {
      highlights.push(`**Regulatory moat**: ${licenseSnippet}`);
    } else if (assetLower.includes("mga") || assetLower.includes("license")) {
      highlights.push(`**Regulatory/licensing barriers** create defensible position`);
    }
  }

  // 4. Customer quality - extract actual logos
  const customerLower = customers.toLowerCase();
  if (customerLower.includes("enterprise") || customerLower.includes("fortune") || customerLower.includes("logo")) {
    // Try to extract actual customer names
    const logoMatch = customers.match(/(?:key\s+)?(?:logos?|customers?)[:\s]+([^.\n]+)/i);
    if (logoMatch && logoMatch[1] && logoMatch[1].length > 5) {
      const logos = logoMatch[1].trim();
      // Clean up markdown artifacts
      const cleanLogos = logos.replace(/\*\*/g, '').trim();
      if (cleanLogos.length > 5 && cleanLogos.length < 100) {
        highlights.push(`**Enterprise customers** including ${cleanLogos}`);
      }
    } else {
      highlights.push(`**Enterprise customer base** with high contract values`);
    }
  }

  // 5. Ecosystem/partnerships - extract meaningful relationships
  if (ecosystem && highlights.length < 5) {
    const ecosystemClean = ecosystem.replace(/\*\*/g, '').trim();
    // Look for carrier/partner relationships
    const partnerMatch = ecosystemClean.match(/(\d+)\s*(?:carrier|partner|integration)/i);
    if (partnerMatch) {
      highlights.push(`**${partnerMatch[1]} carrier/partner relationships** provide distribution leverage`);
    } else {
      const partnerSnippet = extractRelevantSnippet(ecosystem, ["partner", "integration", "relationship"]);
      if (partnerSnippet && partnerSnippet.length > 15 && partnerSnippet.length < 80) {
        highlights.push(`**Ecosystem position**: ${partnerSnippet}`);
      }
    }
  }

  // Filter: remove empty, too-short, or garbage highlights
  return highlights.filter(h => {
    if (!h || h.length < 20) return false;
    // Filter out highlights with broken markdown or missing values
    if (h.includes('$. ') || h.includes('**: -') || h.includes('**:  ')) return false;
    return true;
  });
}

// =============================================================================
// Constraint Analysis Generator
// =============================================================================

function generateConstraintAnalysis(
  constraint: string,
  founderSituation: string,
  exitTimeline: string,
  traction: string,
  metrics: ReturnType<typeof extractMetrics>
): string {
  const constraintParts: string[] = [];

  // Parse what the company HAS accomplished
  const accomplishments: string[] = [];
  if (metrics.arr || metrics.revenue) {
    accomplishments.push("validated the product and achieved revenue");
  } else if (metrics.customers) {
    accomplishments.push("built a customer base");
  }

  if (traction.toLowerCase().includes("retention") || traction.toLowerCase().includes("nrr")) {
    accomplishments.push("demonstrated strong retention");
  }

  // Start with acknowledgment of what's working
  if (accomplishments.length > 0) {
    constraintParts.push(`The company has ${accomplishments.join(" and ")}.`);
  }

  // Now analyze the actual constraint
  if (constraint) {
    const constraintLower = constraint.toLowerCase();

    // Distribution/Sales constraint
    if (constraintLower.includes("distribution") || constraintLower.includes("sales") ||
        constraintLower.includes("go-to-market") || constraintLower.includes("enterprise sales")) {
      constraintParts.push(
        `However, scaling requires enterprise sales capacity that's expensive to build. ` +
        `Each deal needs 6-12 months of relationship building, and the company can only run a few active BD processes at once.`
      );
    }
    // Capital constraint
    else if (constraintLower.includes("capital") || constraintLower.includes("fund") ||
             constraintLower.includes("runway") || constraintLower.includes("investment")) {
      constraintParts.push(
        `The constraint is capital — the company needs resources to accelerate the roadmap, ` +
        `but fundraising is a distraction from execution and comes with dilution.`
      );
    }
    // Team/Talent constraint
    else if (constraintLower.includes("team") || constraintLower.includes("hiring") ||
             constraintLower.includes("talent")) {
      constraintParts.push(
        `Scaling requires specialized talent that's hard to attract as an independent company. ` +
        `The company needs infrastructure and team capabilities that take years to build.`
      );
    }
    // Bank/Partner relationships
    else if (constraintLower.includes("bank") || constraintLower.includes("relationship") ||
             constraintLower.includes("partner")) {
      constraintParts.push(
        `Growth is gated by external relationships that take time to develop. ` +
        `Every new market or customer segment requires new partnerships, which creates friction.`
      );
    }
    // Generic constraint - use their words but add context
    else {
      const constraintClean = constraint.split(/[.!?\n]/)[0].trim();
      if (constraintClean.length > 20) {
        constraintParts.push(
          `The primary constraint is: ${constraintClean.toLowerCase()}. ` +
          `This limits how fast the company can grow even with perfect execution.`
        );
      }
    }
  }

  // Add founder situation if relevant (this is internal, not for buyers)
  const founderLower = founderSituation.toLowerCase();
  if (founderLower.includes("tired") || founderLower.includes("exhausted") ||
      founderLower.includes("burned") || founderLower.includes("fatigue")) {
    constraintParts.push(
      `Founder energy is a factor — after years of building, there's a desire to find the right partner rather than continue independently.`
    );
  } else if (founderLower.includes("moderate") || founderLower.includes("frustrated")) {
    constraintParts.push(
      `The team is capable but constrained — there's recognition that the right partnership could unlock faster progress.`
    );
  }

  // Add timeline pressure if relevant
  const timelineLower = exitTimeline.toLowerCase();
  if (timelineLower.includes("asap") || timelineLower.includes("6 month") ||
      timelineLower.includes("urgent")) {
    constraintParts.push(`There's also timeline pressure to find the right outcome.`);
  }

  // Combine or provide fallback
  if (constraintParts.length === 0) {
    return "The company has proven the model works, but needs access to resources, distribution, or scale that's difficult to achieve independently.";
  }

  return constraintParts.join(" ");
}

// =============================================================================
// Opportunity/Unlock Generator
// =============================================================================

function generateOpportunityInsight(
  constraint: string,
  businessModel: string,
  competitive: string,
  uniqueAssets: string,
  ecosystem: string,
  metrics: ReturnType<typeof extractMetrics>
): string {
  const constraintLower = constraint.toLowerCase();
  const parts: string[] = [];

  // Part 1: What the acquirer gets (be specific about the value)
  const acquirerGets: string[] = [];

  if (metrics.arr || metrics.revenue) {
    acquirerGets.push(`a proven ${metrics.arr || metrics.revenue} business`);
  }

  if (metrics.retention && parseFloat(metrics.retention) >= 100) {
    acquirerGets.push("a product customers love and expand with");
  }

  if (uniqueAssets.toLowerCase().includes("proprietary") || uniqueAssets.toLowerCase().includes("patent")) {
    acquirerGets.push("proprietary technology");
  }

  if (uniqueAssets.toLowerCase().includes("data")) {
    acquirerGets.push("valuable data assets");
  }

  if (uniqueAssets.toLowerCase().includes("licen") || uniqueAssets.toLowerCase().includes("regulat")) {
    acquirerGets.push("regulatory/licensing advantages");
  }

  // Part 2: What the company gets (tied to their constraint)
  let companyGets = "";
  if (constraintLower.includes("distribution") || constraintLower.includes("sales") ||
      constraintLower.includes("go-to-market")) {
    companyGets = "instant access to established distribution channels and enterprise relationships";
  } else if (constraintLower.includes("capital") || constraintLower.includes("fund")) {
    companyGets = "resources to accelerate the roadmap without the fundraising distraction";
  } else if (constraintLower.includes("team") || constraintLower.includes("hiring")) {
    companyGets = "access to specialized talent and operational infrastructure";
  } else if (constraintLower.includes("bank") || constraintLower.includes("relationship")) {
    companyGets = "established relationships that would take years to build independently";
  } else {
    companyGets = "scale and resources that are difficult to achieve independently";
  }

  // Part 3: The insight - why this is a good deal for both
  if (acquirerGets.length > 0) {
    parts.push(`The right acquirer gets ${acquirerGets.slice(0, 2).join(" and ")}.`);
  }

  parts.push(`In return, the company gets ${companyGets}.`);

  // Part 4: The "so what" — why this works
  if (constraintLower.includes("distribution") || constraintLower.includes("sales")) {
    parts.push(
      `For a platform with existing customer relationships, this is a capability add that's immediately deployable. ` +
      `Building it would take 2+ years and still lack the traction data. Acquisition is faster and de-risked.`
    );
  } else if (constraintLower.includes("capital") || constraintLower.includes("fund")) {
    parts.push(
      `A well-resourced acquirer can accelerate the roadmap significantly. ` +
      `They get innovation velocity; the company gets to focus on building without fundraising overhead.`
    );
  } else if (acquirerGets.includes("proprietary technology")) {
    parts.push(
      `The technology represents years of R&D that an acquirer would struggle to replicate. ` +
      `Acquisition is the shortcut — faster to market with proven capabilities.`
    );
  } else {
    parts.push(
      `This is a classic "better together" scenario: the company has built something valuable but hits a ceiling independently. ` +
      `The right acquirer has already solved that constraint and can unlock the full potential.`
    );
  }

  return parts.join(" ");
}

function extractMetrics(tractionText: string): { arr?: string; revenue?: string; customers?: string; growth?: string; retention?: string } {
  const text = tractionText.toLowerCase();
  const result: { arr?: string; revenue?: string; customers?: string; growth?: string; retention?: string } = {};

  // ARR matching
  const arrMatch = text.match(/\$?([\d.,]+)\s*(m|k|mm)?\s*arr/i);
  if (arrMatch) {
    const amount = arrMatch[1].replace(/,/g, '');
    const unit = (arrMatch[2] || '').toLowerCase();
    if (unit === 'm' || unit === 'mm') {
      result.arr = `$${amount}M`;
    } else if (unit === 'k') {
      result.arr = `$${amount}K`;
    } else {
      const num = parseFloat(amount);
      if (num >= 1000000) {
        result.arr = `$${(num / 1000000).toFixed(1)}M`;
      } else if (num >= 1000) {
        result.arr = `$${(num / 1000).toFixed(0)}K`;
      } else {
        result.arr = `$${amount}`;
      }
    }
  }

  // Revenue matching (if no ARR)
  if (!result.arr) {
    const revMatch = text.match(/\$?([\d.,]+)\s*(m|k|mm)?\s*(?:revenue|mrr)/i);
    if (revMatch) {
      const amount = revMatch[1].replace(/,/g, '');
      const unit = (revMatch[2] || '').toLowerCase();
      if (unit === 'm' || unit === 'mm') {
        result.revenue = `$${amount}M`;
      } else if (unit === 'k') {
        result.revenue = `$${amount}K`;
      } else {
        result.revenue = `$${amount}`;
      }
    }
  }

  // Customer count
  const custMatch = text.match(/([\d,]+)\s*(?:customer|client|user|enterprise|logo)/i);
  if (custMatch) {
    result.customers = custMatch[1].replace(/,/g, '');
  }

  // Retention
  const retMatch = text.match(/([\d.]+)%?\s*(?:retention|nrr|ndr)/i);
  if (retMatch) {
    result.retention = `${retMatch[1]}%`;
  }

  // Growth
  const growthMatch = text.match(/([\d.]+)%?\s*(?:growth|yoy|year.over.year|mom)/i);
  if (growthMatch) {
    result.growth = `${growthMatch[1]}%`;
  }

  return result;
}
