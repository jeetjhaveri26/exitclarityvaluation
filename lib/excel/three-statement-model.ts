// =============================================================================
// THREE STATEMENT EXCEL MODEL GENERATOR — ExcelJS rewrite
// =============================================================================
// Sheet 1: Cover Page
// Sheet 2: Three Statement Model (all statements + schedules on one sheet)
// =============================================================================

import ExcelJS from "exceljs";
import type { ValuationExtractionResult, ValuationAssumptionYear } from "../ai-service";

// =============================================================================
// COLUMN INDICES (1-based for ExcelJS)
// =============================================================================
const COL_LABEL = 1; // A — row labels
// Historical and projection column arrays are computed dynamically inside
// generateThreeStatementWorkbook based on the number of historical years supplied.

// =============================================================================
// ROW NUMBER CONSTANTS (1-based)
// =============================================================================
const ROW = {
  BANNER: 1,
  YEAR_LABELS: 2,
  BS_CHECK: 3,

  // Assumptions section
  ASS_HEADER: 5,
  ASS_GROWTH: 8,
  ASS_GM: 9,
  ASS_RD_PCT: 10,
  ASS_SM_PCT: 11,
  ASS_GA_PCT: 12,
  ASS_DA_PCT: 13,
  ASS_CAPEX_PCT: 14,
  ASS_TAX_PROJ: 15,
  ASS_DSO: 16,
  ASS_DPO: 17,

  ASS_HIST_HEADER: 19,
  ASS_REVENUE: 20,
  ASS_COGS: 21,
  ASS_RD: 22,
  ASS_SM: 23,
  ASS_GA: 24,
  ASS_DA: 25,
  ASS_INTEREST: 26,
  ASS_TAX: 27,
  ASS_CAPEX: 28,
  ASS_CASH: 29,
  ASS_AR: 30,
  ASS_AP: 31,
  ASS_LTD: 32,

  // Income Statement section
  IS_HEADER: 42,
  IS_REVENUE: 44,
  IS_COGS: 45,
  IS_GROSS_PROFIT: 46,
  IS_GROSS_MARGIN_PCT: 47,
  IS_RD: 50,
  IS_SM: 51,
  IS_GA: 52,
  IS_DA: 53,
  IS_TOTAL_OPEX: 54,
  IS_EBITDA: 56,
  IS_EBITDA_MARGIN: 57,
  IS_INTEREST: 59,
  IS_EBT: 60,
  IS_TAX: 62,
  IS_NET_INCOME: 63,
  IS_NET_MARGIN: 64,

  // Balance Sheet section
  BS_HEADER: 67,
  BS_CASH: 70,
  BS_AR: 71,
  BS_TOTAL_CURRENT: 73,
  BS_PPE: 74,
  BS_TOTAL_ASSETS: 75,
  BS_AP: 78,
  BS_TOTAL_CURRENT_LIAB: 79,
  BS_LTD: 80,
  BS_TOTAL_LIAB: 81,
  BS_RETAINED_EARNINGS: 85,
  BS_TOTAL_EQUITY: 86,
  BS_TOTAL_LIAB_EQUITY: 87,
  BS_CHECK_NUM: 89,

  // Cash Flow section
  CF_HEADER: 92,
  CF_NET_INCOME: 95,
  CF_DA_ADDBACK: 96,
  CF_DELTA_NWC: 97,
  CF_CASH_FROM_OPS: 98,
  CF_CAPEX: 101,
  CF_CASH_FROM_INV: 102,
  CF_CASH_FROM_FIN: 107,
  CF_NET_CHANGE: 109,
  CF_BEG_CASH: 110,
  CF_END_CASH: 111,

  // Supporting Schedules
  SCHED_HEADER: 114,
  SCHED_WC: 116,
  SCHED_AR: 117,
  SCHED_AP: 118,
  SCHED_NWC: 119,
  SCHED_DELTA_NWC: 120,
  SCHED_DEPR: 122,
  SCHED_PPE_OPEN: 123,
  SCHED_CAPEX: 124,
  SCHED_DA: 125,
  SCHED_PPE_CLOSE: 126,

  // Chart data
  CHARTS_HEADER: 129,
  CHART_REVENUE_DATA: 131,
  CHART_GM_DATA: 132,
  CHART_OCF_DATA: 134,
  CHART_FCF_DATA: 135,
};

// =============================================================================
// COLOUR & FORMAT CONSTANTS (ARGB — ExcelJS uses 8-char hex with alpha prefix)
// =============================================================================
const NAVY  = "FF000C3F";
const LBLUE = "FFE7F2FF";
const WHITE = "FFFFFFFF";
const GREEN = "FF00B050";
const RED   = "FFFF0000";

const FMT_NUM = '_-* #,##0_-;\\(#,##0\\)_-;_-* "-"_-;_-@';
const FMT_PCT = "0.0%";
const FMT_INT = "#,##0";

// =============================================================================
// ADDRESS HELPERS
// =============================================================================

/** Convert 1-based column index to Excel letter(s): 1→A, 2→B, 27→AA */
function colLetter(idx: number): string {
  let result = "";
  let n = idx - 1; // make 0-based
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

/** Build an Excel cell address like "B3" from 1-based col index and row number */
function addr(col: number, row: number): string {
  return `${colLetter(col)}${row}`;
}

// =============================================================================
// STYLE HELPER FUNCTIONS
// =============================================================================

type FillArg = typeof NAVY | typeof LBLUE | typeof WHITE | typeof GREEN | typeof RED;

function applyFill(cell: ExcelJS.Cell, argb: FillArg) {
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb } };
}

/** Navy fill, bold white text, bottom thin border */
function styleNavy(cell: ExcelJS.Cell, text?: string | number) {
  if (text !== undefined) cell.value = text;
  applyFill(cell, NAVY);
  cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: WHITE } };
  cell.alignment = { horizontal: "center", vertical: "middle" };
  cell.border = { bottom: { style: "thin", color: { argb: NAVY } } };
}

/** Light-blue fill, bold dark text, bottom thin border */
function styleLBlue(cell: ExcelJS.Cell, text?: string | number) {
  if (text !== undefined) cell.value = text;
  applyFill(cell, LBLUE);
  cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: NAVY } };
  cell.alignment = { horizontal: "center", vertical: "middle" };
  cell.border = { bottom: { style: "thin", color: { argb: NAVY } } };
}

/** Bold + top border — subtotal / total rows */
function styleTotal(cell: ExcelJS.Cell) {
  applyFill(cell, WHITE);
  cell.font = { name: "Calibri", size: 10, bold: true };
  cell.border = { top: { style: "thin", color: { argb: NAVY } } };
}

/** Regular data row */
function styleData(cell: ExcelJS.Cell) {
  applyFill(cell, WHITE);
  cell.font = { name: "Calibri", size: 10 };
}

/** Italic percentage row */
function stylePct(cell: ExcelJS.Cell) {
  applyFill(cell, WHITE);
  cell.font = { name: "Calibri", size: 10, italic: true };
  cell.numFmt = FMT_PCT;
}

/** Full-row light-blue section header spanning cols A through lastCol */
function writeSectionHeader(ws: ExcelJS.Worksheet, row: number, title: string, lastCol: number) {
  const r = ws.getRow(row);
  r.height = 18;
  for (let c = COL_LABEL; c <= lastCol; c++) {
    const cell = ws.getCell(row, c);
    applyFill(cell, LBLUE);
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY } };
    if (c === COL_LABEL) cell.value = title;
  }
}

/** Write a label in column A only */
function writeLabel(
  ws: ExcelJS.Worksheet,
  row: number,
  label: string,
  bold = false,
  indent = 0,
) {
  const cell = ws.getCell(row, COL_LABEL);
  cell.value = label;
  cell.font = { name: "Calibri", size: 10, bold };
  cell.alignment = { indent };
  applyFill(cell, WHITE);
}

// =============================================================================
// CHART FETCH HELPER
// =============================================================================

