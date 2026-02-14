/**
 * ADMIN FLOW DETAIL API — Lazy-load node data for the pipeline flow diagram
 *
 * GET /api/admin/flow/detail?type={nodeType}&companyId={companyId}&id={entityId}
 *
 * Supported types:
 *   intake         → All intake response data
 *   founder-context → Founder context fields
 *   category       → Full buyer category data
 *   prep-roadmap   → Prep roadmap for a category (via deep dive)
 *   deal-structure → Deal structure for a category (via deep dive)
 *   thesis         → Buyer thesis text for a category (via deep dive)
 *   memo           → Memo narrative + guidance
 */

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const companyId = searchParams.get("companyId");
  const id = searchParams.get("id"); // entity-specific ID (e.g. categoryId)

  if (!type || !companyId) {
    return NextResponse.json({ error: "type and companyId are required" }, { status: 400 });
  }

  try {
    switch (type) {
      case "intake": {
        const responses = await prisma.intakeResponse.findMany({
          where: { companyId },
          select: {
            questionId: true,
            questionText: true,
            responseText: true,
          },
          orderBy: { createdAt: "asc" },
        });
        return NextResponse.json({
          type: "intake",
          title: "Intake Responses",
          count: responses.length,
          data: responses.map((r) => ({
            field: r.questionId,
            question: r.questionText,
            answer: r.responseText,
          })),
        });
      }

      case "categories": {
        const cats = await prisma.buyerCategory.findMany({
          where: { companyId },
          select: {
            id: true,
            name: true,
            fitScore: true,
            description: true,
            strengths: true,
            gaps: true,
          },
          orderBy: { fitScore: "desc" },
        });
        return NextResponse.json({
          type: "categories",
          title: "Buyer Categories",
          data: cats.map((c) => ({
            name: `${c.name} (fit: ${c.fitScore})`,
            summary: c.description?.slice(0, 200) || "—",
            strengths: (c.strengths as string[] | null)?.join(", ") || "—",
            gaps: (c.gaps as string[] | null)?.join(", ") || "—",
          })),
        });
      }

      case "founder-context": {
        const ctx = await prisma.founderContext.findUnique({
          where: { companyId },
        });
        if (!ctx) {
          return NextResponse.json({ type: "founder-context", title: "Founder Context", data: null });
        }
        return NextResponse.json({
          type: "founder-context",
          title: "Founder Context",
          data: {
            energyLevel: ctx.energyLevel,
            timeHorizon: ctx.timeHorizon,
            financialNeeds: ctx.financialNeeds,
            biggestConstraint: ctx.biggestConstraint,
            dealPreferences: ctx.dealPreferences,
            inboundInterest: ctx.inboundInterest,
            warmContacts: ctx.warmContacts,
            dealBreakers: ctx.dealBreakers,
          },
        });
      }

      case "category": {
        if (!id) {
          return NextResponse.json({ error: "id required for category" }, { status: 400 });
        }
        const cat = await prisma.buyerCategory.findUnique({
          where: { id },
          select: {
            id: true,
            name: true,
            description: true,
            fitScore: true,
            fitReasoning: true,
            strengths: true,
            gaps: true,
            exampleBuyers: true,
            archetypeId: true,
            metadata: true,
          },
        });
        if (!cat) {
          return NextResponse.json({ error: "Category not found" }, { status: 404 });
        }
        return NextResponse.json({
          type: "category",
          title: cat.name,
          data: {
            name: cat.name,
            description: cat.description,
            fitScore: cat.fitScore,
            fitReasoning: cat.fitReasoning,
            strengths: cat.strengths,
            gaps: cat.gaps,
            exampleBuyers: cat.exampleBuyers,
            archetypeId: cat.archetypeId,
            metadata: cat.metadata,
          },
        });
      }

      case "prep-roadmap": {
        if (!id) {
          return NextResponse.json({ error: "id (categoryId) required for prep-roadmap" }, { status: 400 });
        }
        const dd = await prisma.categoryDeepDive.findUnique({
          where: { categoryId: id },
          select: { prepRoadmap: true },
        });
        return NextResponse.json({
          type: "prep-roadmap",
          title: "Prep Roadmap",
          data: dd?.prepRoadmap || null,
        });
      }

      case "deal-structure": {
        if (!id) {
          return NextResponse.json({ error: "id (categoryId) required for deal-structure" }, { status: 400 });
        }
        const dd = await prisma.categoryDeepDive.findUnique({
          where: { categoryId: id },
          select: { dealStructure: true },
        });
        return NextResponse.json({
          type: "deal-structure",
          title: "Deal Structure",
          data: dd?.dealStructure || null,
        });
      }

      case "thesis": {
        if (!id) {
          return NextResponse.json({ error: "id (categoryId) required for thesis" }, { status: 400 });
        }
        const dd = await prisma.categoryDeepDive.findUnique({
          where: { categoryId: id },
          select: { buyerThesis: true },
        });
        return NextResponse.json({
          type: "thesis",
          title: "Buyer Thesis",
          data: dd?.buyerThesis || null,
        });
      }

      case "memo": {
        const memo = await prisma.memo.findUnique({
          where: { companyId },
          select: {
            narrativeText: true,
            guidanceText: true,
            buyerMapData: true,
            generatedAt: true,
          },
        });
        return NextResponse.json({
          type: "memo",
          title: "Board-Ready Memo",
          data: memo
            ? {
                narrativeText: memo.narrativeText,
                guidanceText: memo.guidanceText,
                buyerMapData: memo.buyerMapData,
                generatedAt: memo.generatedAt,
              }
            : null,
        });
      }

      default:
        return NextResponse.json({ error: `Unknown type: ${type}` }, { status: 400 });
    }
  } catch (error) {
    console.error("[Admin Flow Detail API] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch detail", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 },
    );
  }
}
