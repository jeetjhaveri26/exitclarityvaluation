import * as dotenv from "dotenv";
dotenv.config({ path: ".env", override: true });
import { generateBuyerThesisWithAI } from "../lib/ai-service";

async function test() {
  const ctx: Record<string, string> = {
    "company-description": "WellX operates a dual business model in insurtech: 1) Insurance MGA: We partner with carriers (Aflac, Cigna) to underwrite and distribute wellness-linked insurance products. Licensed in 12 US states. 2) SaaS Platform: White-label wellness engagement platform deployed to employer groups. Revenue: MGA commissions (40%) + platform fees PEPM (60%). 3 carrier partners, 45 employer groups, ~15,000 covered lives.",
    "financial-profile": "ARR: $2.8M. Gross margin: 65% blended (MGA lower, SaaS 80%+). EBITDA: 12% - profitable, self-sustaining. Positive cash flow since Q3 2024. No debt.",
    "defensibility": "Proprietary dataset: 3 years of behavioral data from 50K+ users linked to claims outcomes. 15-22% claims reduction in active wellness participants (validated by 2 carriers). MGA licenses in 12 states. Patent pending on wellness-claims correlation scoring.",
    "why-exit-now": "5 years in. Energy: 6/10 - carrier-by-carrier BD exhausting. Every new carrier = 6-9 month sales cycle. Can close 3-4 carriers/year max. A TPA with 50+ carrier relationships could deploy us across their book in months.",
    "exit-timeline": "Near-term (6-12 months)",
  };

  const strengths = [
    "Validated 15-22% claims reduction with carrier-grade proof",
    "MGA licenses create immediate revenue opportunity across TPA carrier network",
    "White-label ready platform built for carrier deployment",
  ];
  const gaps = [
    "Limited to 12 US states currently - expansion needed for national TPAs",
    "3 carrier partnerships vs TPA relationships with 30-50 carriers",
  ];
  const buyers = [
    { name: "Sedgwick", rationale: "Largest TPA facing margin pressure" },
    { name: "CorVel Corporation", rationale: "Public TPA building tech-enabled services" },
  ];

  console.log("Calling AI for buyer thesis...");
  const start = Date.now();
  const result = await generateBuyerThesisWithAI(
    "WellX",
    "PE-Backed TPAs Expanding Beyond Claims Processing",
    ctx,
    85,
    strengths,
    gaps,
    buyers,
    "TPAs are commoditizing on price and speed. Acquiring proven wellness-to-claims reduction tech gives them a differentiator their competitors cannot match."
  );
  const duration = Date.now() - start;
  console.log(`\nCompleted in ${duration}ms`);
  console.log(`Result length: ${result?.length || 0} chars`);
  console.log(`\n=== AI THESIS OUTPUT ===\n`);
  console.log(result || "NULL - AI call failed, would use rule-based fallback");
}

test().catch(console.error);
