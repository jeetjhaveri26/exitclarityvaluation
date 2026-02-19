/**
 * DecisionMemoPdf — @react-pdf/renderer document for the Decision Memo.
 *
 * Sections:
 * 1. Cover page (dark) with executive summary
 * 2. Buyer Categories comparison table
 * 3. What You Get vs What You Give Up (per category)
 * 4. Decision Framework (tradeoff matrix, tensions, recommendation, next steps)
 * 5. CTA footer
 */
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
} from "@react-pdf/renderer";
import { colors, pagePadding } from "./styles";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  ScaleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ArrowRightIcon,
} from "./icons";
import {
  CoverPage,
  PageFooter,
  SectionHeader,
  CtaBlock,
  shared,
} from "./shared-pdf-components";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface DecisionMemoPdfData {
  companyName: string;
  executiveSummary: string;
  categories: Array<{
    name: string;
    fitScore: number;
    expectedStructure: string;
    timeline: string;
    keyStrength: string;
    keyRisk: string;
    fitAndLikelihood: string;
    speedAndStructure: string;
    whatYouGiveUp: string;
  }>;
  closingSummary: string;
  tradeoffMatrix: Array<{
    priority: string;
    bestPath: string;
    why: string;
  }>;
  tensionsToResolve: Array<{
    tension: string;
    affectsCategories: string[];
    whyItMatters: string;
  }>;
  recommendation: string;
  nextSteps: string[];
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const s = StyleSheet.create({
  /* ---- Table ---- */
  table: {
    marginTop: 8,
    marginBottom: 12,
  },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: colors.slate50,
    borderBottomWidth: 2,
    borderBottomColor: colors.slate200,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: colors.slate100,
  },
  tableHeaderCell: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
    paddingVertical: 7,
    paddingHorizontal: 8,
    letterSpacing: 0.3,
  },
  tableCell: {
    fontSize: 9,
    color: colors.gray700,
    paddingVertical: 7,
    paddingHorizontal: 8,
    lineHeight: 1.45,
  },
  tableCellBold: {
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
  },
  tableCellHighlight: {
    fontFamily: "Helvetica-Bold",
    color: colors.blue600,
  },
  fitPillWrap: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "flex-start",
  },
  fitPillText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1,
  },
  fitGreen: {
    backgroundColor: "#d1fae5",
    borderColor: "#6ee7b7",
  },
  fitGreenText: {
    color: "#065f46",
  },
  fitBlue: {
    backgroundColor: "#dbeafe",
    borderColor: "#93c5fd",
  },
  fitBlueText: {
    color: "#1e40af",
  },
  fitGray: {
    backgroundColor: colors.gray100,
    borderColor: colors.gray300,
  },
  fitGrayText: {
    color: colors.gray700,
  },

  /* ---- Tradeoff section ---- */
  tradeoffSection: {
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.slate100,
  },
  tradeoffLabel: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.5,
    color: colors.slate400,
  },
  tradeoffName: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginTop: 2,
    marginBottom: 8,
  },
  tradeoffGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  tradeoffItem: {
    width: "48%",
    padding: 10,
    backgroundColor: colors.slate50,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.slate200,
    marginRight: "2%",
    marginBottom: 8,
    overflow: "hidden",
  },
  tradeoffItemGiveUp: {
    width: "100%",
    marginRight: 0,
    backgroundColor: colors.red50,
    borderColor: colors.red200,
  },
  tradeoffItemHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  tradeoffItemLabel: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.3,
    color: colors.slate600,
    marginLeft: 4,
  },

  /* ---- Closing summary ---- */
  closingSummary: {
    padding: 12,
    backgroundColor: colors.slate50,
    borderLeftWidth: 4,
    borderLeftColor: colors.slate800,
    borderRadius: 4,
    marginTop: 8,
    marginBottom: 12,
    overflow: "hidden",
  },

  /* ---- Tension item ---- */
  tensionItem: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 6,
    marginBottom: 8,
    overflow: "hidden",
  },
  tensionBullet: {
    width: 20,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.slate100,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    flexShrink: 0,
  },
  tensionBulletText: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
  },
  tensionStatement: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 3,
    flexShrink: 1,
  },
  tensionWhyItMatters: {
    fontSize: 9,
    lineHeight: 1.55,
    color: colors.gray600,
    flexShrink: 1,
  },
  tensionAffects: {
    fontSize: 8.5,
    color: colors.slate400,
  },

  /* ---- Recommendation ---- */
  recommendation: {
    padding: 14,
    backgroundColor: colors.green50,
    borderWidth: 2,
    borderColor: colors.green300,
    borderRadius: 6,
    marginBottom: 14,
    overflow: "hidden",
  },
  recommendationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  recommendationTitle: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: "#166534",
    marginLeft: 6,
  },

  /* ---- Next Steps ---- */
  nextStepsTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
    marginBottom: 8,
  },
  nextStepItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 5,
  },
});

