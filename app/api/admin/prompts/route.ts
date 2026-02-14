/**
 * ADMIN PROMPTS API — Read-only view of all AI prompt content and output schemas
 *
 * GET /api/admin/prompts → List all prompts and schemas with metadata
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  MASTER_PROMPT,
  STAGE_2_BUYER_CATEGORIES_PROMPT,
  STAGE_3A_PREP_PROMPT,
  STAGE_3B_DEAL_PROMPT,
  STAGE_4A_VALUE_PROMPT,
  STAGE_4B_MARKET_PROMPT,
} from "@/lib/prompts";
import {
  BuyerUniverseResponseSchema,
  PrepRoadmapResponseSchema,
  DealStructureCoachingResponseSchema,
  CategoryDeepDiveResponseSchema,
  ExitDecisionMemoResponseSchema,
} from "@/lib/schemas";

function getPromptMetadata(
  name: string,
  description: string,
  content: string,
  stage: string
) {
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const charCount = content.length;
  const estimatedTokens = Math.ceil(charCount / 4);
  return { name, description, stage, content, wordCount, charCount, estimatedTokens };
}

function getSchemaMetadata(
  name: string,
  description: string,
  stage: string,
  sourceFile: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: Record<string, any>
) {
  const content = JSON.stringify(schema, null, 2);
  const fieldCount = Object.keys(schema).length;
  return { name, description, stage, sourceFile, content, fieldCount };
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const prompts = [
    getPromptMetadata(
      "Master Prompt",
      "Core identity, writing style, guardrails — sent on every AI call",
      MASTER_PROMPT,
      "master"
    ),
    getPromptMetadata(
      "Stage 2: Buyer Categories",
      "Identify WHO would acquire and WHY — generates 3-5 buyer categories",
      STAGE_2_BUYER_CATEGORIES_PROMPT,
      "stage-2"
    ),
    getPromptMetadata(
      "Stage 3A: Prep Roadmap",
      "Prepare founder for buyer conversations — strategic preparation items",
      STAGE_3A_PREP_PROMPT,
      "stage-3a"
    ),
    getPromptMetadata(
      "Stage 3B: Deal Structure",
      "Deal structure coaching — tension detection and negotiation leverage",
      STAGE_3B_DEAL_PROMPT,
      "stage-3b"
    ),
    getPromptMetadata(
      "Stage 4A: Per-Category Deep Dive",
      "Assembly prompt for one buyer category — value drivers analysis",
      STAGE_4A_VALUE_PROMPT,
      "stage-4a"
    ),
    getPromptMetadata(
      "Stage 4B: Decision Memo",
      "Board-ready comparison of top buyer categories",
      STAGE_4B_MARKET_PROMPT,
      "stage-4b"
    ),
  ];

  const schemas = [
    getSchemaMetadata(
      "BuyerUniverseResponseSchema",
      "Expected output for Stage 2 — buyer categories with fit scores, example buyers, and strategic logic",
      "stage-2",
      "lib/schemas/buyer-universe.ts",
      BuyerUniverseResponseSchema
    ),
    getSchemaMetadata(
      "PrepRoadmapResponseSchema",
      "Expected output for Stage 3A — prioritized prep actions with targets and negotiation prep",
      "stage-3a",
      "lib/schemas/prep-roadmap.ts",
      PrepRoadmapResponseSchema
    ),
    getSchemaMetadata(
      "DealStructureCoachingResponseSchema",
      "Expected output for Stage 3B — deal structure, tensions, leverage assessment, and mentor advice",
      "stage-3b",
      "lib/schemas/deal-structure-coaching.ts",
      DealStructureCoachingResponseSchema
    ),
    getSchemaMetadata(
      "CategoryDeepDiveResponseSchema",
      "Expected output for Stage 4A — core value drivers and synthesized summary",
      "stage-4a",
      "lib/schemas/category-deep-dive.ts",
      CategoryDeepDiveResponseSchema
    ),
    getSchemaMetadata(
      "ExitDecisionMemoResponseSchema",
      "Expected output for Stage 4B — board-ready memo with tradeoff matrix and recommendation",
      "stage-4b",
      "lib/schemas/exit-decision-memo.ts",
      ExitDecisionMemoResponseSchema
    ),
  ];

  return NextResponse.json({ prompts, schemas });
}
