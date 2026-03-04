// =============================================================================
// API: /api/valuation/download
// =============================================================================
// POST — Generate and stream the Excel (.xlsx) three-statement model.
//        Standalone mode — receives all data in request body, no auth or DB.
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { generateThreeStatementWorkbook } from "@/lib/excel/three-statement-model";
import type {
  ValuationExtractionResult,
  ValuationAssumptionsResult,
} from "@/lib/ai-service";

export async function POST(request: NextRequest) {
  let body: {
    assumptions?: ValuationAssumptionsResult;
    historicalData?: ValuationExtractionResult;
    companyName?: string;
    currency?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { assumptions, historicalData, companyName, currency } = body;

  if (!assumptions || !historicalData) {
    return NextResponse.json(
      { error: "assumptions and historicalData are required" },
      { status: 400 }
    );
  }

  const resolvedCurrency = currency || "USD";
  const resolvedName = companyName || "Company";

  // Generate the Excel workbook
  let buffer: Buffer;
  try {
    buffer = await generateThreeStatementWorkbook(
      historicalData,
      assumptions,
      resolvedCurrency,
      resolvedName
    );
  } catch (err) {
    console.error("[/api/valuation/download] Excel generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate Excel file. Please try again." },
      { status: 500 }
    );
  }

  // Clean company name for filename
  const safeName = resolvedName
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "_")
    .substring(0, 40);

  const filename = `${safeName}_5Year_Model.xlsx`;

  // Convert Buffer to Uint8Array for NextResponse compatibility
  const uint8 = new Uint8Array(buffer);

  return new NextResponse(uint8, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": uint8.byteLength.toString(),
    },
  });
}