async function fetchChartPng(config: object): Promise<Buffer | null> {
  try {
    const url = `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(config))}&w=500&h=280&backgroundColor=white`;
    const res = await fetch(url);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null; // silently skip if offline
  }
}

// =============================================================================
// MAIN EXPORT
// =============================================================================

export async function generateThreeStatementWorkbook(
  historicalData: ValuationExtractionResult,
  assumptions: { years: ValuationAssumptionYear[]; overallRationale: string },
  currency: string,
  companyName: string,
): Promise<Buffer> {
  const today = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const numHistYears = historicalData.years.length;
  // Reverse so index 0 = oldest year, last index = most recent year (chronological order)
  const hist = [...historicalData.years].reverse();

  // Dynamic column layout — historical columns start at B (col 2), one per historical year;
  // projection columns immediately follow.
  const HIST_COLS = Array.from({ length: numHistYears }, (_, i) => 2 + i);
  const COL_HIST_LAST = HIST_COLS.length > 0 ? HIST_COLS[HIST_COLS.length - 1] : 2; // most recent hist col
  const PROJ_START = 2 + numHistYears;
  const PROJ_COLS = [0, 1, 2, 3, 4].map((i) => PROJ_START + i);
  const COL_LAST = PROJ_COLS[PROJ_COLS.length - 1];
  const ALL_DATA_COLS = [...HIST_COLS, ...PROJ_COLS];

  // Year labels — hist is oldest→newest so histLabels is already chronological
  const histLabels = hist.map((y) => y.label);
  const projLabels = assumptions.years.map((y) => `Year ${y.year}`);

  const wb = new ExcelJS.Workbook();
  wb.creator = "ExitClarity";

  // ============================================================
  // SHEET 1: COVER PAGE
  // ============================================================
  const cover = wb.addWorksheet("Cover Page");

  // Entire sheet background: light blue
  cover.getColumn(1).width = 12;
  for (let c = 2; c <= 8; c++) cover.getColumn(c).width = 14;

  // Fill every cell in rows 1-20, cols A-H with LBLUE background
  for (let r = 1; r <= 20; r++) {
    for (let c = 1; c <= 8; c++) {
      applyFill(cover.getCell(r, c), LBLUE);
    }
  }

  // Rows 3-12, cols B-H: dark navy block — fill every cell individually
  // (we cannot merge B3:H12 AND then also merge sub-ranges like B4:H4;
  //  ExcelJS throws "Cannot merge already merged cells". Instead we fill
  //  each cell with NAVY, then do separate row-level merges for text rows.)
  for (let r = 3; r <= 12; r++) {
    for (let c = 2; c <= 8; c++) {
      applyFill(cover.getCell(r, c), NAVY);
    }
  }

  // Row 4: Company name — Calibri 20pt bold white, centered
  cover.mergeCells("B4:H4");
  const titleCell = cover.getCell("B4");
  titleCell.value = companyName;
  titleCell.font = { name: "Calibri", size: 20, bold: true, color: { argb: WHITE } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  applyFill(titleCell, NAVY);

  // Row 6: subtitle — 14pt white
  cover.mergeCells("B6:H6");
  const subtitleCell = cover.getCell("B6");
  subtitleCell.value = "5-Year Financial Projection Model";
  subtitleCell.font = { name: "Calibri", size: 14, color: { argb: WHITE } };
  subtitleCell.alignment = { horizontal: "center", vertical: "middle" };
  applyFill(subtitleCell, NAVY);

  // Row 8: generated by — 11pt white
  cover.mergeCells("B8:H8");
  const genCell = cover.getCell("B8");
  genCell.value = "Generated by ExitClarity";
  genCell.font = { name: "Calibri", size: 11, color: { argb: WHITE } };
  genCell.alignment = { horizontal: "center", vertical: "middle" };
  applyFill(genCell, NAVY);

  // Row 9: date — 11pt white
  cover.mergeCells("B9:H9");
  const dateCell = cover.getCell("B9");
  dateCell.value = today;
  dateCell.font = { name: "Calibri", size: 11, color: { argb: WHITE } };
  dateCell.alignment = { horizontal: "center", vertical: "middle" };
  applyFill(dateCell, NAVY);

  // Set row heights inside navy block
  cover.getRow(4).height = 36;
  cover.getRow(6).height = 26;
  cover.getRow(8).height = 22;
  cover.getRow(9).height = 22;

  // ============================================================
  // SHEET 2: THREE STATEMENT MODEL (stub — filled in next tasks)
  // ============================================================
  const ws = wb.addWorksheet("Three Statement Model", {
    views: [{ state: "frozen", xSplit: 1, ySplit: 2 }],
  });

  // Column widths
  ws.getColumn(COL_LABEL).width = 36;
  for (const c of HIST_COLS) ws.getColumn(c).width = 14;
  for (const c of PROJ_COLS) ws.getColumn(c).width = 13;

  // --- ROW 1: Banner (Historical Results / Forecast Period) ---
  ws.getRow(ROW.BANNER).height = 16;
  // Label cell (A1) — plain
  const bannerLabel = ws.getCell(ROW.BANNER, COL_LABEL);
  applyFill(bannerLabel, WHITE);

  // Historical columns: light blue merged banner
  if (numHistYears > 0) {
    const h1Col = colLetter(HIST_COLS[0]);
    const hLastCol = colLetter(COL_HIST_LAST);
    if (numHistYears > 1) ws.mergeCells(`${h1Col}1:${hLastCol}1`);
    const histBanner = ws.getCell(ROW.BANNER, HIST_COLS[0]);
    styleLBlue(histBanner, "Historical Results");
  }

  // Projection columns: navy merged banner
  ws.mergeCells(`${colLetter(PROJ_START)}1:${colLetter(COL_LAST)}1`);
  styleNavy(ws.getCell(ROW.BANNER, PROJ_START), "Forecast Period");

  // --- ROW 2: Year labels ---
  ws.getRow(ROW.YEAR_LABELS).height = 16;
  applyFill(ws.getCell(ROW.YEAR_LABELS, COL_LABEL), WHITE);

  for (let i = 0; i < numHistYears; i++) {
    styleLBlue(ws.getCell(ROW.YEAR_LABELS, HIST_COLS[i]), histLabels[i]);
  }
  for (let i = 0; i < PROJ_COLS.length; i++) {
    styleNavy(ws.getCell(ROW.YEAR_LABELS, PROJ_COLS[i]), projLabels[i] ?? `Year ${i + 1}`);
  }

  // --- ROW 3: BS Check row (placeholder — filled in Task 4) ---
  writeLabel(ws, ROW.BS_CHECK, "Balance Sheet Check");
  for (const c of ALL_DATA_COLS) {
    const cell = ws.getCell(ROW.BS_CHECK, c);
    applyFill(cell, WHITE);
    cell.font = { name: "Calibri", size: 10 };
  }

  // ============================================================
  // ASSUMPTIONS SECTION — rows 5–32
  // ============================================================

  // --- Projection assumptions (rows 5–17) ---
  writeSectionHeader(ws, ROW.ASS_HEADER, "Projection Assumptions", COL_LAST);

  // Subsection label row (row 6) — bold label only
  writeLabel(ws, 6, "Per-Year Projection Drivers", true);

  // Projection assumption rows: values in PROJ_COLS (E–I) only
  const projAssRows: Array<{
    row: number;
    label: string;
    key: keyof ValuationAssumptionYear;
    fmt: string;
  }> = [
    { row: ROW.ASS_GROWTH,    label: "Revenue Growth Rate (%)",      key: "revenueGrowthRate", fmt: FMT_PCT },
    { row: ROW.ASS_GM,        label: "Gross Margin (%)",             key: "grossMarginPct",    fmt: FMT_PCT },
    { row: ROW.ASS_RD_PCT,    label: "R&D % of Revenue",             key: "rdPct",             fmt: FMT_PCT },
    { row: ROW.ASS_SM_PCT,    label: "Sales & Marketing % of Revenue",key: "smPct",            fmt: FMT_PCT },
    { row: ROW.ASS_GA_PCT,    label: "G&A % of Revenue",             key: "gaPct",             fmt: FMT_PCT },
    { row: ROW.ASS_DA_PCT,    label: "D&A % of Revenue",             key: "daPct",             fmt: FMT_PCT },
    { row: ROW.ASS_CAPEX_PCT, label: "CapEx % of Revenue",           key: "capexPct",          fmt: FMT_PCT },
    { row: ROW.ASS_TAX_PROJ,  label: "Tax Rate (%)",                 key: "taxRate",           fmt: FMT_PCT },
    { row: ROW.ASS_DSO,       label: "DSO (Days Sales Outstanding)", key: "dso",               fmt: FMT_INT },
    { row: ROW.ASS_DPO,       label: "DPO (Days Payable Outstanding)",key: "dpo",              fmt: FMT_INT },
  ];

  for (const { row, label, key, fmt } of projAssRows) {
    writeLabel(ws, row, label, false, 1);
    // Hist cols: calculate actuals from historical data
    HIST_COLS.forEach((c, i) => {
      const cell = ws.getCell(row, c);
      const h = hist[i];
      let val: number | null = null;

      const rev = h.revenue ?? 0;
      const cogs = h.cogs ?? 0;
      if (row === ROW.ASS_GROWTH) {
        const prevRev = hist[i - 1]?.revenue ?? 0;
        if (i > 0 && rev && prevRev) val = (rev / prevRev) - 1;
      } else if (row === ROW.ASS_GM) {
        if (rev) val = (rev - cogs) / rev;
      } else if (row === ROW.ASS_RD_PCT) {
        if (rev && h.rd != null) val = h.rd / rev;
      } else if (row === ROW.ASS_SM_PCT) {
        if (rev && h.sm != null) val = h.sm / rev;
      } else if (row === ROW.ASS_GA_PCT) {
        if (rev && h.ga != null) val = h.ga / rev;
      } else if (row === ROW.ASS_DA_PCT) {
        if (rev && h.da != null) val = h.da / rev;
      } else if (row === ROW.ASS_CAPEX_PCT) {
        if (rev && h.capex != null) val = h.capex / rev;
      } else if (row === ROW.ASS_TAX_PROJ) {
        if (h.taxRate != null) val = h.taxRate / 100;
      } else if (row === ROW.ASS_DSO) {
        if (rev && h.accountsReceivable != null) val = Math.round((h.accountsReceivable / rev) * 365);
      } else if (row === ROW.ASS_DPO) {
        if (cogs && h.accountsPayable != null) val = Math.round((h.accountsPayable / cogs) * 365);
      }

      if (val !== null) cell.value = val;
      styleData(cell);
      cell.numFmt = fmt;
    });
    // Proj cols: assumption values (stored as decimals for %, integers for days)
    assumptions.years.forEach((yr, i) => {
      const cell = ws.getCell(row, PROJ_COLS[i]);
      const raw = yr[key] as number | null | undefined;
      if (raw !== null && raw !== undefined) {
        // DSO/DPO are integers; everything else is a percentage stored as e.g. 30.0 → 0.30
        const val = fmt === FMT_INT ? raw : raw / 100;
        cell.value = val;
      }
      styleData(cell);
      cell.numFmt = fmt;
    });
  }

  // --- Historical data (rows 19–32) ---
  writeSectionHeader(ws, ROW.ASS_HIST_HEADER, "Historical Data (Source)", COL_LAST);

  type HistKey = keyof typeof hist[0];
  const histAssRows: Array<{ row: number; label: string; key: HistKey; pct?: boolean }> = [
    { row: ROW.ASS_REVENUE,  label: "Revenue",                      key: "revenue"           },
    { row: ROW.ASS_COGS,     label: "Cost of Revenue (COGS)",       key: "cogs"              },
    { row: ROW.ASS_RD,       label: "R&D / Engineering",            key: "rd"                },
    { row: ROW.ASS_SM,       label: "Sales & Marketing",            key: "sm"                },
    { row: ROW.ASS_GA,       label: "G&A / Overhead",               key: "ga"                },
    { row: ROW.ASS_DA,       label: "Depreciation & Amortization",  key: "da"                },
    { row: ROW.ASS_INTEREST, label: "Interest Expense",             key: "interestExpense"   },
    { row: ROW.ASS_TAX,      label: "Effective Tax Rate",           key: "taxRate", pct: true},
    { row: ROW.ASS_CAPEX,    label: "Capital Expenditure (CapEx)",  key: "capex"             },
    { row: ROW.ASS_CASH,     label: "Cash & Equivalents",           key: "cash"              },
    { row: ROW.ASS_AR,       label: "Accounts Receivable",          key: "accountsReceivable"},
    { row: ROW.ASS_AP,       label: "Accounts Payable",             key: "accountsPayable"   },
    { row: ROW.ASS_LTD,      label: "Long-term Debt",               key: "longTermDebt"      },
  ];

  for (const { row, label, key, pct } of histAssRows) {
    writeLabel(ws, row, label, false, 1);
    // Hist cols: actual values (HIST_COLS is sized exactly to numHistYears)
    for (let i = 0; i < HIST_COLS.length; i++) {
      const cell = ws.getCell(row, HIST_COLS[i]);
      styleData(cell);
      const raw = hist[i][key] as number | null;
      if (raw !== null && raw !== undefined) {
        cell.value = pct ? raw / 100 : raw;
        cell.numFmt = pct ? FMT_PCT : FMT_NUM;
      }
    }
    // Proj cols: blank (assumptions only drive via formulas in IS/BS/CF)
    for (const c of PROJ_COLS) styleData(ws.getCell(row, c));
  }

  // ============================================================
  // INCOME STATEMENT SECTION — rows 42–64
  // ============================================================

  writeSectionHeader(ws, ROW.IS_HEADER, `Income Statement (${currency})`, COL_LAST);

  // Subsection labels (label-only rows, no data)
  writeLabel(ws, 43, "Revenue", true);
  writeLabel(ws, 48, "Operating Expenses", true);
  writeLabel(ws, 58, "Below the Line", true);

  // Row label definitions
  const isLabelRows: Array<{
    row: number; label: string; bold?: boolean; italic?: boolean; indent?: number;
  }> = [
    { row: ROW.IS_REVENUE,          label: "Revenue",                      bold: true   },
    { row: ROW.IS_COGS,             label: "Cost of Revenue",              indent: 1    },
    { row: ROW.IS_GROSS_PROFIT,     label: "Gross Profit",                 bold: true   },
    { row: ROW.IS_GROSS_MARGIN_PCT, label: "Gross Margin %",              italic: true  },
    { row: ROW.IS_RD,               label: "R&D / Engineering",            indent: 1    },
    { row: ROW.IS_SM,               label: "Sales & Marketing",            indent: 1    },
    { row: ROW.IS_GA,               label: "G&A / Overhead",               indent: 1    },
    { row: ROW.IS_DA,               label: "Depreciation & Amortization",  indent: 1    },
    { row: ROW.IS_TOTAL_OPEX,       label: "Total Operating Expenses",     bold: true   },
    { row: ROW.IS_EBITDA,           label: "EBITDA",                       bold: true   },
    { row: ROW.IS_EBITDA_MARGIN,    label: "EBITDA Margin %",             italic: true  },
    { row: ROW.IS_INTEREST,         label: "Interest Expense",             indent: 1    },
    { row: ROW.IS_EBT,              label: "Earnings Before Tax",          bold: true   },
    { row: ROW.IS_TAX,              label: "Income Tax",                   indent: 1    },
    { row: ROW.IS_NET_INCOME,       label: "Net Income",                   bold: true   },
    { row: ROW.IS_NET_MARGIN,       label: "Net Margin %",                italic: true  },
  ];

  const IS_TOTAL_ROWS = new Set([
    ROW.IS_GROSS_PROFIT, ROW.IS_TOTAL_OPEX, ROW.IS_EBITDA, ROW.IS_EBT, ROW.IS_NET_INCOME,
  ]);
  const IS_PCT_ROWS = new Set([
    ROW.IS_GROSS_MARGIN_PCT, ROW.IS_EBITDA_MARGIN, ROW.IS_NET_MARGIN,
  ]);

  function applyISStyle(cell: ExcelJS.Cell, row: number) {
    if (IS_TOTAL_ROWS.has(row)) { styleTotal(cell); cell.numFmt = FMT_NUM; }
    else if (IS_PCT_ROWS.has(row)) { stylePct(cell); }
    else { styleData(cell); cell.numFmt = FMT_NUM; }
  }

  // Write col A labels
  for (const { row, label, bold, italic, indent } of isLabelRows) {
    const cell = ws.getCell(row, COL_LABEL);
    cell.value = label;
    cell.font = { name: "Calibri", size: 10, bold: bold ?? false, italic: italic ?? false };
    cell.alignment = { indent: indent ?? 0 };
    applyFill(cell, WHITE);
  }

  // --- Historical IS formulas ---
  for (let i = 0; i < HIST_COLS.length; i++) {
    const c = HIST_COLS[i];
    const cl = colLetter(c);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, c);
      cell.value = { formula };
      applyISStyle(cell, row);
    };

    setF(ROW.IS_REVENUE,          `${cl}${ROW.ASS_REVENUE}`);
    setF(ROW.IS_COGS,             `${cl}${ROW.ASS_COGS}`);
    setF(ROW.IS_GROSS_PROFIT,     `${cl}${ROW.IS_REVENUE}-${cl}${ROW.IS_COGS}`);
    setF(ROW.IS_GROSS_MARGIN_PCT, `${cl}${ROW.IS_GROSS_PROFIT}/${cl}${ROW.IS_REVENUE}`);
    setF(ROW.IS_RD,               `${cl}${ROW.ASS_RD}`);
    setF(ROW.IS_SM,               `${cl}${ROW.ASS_SM}`);
    setF(ROW.IS_GA,               `${cl}${ROW.ASS_GA}`);
    setF(ROW.IS_DA,               `${cl}${ROW.ASS_DA}`);
    // TOTAL_OPEX = RD + SM + GA (DA excluded — EBITDA is before D&A)
    setF(ROW.IS_TOTAL_OPEX,       `${cl}${ROW.IS_RD}+${cl}${ROW.IS_SM}+${cl}${ROW.IS_GA}`);
    setF(ROW.IS_EBITDA,           `${cl}${ROW.IS_GROSS_PROFIT}-${cl}${ROW.IS_TOTAL_OPEX}`);
    setF(ROW.IS_EBITDA_MARGIN,    `${cl}${ROW.IS_EBITDA}/${cl}${ROW.IS_REVENUE}`);
    setF(ROW.IS_INTEREST,         `${cl}${ROW.ASS_INTEREST}`);
    // EBT = EBITDA - DA - Interest
    setF(ROW.IS_EBT,              `${cl}${ROW.IS_EBITDA}-${cl}${ROW.IS_DA}-${cl}${ROW.IS_INTEREST}`);
    setF(ROW.IS_TAX,              `IF(${cl}${ROW.IS_EBT}>0,${cl}${ROW.IS_EBT}*${cl}${ROW.ASS_TAX},0)`);
    setF(ROW.IS_NET_INCOME,       `${cl}${ROW.IS_EBT}-${cl}${ROW.IS_TAX}`);
    setF(ROW.IS_NET_MARGIN,       `${cl}${ROW.IS_NET_INCOME}/${cl}${ROW.IS_REVENUE}`);
  }

  // --- Projection IS formulas ---
  for (let i = 0; i < PROJ_COLS.length; i++) {
    const col = PROJ_COLS[i];
    const cl = colLetter(col);
    // Year 1 base = most recent historical column (COL_HIST_LAST)
    const priorCl = i === 0 ? colLetter(COL_HIST_LAST) : colLetter(PROJ_COLS[i - 1]);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, col);
      cell.value = { formula };
      applyISStyle(cell, row);
    };

    // Revenue = prior year revenue × (1 + growth rate)
    // Growth rate stored as decimal (0.30) so no /100 needed
    setF(ROW.IS_REVENUE,          `${priorCl}${ROW.IS_REVENUE}*(1+${cl}${ROW.ASS_GROWTH})`);
    // COGS = Revenue × (1 - gross margin %) — GM stored as decimal (0.72)
    setF(ROW.IS_COGS,             `${cl}${ROW.IS_REVENUE}*(1-${cl}${ROW.ASS_GM})`);
    setF(ROW.IS_GROSS_PROFIT,     `${cl}${ROW.IS_REVENUE}-${cl}${ROW.IS_COGS}`);
    setF(ROW.IS_GROSS_MARGIN_PCT, `${cl}${ROW.IS_GROSS_PROFIT}/${cl}${ROW.IS_REVENUE}`);
    // OpEx lines — % of revenue, each stored as decimal
    setF(ROW.IS_RD,               `${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_RD_PCT}`);
    setF(ROW.IS_SM,               `${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_SM_PCT}`);
    setF(ROW.IS_GA,               `${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_GA_PCT}`);
    setF(ROW.IS_DA,               `${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_DA_PCT}`);
    setF(ROW.IS_TOTAL_OPEX,       `${cl}${ROW.IS_RD}+${cl}${ROW.IS_SM}+${cl}${ROW.IS_GA}`);
    setF(ROW.IS_EBITDA,           `${cl}${ROW.IS_GROSS_PROFIT}-${cl}${ROW.IS_TOTAL_OPEX}`);
    setF(ROW.IS_EBITDA_MARGIN,    `${cl}${ROW.IS_EBITDA}/${cl}${ROW.IS_REVENUE}`);
    // Interest: carry most-recent historical value forward (no new debt modelled)
    setF(ROW.IS_INTEREST,         `$${colLetter(COL_HIST_LAST)}$${ROW.IS_INTEREST}`);
    setF(ROW.IS_EBT,              `${cl}${ROW.IS_EBITDA}-${cl}${ROW.IS_DA}-${cl}${ROW.IS_INTEREST}`);
    // Tax rate stored as decimal (0.25)
    setF(ROW.IS_TAX,              `IF(${cl}${ROW.IS_EBT}>0,${cl}${ROW.IS_EBT}*${cl}${ROW.ASS_TAX_PROJ},0)`);
    setF(ROW.IS_NET_INCOME,       `${cl}${ROW.IS_EBT}-${cl}${ROW.IS_TAX}`);
    setF(ROW.IS_NET_MARGIN,       `${cl}${ROW.IS_NET_INCOME}/${cl}${ROW.IS_REVENUE}`);
  }

  // ============================================================
  // BALANCE SHEET SECTION — rows 67–89
  // ============================================================

  writeSectionHeader(ws, ROW.BS_HEADER, `Balance Sheet (${currency})`, COL_LAST);

  // Subsection labels
  writeLabel(ws, 68, "Assets", true);
  writeLabel(ws, 77, "Liabilities", true);
  writeLabel(ws, 83, "Equity", true);

  const bsLabelRows: Array<{
    row: number; label: string; bold?: boolean; indent?: number;
  }> = [
    { row: ROW.BS_CASH,              label: "Cash & Equivalents",          indent: 1  },
    { row: ROW.BS_AR,                label: "Accounts Receivable",          indent: 1  },
    { row: ROW.BS_TOTAL_CURRENT,     label: "Total Current Assets",         bold: true },
    { row: ROW.BS_PPE,               label: "PP&E (net)",                   indent: 1  },
    { row: ROW.BS_TOTAL_ASSETS,      label: "Total Assets",                 bold: true },
    { row: ROW.BS_AP,                label: "Accounts Payable",             indent: 1  },
    { row: ROW.BS_TOTAL_CURRENT_LIAB,label: "Total Current Liabilities",    bold: true },
    { row: ROW.BS_LTD,               label: "Long-term Debt",               indent: 1  },
    { row: ROW.BS_TOTAL_LIAB,        label: "Total Liabilities",            bold: true },
    { row: ROW.BS_RETAINED_EARNINGS, label: "Retained Earnings",            indent: 1  },
    { row: ROW.BS_TOTAL_EQUITY,      label: "Total Equity",                 bold: true },
    { row: ROW.BS_TOTAL_LIAB_EQUITY, label: "Total Liabilities & Equity",   bold: true },
    { row: ROW.BS_CHECK_NUM,         label: "Check (should be zero)",       indent: 1  },
  ];

  const BS_TOTAL_ROWS = new Set([
    ROW.BS_TOTAL_CURRENT, ROW.BS_TOTAL_ASSETS,
    ROW.BS_TOTAL_CURRENT_LIAB, ROW.BS_TOTAL_LIAB,
    ROW.BS_TOTAL_EQUITY, ROW.BS_TOTAL_LIAB_EQUITY,
  ]);

  function applyBSStyle(cell: ExcelJS.Cell, row: number) {
    if (BS_TOTAL_ROWS.has(row)) { styleTotal(cell); cell.numFmt = FMT_NUM; }
    else { styleData(cell); cell.numFmt = FMT_NUM; }
  }

  // Write col A labels
  for (const { row, label, bold, indent } of bsLabelRows) {
    const cell = ws.getCell(row, COL_LABEL);
    cell.value = label;
    cell.font = { name: "Calibri", size: 10, bold: bold ?? false };
    cell.alignment = { indent: indent ?? 0 };
    applyFill(cell, WHITE);
  }

  // --- Historical BS ---
  for (let i = 0; i < HIST_COLS.length; i++) {
    const c = HIST_COLS[i];
    const cl = colLetter(c);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, c);
      cell.value = { formula };
      applyBSStyle(cell, row);
    };

    setF(ROW.BS_CASH,              `${cl}${ROW.ASS_CASH}`);
    setF(ROW.BS_AR,                `${cl}${ROW.ASS_AR}`);
    setF(ROW.BS_TOTAL_CURRENT,     `${cl}${ROW.BS_CASH}+${cl}${ROW.BS_AR}`);
    // PP&E not available in historical extraction — seed as 0
    ws.getCell(ROW.BS_PPE, c).value = 0;
    applyBSStyle(ws.getCell(ROW.BS_PPE, c), ROW.BS_PPE);
    setF(ROW.BS_TOTAL_ASSETS,      `${cl}${ROW.BS_TOTAL_CURRENT}+${cl}${ROW.BS_PPE}`);
    setF(ROW.BS_AP,                `${cl}${ROW.ASS_AP}`);
    setF(ROW.BS_TOTAL_CURRENT_LIAB,`${cl}${ROW.BS_AP}`);
    setF(ROW.BS_LTD,               `${cl}${ROW.ASS_LTD}`);
    setF(ROW.BS_TOTAL_LIAB,        `${cl}${ROW.BS_TOTAL_CURRENT_LIAB}+${cl}${ROW.BS_LTD}`);
    // Retained earnings = plug (Total Assets − Total Liabilities) to balance historical BS
    setF(ROW.BS_RETAINED_EARNINGS, `${cl}${ROW.BS_TOTAL_ASSETS}-${cl}${ROW.BS_TOTAL_LIAB}`);
    setF(ROW.BS_TOTAL_EQUITY,      `${cl}${ROW.BS_RETAINED_EARNINGS}`);
    setF(ROW.BS_TOTAL_LIAB_EQUITY, `${cl}${ROW.BS_TOTAL_LIAB}+${cl}${ROW.BS_TOTAL_EQUITY}`);
    setF(ROW.BS_CHECK_NUM,         `${cl}${ROW.BS_TOTAL_ASSETS}-${cl}${ROW.BS_TOTAL_LIAB_EQUITY}`);
  }

  // --- Projection BS ---
  for (let i = 0; i < PROJ_COLS.length; i++) {
    const col = PROJ_COLS[i];
    const cl  = colLetter(col);
    const priorCl = i === 0 ? colLetter(COL_HIST_LAST) : colLetter(PROJ_COLS[i - 1]);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, col);
      cell.value = { formula };
      applyBSStyle(cell, row);
    };

    // Cash = ending cash from Cash Flow section (row CF_END_CASH, written in Task 5)
    setF(ROW.BS_CASH,              `${cl}${ROW.CF_END_CASH}`);
    // AR = Revenue × DSO / 365  (DSO stored as integer days)
    setF(ROW.BS_AR,                `${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_DSO}/365`);
    setF(ROW.BS_TOTAL_CURRENT,     `${cl}${ROW.BS_CASH}+${cl}${ROW.BS_AR}`);
    // PP&E = prior PPE + CapEx (from schedules row SCHED_CAPEX) − D&A
    setF(ROW.BS_PPE,               `${priorCl}${ROW.BS_PPE}+${cl}${ROW.SCHED_CAPEX}-${cl}${ROW.IS_DA}`);
    setF(ROW.BS_TOTAL_ASSETS,      `${cl}${ROW.BS_TOTAL_CURRENT}+${cl}${ROW.BS_PPE}`);
    // AP = COGS × DPO / 365
    setF(ROW.BS_AP,                `${cl}${ROW.IS_COGS}*${cl}${ROW.ASS_DPO}/365`);
    setF(ROW.BS_TOTAL_CURRENT_LIAB,`${cl}${ROW.BS_AP}`);
    // LTD: carry most-recent historical value forward (no new debt modelled)
    setF(ROW.BS_LTD,               `$${colLetter(COL_HIST_LAST)}$${ROW.BS_LTD}`);
    setF(ROW.BS_TOTAL_LIAB,        `${cl}${ROW.BS_TOTAL_CURRENT_LIAB}+${cl}${ROW.BS_LTD}`);
    // Retained earnings = prior RE + net income
    setF(ROW.BS_RETAINED_EARNINGS, `${priorCl}${ROW.BS_RETAINED_EARNINGS}+${cl}${ROW.IS_NET_INCOME}`);
    setF(ROW.BS_TOTAL_EQUITY,      `${cl}${ROW.BS_RETAINED_EARNINGS}`);
    setF(ROW.BS_TOTAL_LIAB_EQUITY, `${cl}${ROW.BS_TOTAL_LIAB}+${cl}${ROW.BS_TOTAL_EQUITY}`);
    setF(ROW.BS_CHECK_NUM,         `${cl}${ROW.BS_TOTAL_ASSETS}-${cl}${ROW.BS_TOTAL_LIAB_EQUITY}`);
  }

  // --- Update BS Check row 3 with live IF formula (overwrites Task 1 placeholder) ---
  // ExcelJS can't do conditional formatting, so fill stays white; text shows "OK"/"ERROR"
  for (const c of ALL_DATA_COLS) {
    const cl   = colLetter(c);
    const cell = ws.getCell(ROW.BS_CHECK, c);
    cell.value = {
      formula: `IF(ABS(${cl}${ROW.BS_TOTAL_ASSETS}-${cl}${ROW.BS_TOTAL_LIAB_EQUITY})<1,"OK","ERROR")`,
    };
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: NAVY } };
    cell.alignment = { horizontal: "center" };
    applyFill(cell, WHITE);
  }

  // ============================================================
  // CASH FLOW SECTION — rows 92–111
  // ============================================================

  writeSectionHeader(ws, ROW.CF_HEADER, `Cash Flow Statement (${currency})`, COL_LAST);

  // Subsection labels
  writeLabel(ws, 93,  "Operating Activities",  true);
  writeLabel(ws, 100, "Investing Activities",   true);
  writeLabel(ws, 104, "Financing Activities",   true);

  const cfLabelRows: Array<{
    row: number; label: string; bold?: boolean; indent?: number;
  }> = [
    { row: ROW.CF_NET_INCOME,    label: "Net Income",                      indent: 1  },
    { row: ROW.CF_DA_ADDBACK,    label: "+ Depreciation & Amortization",   indent: 1  },
    { row: ROW.CF_DELTA_NWC,     label: "− Change in Net Working Capital", indent: 1  },
    { row: ROW.CF_CASH_FROM_OPS, label: "Cash from Operating Activities",  bold: true },
    { row: ROW.CF_CAPEX,         label: "Capital Expenditure (CapEx)",     indent: 1  },
    { row: ROW.CF_CASH_FROM_INV, label: "Cash from Investing Activities",  bold: true },
    { row: ROW.CF_CASH_FROM_FIN, label: "Cash from Financing Activities",  bold: true },
    { row: ROW.CF_NET_CHANGE,    label: "Net Change in Cash",              bold: true },
    { row: ROW.CF_BEG_CASH,      label: "Beginning Cash",                  indent: 1  },
    { row: ROW.CF_END_CASH,      label: "Ending Cash",                     bold: true },
  ];

  const CF_TOTAL_ROWS = new Set([
    ROW.CF_CASH_FROM_OPS, ROW.CF_CASH_FROM_INV,
    ROW.CF_CASH_FROM_FIN, ROW.CF_NET_CHANGE, ROW.CF_END_CASH,
  ]);

  function applyCFStyle(cell: ExcelJS.Cell, row: number) {
    if (CF_TOTAL_ROWS.has(row)) { styleTotal(cell); cell.numFmt = FMT_NUM; }
    else { styleData(cell); cell.numFmt = FMT_NUM; }
  }

  // Write col A labels
  for (const { row, label, bold, indent } of cfLabelRows) {
    const cell = ws.getCell(row, COL_LABEL);
    cell.value = label;
    cell.font = { name: "Calibri", size: 10, bold: bold ?? false };
    cell.alignment = { indent: indent ?? 0 };
    applyFill(cell, WHITE);
  }

  // --- Historical CF ---
  for (let i = 0; i < HIST_COLS.length; i++) {
    const c  = HIST_COLS[i];
    const cl = colLetter(c);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, c);
      cell.value = { formula };
      applyCFStyle(cell, row);
    };
    const setV = (row: number, val: number) => {
      const cell = ws.getCell(row, c);
      cell.value = val;
      applyCFStyle(cell, row);
    };

    setF(ROW.CF_NET_INCOME,    `${cl}${ROW.IS_NET_INCOME}`);
    setF(ROW.CF_DA_ADDBACK,    `${cl}${ROW.IS_DA}`);

    // Delta NWC = current NWC − prior NWC (positive = NWC grew = cash use)
    // hist[0]=oldest, so "prior" year is col i-1 (to the left)
    const hasPriorHist = i > 0;
    if (hasPriorHist) {
      const priorHistCl = colLetter(HIST_COLS[i - 1]);
      setF(ROW.CF_DELTA_NWC,
        `(${cl}${ROW.ASS_AR}-${cl}${ROW.ASS_AP})` +
        `-(${priorHistCl}${ROW.ASS_AR}-${priorHistCl}${ROW.ASS_AP})`);
    } else {
      setV(ROW.CF_DELTA_NWC, 0);
    }

    // Ops = NI + DA − ΔWC
    setF(ROW.CF_CASH_FROM_OPS,
      `${cl}${ROW.CF_NET_INCOME}+${cl}${ROW.CF_DA_ADDBACK}-${cl}${ROW.CF_DELTA_NWC}`);
    // CapEx: negative cash outflow from historical data
    setF(ROW.CF_CAPEX,         `-${cl}${ROW.ASS_CAPEX}`);
    setF(ROW.CF_CASH_FROM_INV, `${cl}${ROW.CF_CAPEX}`);
    // Financing: simplified as zero
    setV(ROW.CF_CASH_FROM_FIN, 0);
    setF(ROW.CF_NET_CHANGE,
      `${cl}${ROW.CF_CASH_FROM_OPS}+${cl}${ROW.CF_CASH_FROM_INV}+${cl}${ROW.CF_CASH_FROM_FIN}`);
    // Ending cash = actual reported year-end cash (from balance sheet)
    setF(ROW.CF_END_CASH, `${cl}${ROW.ASS_CASH}`);
    // Beginning cash: oldest year derives backward; later years chain from prior ending cash
    if (i === 0) {
      setF(ROW.CF_BEG_CASH, `${cl}${ROW.ASS_CASH}-${cl}${ROW.CF_NET_CHANGE}`);
    } else {
      const priorHistCl = colLetter(HIST_COLS[i - 1]);
      setF(ROW.CF_BEG_CASH, `${priorHistCl}${ROW.CF_END_CASH}`);
    }
  }

  // --- Projection CF ---
  for (let i = 0; i < PROJ_COLS.length; i++) {
    const col     = PROJ_COLS[i];
    const cl      = colLetter(col);
    const priorCl = i === 0 ? colLetter(COL_HIST_LAST) : colLetter(PROJ_COLS[i - 1]);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, col);
      cell.value = { formula };
      applyCFStyle(cell, row);
    };
    const setV = (row: number, val: number) => {
      const cell = ws.getCell(row, col);
      cell.value = val;
      applyCFStyle(cell, row);
    };

    setF(ROW.CF_NET_INCOME,    `${cl}${ROW.IS_NET_INCOME}`);
    setF(ROW.CF_DA_ADDBACK,    `${cl}${ROW.IS_DA}`);
    // Delta NWC from Supporting Schedules (written in Task 6)
    setF(ROW.CF_DELTA_NWC,     `${cl}${ROW.SCHED_DELTA_NWC}`);
    setF(ROW.CF_CASH_FROM_OPS,
      `${cl}${ROW.CF_NET_INCOME}+${cl}${ROW.CF_DA_ADDBACK}-${cl}${ROW.CF_DELTA_NWC}`);
    // CapEx = negative (Revenue × CapEx%)
    setF(ROW.CF_CAPEX,         `-${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_CAPEX_PCT}`);
    setF(ROW.CF_CASH_FROM_INV, `${cl}${ROW.CF_CAPEX}`);
    // Financing: simplified as zero
    setV(ROW.CF_CASH_FROM_FIN, 0);
    setF(ROW.CF_NET_CHANGE,
      `${cl}${ROW.CF_CASH_FROM_OPS}+${cl}${ROW.CF_CASH_FROM_INV}+${cl}${ROW.CF_CASH_FROM_FIN}`);
    // Beginning cash = prior year ending cash (chains H1→Y1→Y2→…)
    setF(ROW.CF_BEG_CASH, `${priorCl}${ROW.CF_END_CASH}`);
    setF(ROW.CF_END_CASH,  `${cl}${ROW.CF_BEG_CASH}+${cl}${ROW.CF_NET_CHANGE}`);
  }

  // ============================================================
  // SUPPORTING SCHEDULES — rows 114–126
  // ============================================================

  writeSectionHeader(ws, ROW.SCHED_HEADER, "Supporting Schedules", COL_LAST);

  // ── Working Capital Schedule ─────────────────────────────────
  writeLabel(ws, ROW.SCHED_WC,   "Working Capital Schedule", true);
  writeLabel(ws, ROW.SCHED_AR,   "Accounts Receivable",      false, 1);
  writeLabel(ws, ROW.SCHED_AP,   "Accounts Payable",         false, 1);
  writeLabel(ws, ROW.SCHED_NWC,  "Net Working Capital",      true);
  writeLabel(ws, ROW.SCHED_DELTA_NWC, "Change in NWC",       false, 1);

  // ── Depreciation Schedule ────────────────────────────────────
  writeLabel(ws, ROW.SCHED_DEPR,      "Depreciation / PP&E Schedule", true);
  writeLabel(ws, ROW.SCHED_PPE_OPEN,  "PP&E Opening Balance",         false, 1);
  writeLabel(ws, ROW.SCHED_CAPEX,     "CapEx Addition",               false, 1);
  writeLabel(ws, ROW.SCHED_DA,        "Less: Depreciation & Amortization", false, 1);
  writeLabel(ws, ROW.SCHED_PPE_CLOSE, "PP&E Closing Balance",         true);

  const SCHED_TOTAL_ROWS = new Set([ROW.SCHED_NWC, ROW.SCHED_PPE_CLOSE]);

  function applySchedStyle(cell: ExcelJS.Cell, row: number) {
    if (SCHED_TOTAL_ROWS.has(row)) { styleTotal(cell); cell.numFmt = FMT_NUM; }
    else { styleData(cell); cell.numFmt = FMT_NUM; }
  }

  // Style all label col-A cells
  const schedRows = [
    ROW.SCHED_AR, ROW.SCHED_AP, ROW.SCHED_NWC, ROW.SCHED_DELTA_NWC,
    ROW.SCHED_PPE_OPEN, ROW.SCHED_CAPEX, ROW.SCHED_DA, ROW.SCHED_PPE_CLOSE,
  ];

  // --- Historical schedule columns ---
  for (let i = 0; i < HIST_COLS.length; i++) {
    const c  = HIST_COLS[i];
    const cl = colLetter(c);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, c);
      cell.value = { formula };
      applySchedStyle(cell, row);
    };

    // Working Capital — pull from historical data
    setF(ROW.SCHED_AR,  `${cl}${ROW.ASS_AR}`);
    setF(ROW.SCHED_AP,  `${cl}${ROW.ASS_AP}`);
    setF(ROW.SCHED_NWC, `${cl}${ROW.SCHED_AR}-${cl}${ROW.SCHED_AP}`);

    // Delta NWC: compare to prior (older) hist column — hist[0]=oldest, so prior = i-1
    const hasPriorHist = i > 0;
    if (hasPriorHist) {
      const priorHistCl = colLetter(HIST_COLS[i - 1]);
      setF(ROW.SCHED_DELTA_NWC,
        `${cl}${ROW.SCHED_NWC}-${priorHistCl}${ROW.SCHED_NWC}`);
    } else {
      ws.getCell(ROW.SCHED_DELTA_NWC, c).value = 0;
      applySchedStyle(ws.getCell(ROW.SCHED_DELTA_NWC, c), ROW.SCHED_DELTA_NWC);
    }

    // Depreciation schedule — no historical PP&E data, show CapEx/DA for context only
    ws.getCell(ROW.SCHED_PPE_OPEN, c).value = 0;
    applySchedStyle(ws.getCell(ROW.SCHED_PPE_OPEN, c), ROW.SCHED_PPE_OPEN);
    setF(ROW.SCHED_CAPEX,     `${cl}${ROW.ASS_CAPEX}`);
    setF(ROW.SCHED_DA,        `${cl}${ROW.IS_DA}`);
    ws.getCell(ROW.SCHED_PPE_CLOSE, c).value = 0; // matches BS_PPE = 0 for hist
    applySchedStyle(ws.getCell(ROW.SCHED_PPE_CLOSE, c), ROW.SCHED_PPE_CLOSE);
  }

  // --- Projection schedule columns ---
  for (let i = 0; i < PROJ_COLS.length; i++) {
    const col     = PROJ_COLS[i];
    const cl      = colLetter(col);
    const priorCl = i === 0 ? colLetter(COL_HIST_LAST) : colLetter(PROJ_COLS[i - 1]);

    const setF = (row: number, formula: string) => {
      const cell = ws.getCell(row, col);
      cell.value = { formula };
      applySchedStyle(cell, row);
    };

    // ── Working Capital ──
    // AR = Revenue × DSO / 365  (DSO is integer days, no /100)
    setF(ROW.SCHED_AR,  `${cl}${ROW.IS_REVENUE}*${cl}${ROW.ASS_DSO}/365`);
    // AP = COGS × DPO / 365
    setF(ROW.SCHED_AP,  `${cl}${ROW.IS_COGS}*${cl}${ROW.ASS_DPO}/365`);
    setF(ROW.SCHED_NWC, `${cl}${ROW.SCHED_AR}-${cl}${ROW.SCHED_AP}`);
    // Delta NWC = current NWC − prior NWC
    setF(ROW.SCHED_DELTA_NWC,
      `${cl}${ROW.SCHED_NWC}-${priorCl}${ROW.SCHED_NWC}`);

    // ── Depreciation / PP&E ──
    // Opening = prior year's closing PP&E
    // Y1 prior = most-recent historical BS_PPE (= 0); Y2+ prior = prior SCHED_PPE_CLOSE
    const priorPPE = i === 0
      ? `${colLetter(COL_HIST_LAST)}${ROW.BS_PPE}`
      : `${priorCl}${ROW.SCHED_PPE_CLOSE}`;
    setF(ROW.SCHED_PPE_OPEN, priorPPE);
    // CapEx addition = negative CF_CAPEX (CF stores CapEx as negative cash flow)
    setF(ROW.SCHED_CAPEX,    `-${cl}${ROW.CF_CAPEX}`);
    // D&A matches the IS line
    setF(ROW.SCHED_DA,       `${cl}${ROW.IS_DA}`);
    // Closing = Opening + CapEx − D&A
    setF(ROW.SCHED_PPE_CLOSE,
      `${cl}${ROW.SCHED_PPE_OPEN}+${cl}${ROW.SCHED_CAPEX}-${cl}${ROW.SCHED_DA}`);
  }

  // ============================================================
  // TASK 7: CHARTS SECTION
  // ============================================================
  writeSectionHeader(ws, ROW.CHARTS_HEADER, "Charts", COL_LAST);
  writeLabel(ws, ROW.CHARTS_HEADER + 1, "Revenue & Gross Margin", true);
  writeLabel(ws, ROW.CHARTS_HEADER + 4, "Cash Flow (Projections)", true);

  // ── JS-computed chart data ──────────────────────────────────
  // hist is oldest→newest after the reversal at setup
  const histRevArr = hist.map((y) => y.revenue ?? 0); // already chronological

  // Build projection revenues by compounding from the most-recent historical year
  const projRevArr: number[] = [];
  {
    let prevR = histRevArr[histRevArr.length - 1] ?? 0;
    for (const ay of assumptions.years) {
      prevR = Math.round(prevR * (1 + ay.revenueGrowthRate / 100));
      projRevArr.push(prevR);
    }
  }

  // Gross Margin % (1 decimal)
  const histGMArr = hist.map((y) => {
    const r = y.revenue ?? 0;
    return r > 0 ? Math.round(((r - (y.cogs ?? 0)) / r) * 1000) / 10 : 0;
  });
  const projGMArr = assumptions.years.map((ay) =>
    Math.round(ay.grossMarginPct * 10) / 10
  );

  // EBITDA Margin % (EBITDA = GP − RD − SM − GA)
  const histEBITDAM = hist.map((y) => {
    const r = y.revenue ?? 0;
    const eb =
      r - (y.cogs ?? 0) - (y.rd ?? 0) - (y.sm ?? 0) - (y.ga ?? 0);
    return r > 0 ? Math.round((eb / r) * 1000) / 10 : 0;
  });
  const projEBITDAM = assumptions.years.map((ay) =>
    Math.round(
      (ay.grossMarginPct - ay.rdPct - ay.smPct - ay.gaPct) * 10
    ) / 10
  );

  // Operating CF & Free CF (projections only) — use most-recent hist year as base
  const lastHistYear = hist[hist.length - 1];
  const interestCarry = lastHistYear?.interestExpense ?? 0;
  const projOCFArr: number[] = [];
  const projFCFArr: number[] = [];
  {
    let prevR = histRevArr[histRevArr.length - 1] ?? 0;
    let prevNWC =
      (lastHistYear?.accountsReceivable ?? 0) - (lastHistYear?.accountsPayable ?? 0);
    for (const ay of assumptions.years) {
      const rev    = prevR * (1 + ay.revenueGrowthRate / 100);
      const cogs   = rev * (1 - ay.grossMarginPct / 100);
      const da     = rev * (ay.daPct / 100);
      const ebitda = rev * (ay.grossMarginPct - ay.rdPct - ay.smPct - ay.gaPct) / 100;
      const ebt    = ebitda - da - interestCarry;
      const ni     = ebt > 0 ? ebt * (1 - ay.taxRate / 100) : ebt;
      const ar     = rev * (ay.dso / 365);
      const ap     = cogs * (ay.dpo / 365);
      const nwc    = ar - ap;
      const dNWC   = nwc - prevNWC; // increase = use of cash
      const ocf    = Math.round(ni + da - dNWC);
      const capex  = Math.round(rev * (ay.capexPct / 100));
      projOCFArr.push(ocf);
      projFCFArr.push(ocf - capex);
      prevNWC = nwc;
      prevR   = rev;
    }
  }

  // ── Write computed values into label rows ───────────────────
  // histLabels is already oldest→newest (hist was reversed at setup)
  const chronHistLabels = histLabels;
  const allTimeLabels   = [...chronHistLabels, ...projLabels];
  const nHist = chronHistLabels.length;
  const nProj = projLabels.length;

  // Revenue data row (cols B→last, chronological — histRevArr is already oldest→newest)
  {
    const allRevs = [...histRevArr, ...projRevArr];
    ALL_DATA_COLS.slice(0, allRevs.length).forEach((col, i) => {
      const cell = ws.getCell(ROW.CHART_REVENUE_DATA, col);
      cell.value  = allRevs[i];
      cell.numFmt = FMT_NUM;
      styleData(cell);
    });
    writeLabel(ws, ROW.CHART_REVENUE_DATA, "Revenue", false, 1);
  }

  // Gross Margin % row (histGMArr already oldest→newest)
  {
    const allGM = [...histGMArr, ...projGMArr];
    ALL_DATA_COLS.slice(0, allGM.length).forEach((col, i) => {
      const cell = ws.getCell(ROW.CHART_GM_DATA, col);
      cell.value  = allGM[i] / 100; // decimal for FMT_PCT
      stylePct(cell);
    });
    writeLabel(ws, ROW.CHART_GM_DATA, "Gross Margin %", false, 1);
  }

  // OCF & FCF rows (projection cols only)
  PROJ_COLS.forEach((col, i) => {
    const ocfCell      = ws.getCell(ROW.CHART_OCF_DATA, col);
    ocfCell.value      = projOCFArr[i] ?? 0;
    ocfCell.numFmt     = FMT_NUM;
    styleData(ocfCell);

    const fcfCell      = ws.getCell(ROW.CHART_FCF_DATA, col);
    fcfCell.value      = projFCFArr[i] ?? 0;
    fcfCell.numFmt     = FMT_NUM;
    styleData(fcfCell);
  });
  writeLabel(ws, ROW.CHART_OCF_DATA, "Operating CF",   false, 1);
  writeLabel(ws, ROW.CHART_FCF_DATA, "Free Cash Flow", false, 1);

  // ── quickchart.io chart configs ─────────────────────────────
  const navyHex  = "#000C3F";
  const lblueHex = "#E7F2FF";
  const blueHex  = "#2E75B6"; // accent: EBITDA margin line

  // Build null-padded arrays so two datasets share one X-axis
  // histBars: vals is already oldest→newest; no reversal needed
  const histBars = (vals: number[]): (number | null)[] => {
    const result: (number | null)[] = [...vals];
    for (let k = 0; k < nProj; k++) result.push(null);
    return result;
  };
  const projBars = (vals: number[]): (number | null)[] => {
    const result: (number | null)[] = [];
    for (let k = 0; k < nHist; k++) result.push(null);
    result.push(...vals);
    return result;
  };

  // Chart 1 — Revenue (historical LBLUE + projected NAVY bars)
  const cfg1 = {
    type: "bar",
    data: {
      labels: allTimeLabels,
      datasets: [
        {
          label: "Historical",
          data: histBars(histRevArr),
          backgroundColor: lblueHex,
          borderColor: navyHex,
          borderWidth: 1,
        },
        {
          label: "Projected",
          data: projBars(projRevArr),
          backgroundColor: navyHex,
        },
      ],
    },
    options: {
      title: {
        display: true,
        text: `Revenue (${currency})`,
        fontStyle: "bold",
      },
      legend: { position: "bottom" },
      scales: { yAxes: [{ ticks: { beginAtZero: true } }] },
    },
  };

  // Chart 2 — Margin Profile (two lines: GM% and EBITDA%) — already oldest→newest
  const allGMLine = [...histGMArr, ...projGMArr];
  const allEBLine = [...histEBITDAM, ...projEBITDAM];
  const cfg2 = {
    type: "line",
    data: {
      labels: allTimeLabels,
      datasets: [
        {
          label: "Gross Margin %",
          data: allGMLine,
          borderColor: navyHex,
          backgroundColor: "transparent",
          borderWidth: 2,
          pointRadius: 4,
          fill: false,
        },
        {
          label: "EBITDA Margin %",
          data: allEBLine,
          borderColor: blueHex,
          backgroundColor: "transparent",
          borderWidth: 2,
          pointRadius: 4,
          fill: false,
          borderDash: [5, 3],
        },
      ],
    },
    options: {
      title: {
        display: true,
        text: "Margin Profile (%)",
        fontStyle: "bold",
      },
      legend: { position: "bottom" },
      scales: { yAxes: [{ ticks: { beginAtZero: false } }] },
    },
  };

  // Chart 3 — Cash Flow (Operating CF + Free CF, projections only)
  const cfg3 = {
    type: "bar",
    data: {
      labels: projLabels,
      datasets: [
        {
          label: "Operating CF",
          data: projOCFArr,
          backgroundColor: navyHex,
        },
        {
          label: "Free Cash Flow",
          data: projFCFArr,
          backgroundColor: lblueHex,
          borderColor: navyHex,
          borderWidth: 1,
        },
      ],
    },
    options: {
      title: {
        display: true,
        text: `Cash Flow (${currency})`,
        fontStyle: "bold",
      },
      legend: { position: "bottom" },
      scales: { yAxes: [{ ticks: { beginAtZero: false } }] },
    },
  };

  // ── Fetch all 3 PNGs in parallel; silently skip any that fail ──
  const [png1, png2, png3] = await Promise.all([
    fetchChartPng(cfg1),
    fetchChartPng(cfg2),
    fetchChartPng(cfg3),
  ]);

  // ── Embed charts as floating images ──────────────────────────
  // We pass images via base64 string (ExcelJS.Image.base64) to avoid the
  // Buffer<ArrayBufferLike> vs Buffer<ArrayBuffer> type mismatch introduced
  // in @types/node v22+.  The runtime behaviour is identical.
  //
  // For the range positions, ExcelJS's strict Anchor type requires
  // nativeCol/Row offsets that we don't need, so we use the
  // `as unknown as ExcelJS.ImageRange` escape — same pattern as writeBuffer.

  // Chart 1 (Revenue)  — cols A–D, rows 137–157 (0-based: col 0–4, row 136–156)
  if (png1) {
    const imgId1 = wb.addImage({ base64: png1.toString("base64"), extension: "png" });
    ws.addImage(imgId1, {
      tl: { col: 0, row: 136 },
      br: { col: 4, row: 156 },
      editAs: "oneCell",
    } as unknown as ExcelJS.ImageRange);
  }

  // Chart 2 (Margins)  — cols E–I, rows 137–157 (0-based: col 4–9, row 136–156)
  if (png2) {
    const imgId2 = wb.addImage({ base64: png2.toString("base64"), extension: "png" });
    ws.addImage(imgId2, {
      tl: { col: 4, row: 136 },
      br: { col: 9, row: 156 },
      editAs: "oneCell",
    } as unknown as ExcelJS.ImageRange);
  }

  // Chart 3 (Cash Flow) — cols A–I, rows 159–179 (0-based: col 0–9, row 158–178)
  if (png3) {
    const imgId3 = wb.addImage({ base64: png3.toString("base64"), extension: "png" });
    ws.addImage(imgId3, {
      tl: { col: 0, row: 158 },
      br: { col: 9, row: 178 },
      editAs: "oneCell",
    } as unknown as ExcelJS.ImageRange);
  }

  // Suppress still-unused colour constants (no true CF formatting in ExcelJS)
  void GREEN; void RED;

  return await wb.xlsx.writeBuffer() as unknown as Buffer;
}
