// =============================================================================
// FILE-TO-CLAUDE UTILITY
// =============================================================================
// Converts uploaded financial documents into Claude API content blocks.
// - PDFs: sent as base64 documents (Claude reads natively)
// - Excel (.xlsx/.xls): parsed with SheetJS, converted to CSV text
// - CSV / plain text: sent as text blocks
// =============================================================================

// Claude API content block types
export interface ClaudeTextBlock {
  type: "text";
  text: string;
}

export interface ClaudeDocumentBlock {
  type: "document";
  source: {
    type: "base64";
    media_type: "application/pdf";
    data: string;
  };
}

export type ClaudeContentBlock = ClaudeTextBlock | ClaudeDocumentBlock;

/**
 * Converts an array of uploaded files into Claude API content blocks.
 * Excel files are parsed with SheetJS and converted to CSV text.
 * PDFs are sent as base64 documents for Claude to read natively.
 * CSVs and plain text are sent as text blocks.
 */
export async function filesToClaudeContentBlocks(
  files: File[]
): Promise<ClaudeContentBlock[]> {
  const blocks: ClaudeContentBlock[] = [];

  for (const file of files) {
    const fileName = file.name.toLowerCase();

    if (file.type === "application/pdf" || fileName.endsWith(".pdf")) {
      // PDF: send as base64 document for Claude to read natively
      const arrayBuffer = await file.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      blocks.push({
        type: "document",
        source: {
          type: "base64",
          media_type: "application/pdf",
          data: base64,
        },
      });
    } else if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
      // Excel: parse with SheetJS, convert each sheet to CSV text
      try {
        const XLSX = await import("xlsx");
        const arrayBuffer = await file.arrayBuffer();
        const wb = XLSX.read(Buffer.from(arrayBuffer));

        for (const sheetName of wb.SheetNames) {
          const ws = wb.Sheets[sheetName];
          const csv = XLSX.utils.sheet_to_csv(ws);

          // Skip empty or near-empty sheets
          if (csv.trim().length < 10) continue;

          blocks.push({
            type: "text",
            text: `[File: ${file.name} | Sheet: ${sheetName}]\n${csv}`,
          });
        }
      } catch (err) {
        console.error(`[file-to-claude] Failed to parse Excel file ${file.name}:`, err);
        // Continue with other files — don't let one bad file block the rest
      }
    } else if (
      fileName.endsWith(".csv") ||
      file.type === "text/csv" ||
      file.type === "text/plain" ||
      fileName.endsWith(".txt")
    ) {
      // CSV or plain text: send as text block
      try {
        const text = await file.text();
        if (text.trim().length > 0) {
          blocks.push({
            type: "text",
            text: `[File: ${file.name}]\n${text}`,
          });
        }
      } catch (err) {
        console.error(`[file-to-claude] Failed to read text file ${file.name}:`, err);
      }
    } else {
      console.warn(`[file-to-claude] Unsupported file type: ${file.name} (${file.type})`);
    }
  }

  return blocks;
}

/**
 * Validate uploaded files for type and total size.
 * Returns an error message string if invalid, or null if valid.
 */
export function validateUploadedFiles(files: File[]): string | null {
  const ALLOWED_TYPES = [".pdf", ".xlsx", ".xls", ".csv", ".txt"];
  const MAX_TOTAL_SIZE_MB = 20;

  if (files.length === 0) {
    return "Please upload at least one financial document.";
  }

  let totalSizeMB = 0;

  for (const file of files) {
    const fileName = file.name.toLowerCase();
    const isAllowed = ALLOWED_TYPES.some((ext) => fileName.endsWith(ext));

    if (!isAllowed) {
      return `File "${file.name}" is not supported. Please upload PDF, Excel (.xlsx/.xls), or CSV files only.`;
    }

    totalSizeMB += file.size / (1024 * 1024);
  }

  if (totalSizeMB > MAX_TOTAL_SIZE_MB) {
    return `Total file size (${totalSizeMB.toFixed(1)}MB) exceeds the ${MAX_TOTAL_SIZE_MB}MB limit. Please reduce the number or size of files.`;
  }

  return null;
}
