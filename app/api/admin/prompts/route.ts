/**
 * ADMIN PROMPTS API — Read-only view of all AI prompt content
 *
 * GET /api/admin/prompts → List all prompts with metadata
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

  return NextResponse.json({ prompts });
}