/* ------------------------------------------------------------------ */
/*  Fit score pill                                                     */
/* ------------------------------------------------------------------ */

function FitPill({ score }: { score: number }) {
  const wrapStyle = score >= 80 ? s.fitGreen : score >= 60 ? s.fitBlue : s.fitGray;
  const textStyle = score >= 80 ? s.fitGreenText : score >= 60 ? s.fitBlueText : s.fitGrayText;
  return (
    <View style={[s.fitPillWrap, wrapStyle]}>
      <Text style={[s.fitPillText, textStyle]}>{score}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Main document                                                      */
/* ------------------------------------------------------------------ */

export function DecisionMemoPdf({ data }: { data: DecisionMemoPdfData }) {
  // Filter out marketing CTAs from next steps (same as web version)
  const filteredNextSteps = data.nextSteps.filter(
    (step) =>
      !step.toLowerCase().includes("contact help@") &&
      !step.toLowerCase().includes("exitvelocity")
  );

  // Column widths for comparison table (percentage approximations)
  const colW = {
    name: "16%",
    fit: "8%",
    structure: "20%",
    timeline: "14%",
    strength: "21%",
    risk: "21%",
  } as const;

  return (
    <Document
      title={`${data.companyName} - Decision Memo`}
      author="ExitClarity"
    >
      {/* ---- Cover Page ---- */}
      <CoverPage
        title={`Exit Path\nDecision Memo`}
        companyName={data.companyName}
        summaryLabel="EXECUTIVE SUMMARY"
        summaryText={data.executiveSummary}
        documentType="Decision Memo"
      />

      {/* ---- Comparison Table ---- */}
      <Page size="LETTER" style={shared.page} wrap>
        <View style={shared.contentWrap}>
          <SectionHeader
            title="Buyer Categories Under Consideration"
            subtitle={`${data.categories.length} paths compared side by side`}
          />

          <View style={s.table}>
            {/* Header row */}
            <View style={s.tableHeaderRow}>
              <Text style={[s.tableHeaderCell, { width: colW.name }]}>
                CATEGORY
              </Text>
              <Text style={[s.tableHeaderCell, { width: colW.fit }]}>FIT</Text>
              <Text style={[s.tableHeaderCell, { width: colW.structure }]}>
                EXPECTED STRUCTURE
              </Text>
              <Text style={[s.tableHeaderCell, { width: colW.timeline }]}>
                TIMELINE
              </Text>
              <Text style={[s.tableHeaderCell, { width: colW.strength }]}>
                KEY STRENGTH
              </Text>
              <Text style={[s.tableHeaderCell, { width: colW.risk }]}>
                KEY RISK
              </Text>
            </View>
            {/* Data rows */}
            {data.categories.map((cat, i) => (
              <View key={i} style={s.tableRow} wrap={false}>
                <Text
                  style={[
                    s.tableCell,
                    s.tableCellBold,
                    { width: colW.name },
                  ]}
                >
                  {cat.name}
                </Text>
                <View
                  style={[
                    { width: colW.fit, paddingVertical: 7, paddingHorizontal: 8 },
                  ]}
                >
                  <FitPill score={cat.fitScore} />
                </View>
                <Text style={[s.tableCell, { width: colW.structure }]}>
                  {cat.expectedStructure}
                </Text>
                <Text style={[s.tableCell, { width: colW.timeline }]}>
                  {cat.timeline}
                </Text>
                <Text style={[s.tableCell, { width: colW.strength }]}>
                  {cat.keyStrength}
                </Text>
                <Text style={[s.tableCell, { width: colW.risk }]}>
                  {cat.keyRisk}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <PageFooter documentType="Decision Memo" />
      </Page>

      {/* ---- What You Get vs What You Give Up (separate page) ---- */}
      <Page size="LETTER" style={shared.page} wrap>
        <View style={shared.contentWrap}>
          <SectionHeader
            title="What You Get vs. What You Give Up"
            subtitle="Detailed comparison by category"
          />

          {data.categories.map((cat, i) => (
            <View key={i} style={s.tradeoffSection} wrap={false}>
              <Text style={s.tradeoffLabel}>
                CATEGORY {String.fromCharCode(65 + i)}
              </Text>
              <Text style={s.tradeoffName}>{cat.name}</Text>
              <View style={s.tradeoffGrid}>
                <View style={s.tradeoffItem}>
                  <View style={s.tradeoffItemHeader}>
                    <TrendingUpIcon size={11} color={colors.green600} />
                    <Text style={s.tradeoffItemLabel}>FIT & LIKELIHOOD</Text>
                  </View>
                  <Text style={shared.bodyTextSmall}>
                    {cat.fitAndLikelihood}
                  </Text>
                </View>
                <View style={s.tradeoffItem}>
                  <View style={s.tradeoffItemHeader}>
                    <ScaleIcon size={11} color={colors.blue600} />
                    <Text style={s.tradeoffItemLabel}>SPEED & STRUCTURE</Text>
                  </View>
                  <Text style={shared.bodyTextSmall}>
                    {cat.speedAndStructure}
                  </Text>
                </View>
                <View style={[s.tradeoffItem, s.tradeoffItemGiveUp]}>
                  <View style={s.tradeoffItemHeader}>
                    <TrendingDownIcon size={11} color={colors.red600} />
                    <Text style={s.tradeoffItemLabel}>WHAT YOU GIVE UP</Text>
                  </View>
                  <Text style={shared.bodyTextSmall}>{cat.whatYouGiveUp}</Text>
                </View>
              </View>
            </View>
          ))}

          {/* Closing Summary */}
          {data.closingSummary && (
            <View style={s.closingSummary} wrap={false}>
              <Text style={shared.bodyText}>{data.closingSummary}</Text>
            </View>
          )}
        </View>
        <PageFooter documentType="Decision Memo" />
      </Page>

      {/* ---- Decision Framework ---- */}
      <Page size="LETTER" style={shared.page} wrap>
        <View style={shared.contentWrap}>
          <SectionHeader
            title="Decision Framework"
            subtitle="Priorities, tensions, and recommendation"
          />

          {/* Tradeoff Matrix */}
          {data.tradeoffMatrix.length > 0 && (
            <View style={{ marginBottom: 14 }}>
              <View style={shared.subSectionHeader}>
                <ScaleIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>If You Prioritize...</Text>
              </View>
              <View style={s.table}>
                <View style={s.tableHeaderRow}>
                  <Text style={[s.tableHeaderCell, { width: "25%" }]}>
                    IF YOU PRIORITIZE...
                  </Text>
                  <Text style={[s.tableHeaderCell, { width: "25%" }]}>
                    BEST PATH
                  </Text>
                  <Text style={[s.tableHeaderCell, { width: "50%" }]}>WHY</Text>
                </View>
                {data.tradeoffMatrix.map((row, i) => (
                  <View key={i} style={s.tableRow} wrap={false}>
                    <Text
                      style={[
                        s.tableCell,
                        s.tableCellBold,
                        { width: "25%" },
                      ]}
                    >
                      {row.priority}
                    </Text>
                    <Text
                      style={[
                        s.tableCell,
                        s.tableCellHighlight,
                        { width: "25%" },
                      ]}
                    >
                      {row.bestPath}
                    </Text>
                    <Text style={[s.tableCell, { width: "50%" }]}>
                      {row.why}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Key Tensions */}
          {data.tensionsToResolve.length > 0 && (
            <View style={{ marginBottom: 14 }}>
              <View style={shared.subSectionHeader}>
                <AlertTriangleIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>
                  Key Tensions to Resolve
                </Text>
              </View>
              {data.tensionsToResolve.map((t, i) => (
                <View key={i} style={s.tensionItem} wrap={false}>
                  <View style={s.tensionBullet}>
                    <Text style={s.tensionBulletText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
                    <Text style={s.tensionStatement}>
                      {t.tension}
                      {t.affectsCategories.length > 0 && (
                        <Text style={s.tensionAffects}>
                          {" "}
                          — affects {t.affectsCategories.join(", ")}
                        </Text>
                      )}
                    </Text>
                    <Text style={s.tensionWhyItMatters}>{t.whyItMatters}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Recommendation */}
          <View style={s.recommendation} wrap={false}>
            <View style={s.recommendationHeader}>
              <CheckCircleIcon size={14} color={colors.green600} />
              <Text style={s.recommendationTitle}>Recommendation</Text>
            </View>
            <Text style={shared.bodyText}>{data.recommendation}</Text>
          </View>

          {/* Next Steps */}
          {filteredNextSteps.length > 0 && (
            <View style={{ marginBottom: 12 }} wrap={false}>
              <Text style={s.nextStepsTitle}>Next Steps</Text>
              {filteredNextSteps.map((step, i) => (
                <View key={i} style={s.nextStepItem}>
                  <View style={{ marginRight: 6, marginTop: 1 }}>
                    <ArrowRightIcon size={10} color={colors.gray400} />
                  </View>
                  <Text style={shared.listText}>{step}</Text>
                </View>
              ))}
            </View>
          )}

          <CtaBlock />
        </View>
        <PageFooter documentType="Decision Memo" />
      </Page>
    </Document>
  );
}
