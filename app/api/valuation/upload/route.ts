// =============================================================================
// API: /api/valuation/upload
// =============================================================================
// POST — Receive uploaded financial documents, run AI extraction (Phase A)
//        and projection generation (Phase B). Standalone mode — no auth or DB.
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import {
  extractFinancialsFromDocuments,
  generateValuationAssumptionsWithAI,
} from "@/lib/ai-service";
import { filesToClaudeContentBlocks, validateUploadedFiles } from "@/lib/utils/file-to-claude";

// Allow 120 seconds for two sequential AI calls
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  // Parse multipart FormData
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const companyName = (formData.get("companyName") as string) || "My Company";
  const currency = (formData.get("currency") as string) || "USD";
  const businessModel = (formData.get("businessModel") as string) || "";
  const intakeAnswersRaw = (formData.get("intakeAnswers") as string) || "{}";
  const fileEntries = formData.getAll("files") as File[];

  // Parse intake answers (the 5 background questions)
  let intakeCtx: Record<string, string> = {};
  try {
    intakeCtx = JSON.parse(intakeAnswersRaw);
  } catch {
    // If parsing fails, continue with empty context
    intakeCtx = {};
  }

  // Check API key is configured
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "AI service is not configured. Please add your ANTHROPIC_API_KEY to the .env file and restart the server." },
      { status: 503 }
    );
  }

  // Validate files
  const validationError = validateUploadedFiles(fileEntries);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  console.log(`[/api/valuation/upload] Processing ${fileEntries.length} files for "${companyName}"`);

  // Phase A: Convert files to Claude content blocks
  let contentBlocks;
  try {
    contentBlocks = await filesToClaudeContentBlocks(fileEntries);
  } catch (err) {
    console.error("[/api/valuation/upload] File conversion error:", err);
    return NextResponse.json(
      { error: "Failed to process uploaded files. Please check the file formats and try again." },
      { status: 500 }
    );
  }

  if (contentBlocks.length === 0) {
    return NextResponse.json(
      { error: "Could not extract content from uploaded files. Please ensure files contain readable text." },
      { status: 400 }
    );
  }

  // Phase A: AI Document Extraction
  console.log(`[/api/valuation/upload] Phase A: Extracting financials from ${contentBlocks.length} content blocks`);
  const extractionResult = await extractFinancialsFromDocuments(contentBlocks, currency);

  if (!extractionResult || !extractionResult.years || extractionResult.years.length === 0) {
    return NextResponse.json(
      {
        error:
          "Could not extract financial data from the uploaded documents. Please ensure your files contain P&L, income statement, or balance sheet data.",
      },
      { status: 422 }
    );
  }

  // Validate extraction found at least revenue for at least one year
  const hasRevenue = extractionResult.years.some((y) => y.revenue !== null && y.revenue > 0);
  if (!hasRevenue) {
    return NextResponse.json(
      {
        error:
          "Could not find revenue figures in the uploaded documents. Please upload a P&L or income statement that includes revenue data.",
      },
      { status: 422 }
    );
  }

  console.log(`[/api/valuation/upload] Phase A complete: extracted ${extractionResult.years.length} year(s)`);

  // Phase B: AI Projection Generation
  console.log("[/api/valuation/upload] Phase B: Generating 5-year projection assumptions");
  const assumptionsResult = await generateValuationAssumptionsWithAI(
    companyName,
    intakeCtx,
    extractionResult,
    currency,
    businessModel || "Unknown"
  );

  if (!assumptionsResult || !assumptionsResult.years || assumptionsResult.years.length === 0) {
    return NextResponse.json(
      {
        error:
          "Extracted historical data successfully, but could not generate projection assumptions. Please try again.",
        historicalData: extractionResult,
      },
      { status: 500 }
    );
  }

  console.log("[/api/valuation/upload] Phase B complete: generated 5-year assumptions");

  return NextResponse.json({
    success: true,
    historicalData: extractionResult,
    aiAssumptions: assumptionsResult,
  });
}
