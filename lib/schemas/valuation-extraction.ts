// =============================================================================
// VALUATION EXTRACTION SCHEMA
// =============================================================================
// Expected AI response shape when extracting historical financials from
// uploaded documents (P&L, balance sheet, management accounts, etc.)
// All monetary values in the company's reporting currency.
// Null means the line item was not found in the uploaded documents.
// =============================================================================

export const ValuationExtractionSchema = {
  years: [
    {
      label: "FY 2024",
      revenue: 2400000,
      cogs: 720000,
      rd: 240000,
      sm: 360000,
      ga: 180000,
      da: 60000,
      interestExpense: 12000,
      taxRate: 25.0,
      capex: 48000,
      cash: 800000,
      accountsReceivable: 200000,
      accountsPayable: 60000,
      longTermDebt: 300000,
    },
    {
      label: "FY 2023",
      revenue: 1800000,
      cogs: 576000,
      rd: 198000,
      sm: 288000,
      ga: 144000,
      da: 45000,
      interestExpense: 9000,
      taxRate: 25.0,
      capex: 36000,
      cash: 600000,
      accountsReceivable: 150000,
      accountsPayable: 48000,
      longTermDebt: 300000,
    },
  ],
  extractionSummary:
    "Found 2 years of financial data (FY 2024 and FY 2023) from the uploaded P&L and balance sheet. Revenue, COGS, and operating expenses were clearly stated. D&A was inferred from the depreciation schedule. Balance sheet items are available for FY 2024 only — FY 2023 balance sheet was not in the uploaded files, so those fields are null.",
};
