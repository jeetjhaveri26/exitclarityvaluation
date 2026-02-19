/**
 * DeepDivePdf — @react-pdf/renderer document for Buyer Category Deep Dive.
 *
 * Sections:
 * 1. Cover page (dark) with fit score badge
 * 2. Why This Buyer Type (Acquisition Case, Why this category, Strengths & Gaps)
 * 3. Example Buyers
 * 4. Deal Structure & Tensions
 * 5. Your Leverage Position (What You Have, Working Against You, What You Can Build)
 * 6. Preparation Roadmap (High priority + Additional)
 * 7. Mentor Advice callout (if present)
 * 8. CTA footer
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
  TargetIcon,
  UsersIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  Building2Icon,
  DollarSignIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  SparklesIcon,
  ClockIcon,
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

export interface DeepDivePdfData {
  categoryName: string;
  companyName: string;
  fitScore: number;
  description?: string;
  buyerThesis: {
    acquisitionCase: string;
    whyThisCategory: string;
  };
  strengths: string[];
  gaps: string[];
  exampleBuyers: Array<{
    name: string;
    rationale: string;
    maActivity?: string;
  }>;
  dealStructure: {
    cashEquitySplit: string;
    earnoutNorms: string;
    employmentTerms: string;
  };
  structures: Array<{
    upfrontCashRange: string;
    earnoutLikelihood: string;
    retentionExpectation: string;
    rationale?: string;
  }>;
  tensions: Array<{
    statement: string;
    whyItMatters: string;
    options: string[];
    rank: number;
    severity?: string;
  }>;
  leverage: {
    have: string[];
    against: string[];
    canBuild: string[];
    tacticalAdvice?: string;
  };
  mentorAdvice: string | null;
  prepRoadmap: Array<{
    action: string;
    improve?: string;
    priority: string;
    timeline: string;
    rationale: string;
    whyItMatters?: string;
    type?: string;
    targetGood?: string;
    targetMinimumViable?: string;
    currentState?: string | null;
    whatToBuild?: string;
    mentorTip?: string;
  }>;
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const s = StyleSheet.create({
  /* ---- Fit badge on cover ---- */
  fitBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    marginTop: 16,
  },
  fitBadgeGreen: {
    backgroundColor: "rgba(16,185,129,0.15)",
    borderColor: "rgba(16,185,129,0.4)",
  },
  fitBadgeBlue: {
    backgroundColor: "rgba(59,130,246,0.15)",
    borderColor: "rgba(59,130,246,0.4)",
  },
  fitBadgeGray: {
    backgroundColor: "rgba(148,163,184,0.15)",
    borderColor: "rgba(148,163,184,0.4)",
  },
  fitScore: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: colors.white,
    marginRight: 6,
  },
  fitLabel: {
    fontSize: 10,
    color: "rgba(255,255,255,0.8)",
  },

  /* ---- Buyer card ---- */
  buyerCard: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 6,
    backgroundColor: "#fafafa",
    marginBottom: 8,
    overflow: "hidden",
  },
  buyerName: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 4,
  },

  /* ---- Structure grid (3-col) ---- */
  structureGrid: {
    flexDirection: "row",
    marginTop: 8,
    marginBottom: 12,
  },
  structureCard: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    padding: 10,
    backgroundColor: colors.slate50,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: 6,
    marginRight: 8,
    overflow: "hidden",
  },
  structureCardLast: {
    marginRight: 0,
  },
  structureLabel: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.5,
    color: colors.slate500,
    marginBottom: 4,
  },
  structureValue: {
    fontSize: 9,
    color: colors.gray700,
    lineHeight: 1.5,
    flexShrink: 1,
  },

  /* ---- Tension card ---- */
  tensionCard: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: colors.gray200,
    borderRadius: 6,
    marginBottom: 8,
    overflow: "hidden",
  },
  tensionRank: {
    width: 24,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.slate100,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  tensionRankText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
  },
  tensionContent: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  tensionStatement: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    flexShrink: 1,
  },
  tensionWhyItMatters: {
    fontSize: 9,
    lineHeight: 1.55,
    color: colors.gray600,
    flexShrink: 1,
  },
  severityBadgeWrap: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
    marginLeft: 6,
    alignSelf: "center",
  },
  severityBadgeText: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1,
  },
  severityHigh: {
    color: colors.red600,
    borderColor: colors.red300,
    backgroundColor: colors.red50,
  },
  severityMedium: {
    color: colors.amber600,
    borderColor: colors.amber300,
    backgroundColor: colors.amber50,
  },
  tensionOptions: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
  },
  tensionOption: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 3,
  },
  tensionOptionText: {
    fontSize: 9,
    lineHeight: 1.55,
    color: colors.gray600,
    flex: 1,
    flexShrink: 1,
  },

  /* ---- Prep card ---- */
  prepCard: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    paddingLeft: 14,
    backgroundColor: "#fafafa",
    borderWidth: 1,
    borderColor: colors.gray200,
    borderLeftWidth: 4,
    borderRadius: 6,
    marginBottom: 8,
    overflow: "hidden",
  },
  prepCardHigh: {
    borderLeftColor: colors.slate800,
  },
  prepCardOther: {
    borderLeftColor: colors.slate300,
  },
  prepHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  prepAction: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    flex: 1,
    flexShrink: 1,
    marginRight: 8,
  },
  prepMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },
  prepTimeline: {
    fontSize: 8.5,
    color: colors.slate500,
    marginLeft: 4,
  },
  prepTypeBadgeWrap: {
    borderWidth: 1,
    borderColor: colors.gray200,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 99,
    marginRight: 6,
    backgroundColor: colors.white,
    justifyContent: "center",
    alignItems: "center",
  },
  prepTypeBadgeText: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
    lineHeight: 1,
  },
  prepTargets: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
  },
  prepTargetRow: {
    flexDirection: "row",
    marginBottom: 2,
  },
  prepTargetLabel: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: colors.slate500,
    marginRight: 4,
    width: 90,
  },
  prepTargetValue: {
    fontSize: 8.5,
    color: colors.gray700,
    flex: 1,
  },

  /* ---- Prep detail rows (What to Build / Mentor Tip) ---- */
  prepDetailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: colors.slate50,
    borderRadius: 4,
    marginTop: 6,
    overflow: "hidden",
  },
  prepDetailRowMentor: {
    backgroundColor: "#fefce8",
  },
  prepDetailIcon: {
    marginRight: 5,
    marginTop: 1,
    flexShrink: 0,
  },
  prepDetailLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
  },
  prepDetailContent: {
    fontSize: 8,
    lineHeight: 1.55,
    color: colors.slate500,
    flex: 1,
  },

  /* ---- Mentor callout ---- */
  mentorCallout: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.slate50,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: 6,
    marginTop: 10,
    marginBottom: 10,
    overflow: "hidden",
  },
  mentorCalloutTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 4,
  },
  mentorCalloutText: {
    fontSize: 9.5,
    lineHeight: 1.65,
    color: colors.slate600,
  },
});

/* ------------------------------------------------------------------ */
/*  Helper: Fit score badge style                                      */
/* ------------------------------------------------------------------ */

function getFitBadgeStyle(score: number) {
  if (score >= 80) return s.fitBadgeGreen;
  if (score >= 60) return s.fitBadgeBlue;
  return s.fitBadgeGray;
}

function getFitLabel(score: number) {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

/* ------------------------------------------------------------------ */
/*  Main document                                                      */
/* ------------------------------------------------------------------ */

export function DeepDivePdf({ data }: { data: DeepDivePdfData }) {
  const sortedTensions = [...data.tensions].sort((a, b) => a.rank - b.rank);
  const highPrep = data.prepRoadmap.filter(
    (p) => p.priority.toLowerCase() === "high"
  );
  const otherPrep = data.prepRoadmap.filter(
    (p) => p.priority.toLowerCase() !== "high"
  );

  return (
    <Document
      title={`${data.companyName} - ${data.categoryName} Deep Dive`}
      author="ExitClarity"
    >
      {/* ---- Cover Page ---- */}
      <CoverPage
        title={`Buyer Category\nDeep Dive`}
        companyName={data.companyName}
        summaryLabel={data.categoryName}
        summaryText={
          data.description ||
          data.buyerThesis.acquisitionCase ||
          "Comprehensive analysis of this buyer category."
        }
        documentType="Buyer Deep Dive"
      >
        <View style={[s.fitBadge, getFitBadgeStyle(data.fitScore)]}>
          <Text style={s.fitScore}>{data.fitScore}</Text>
          <Text style={s.fitLabel}>{getFitLabel(data.fitScore)}</Text>
        </View>
      </CoverPage>

      {/* ---- Why This Buyer Type ---- */}
      <Page size="LETTER" style={shared.page} wrap>
        <View style={shared.contentWrap}>
          <SectionHeader
            title="Why This Buyer Type"
            subtitle={`Strategic rationale for ${data.categoryName}`}
          />

          {/* Acquisition Case */}
          {data.buyerThesis.acquisitionCase ? (
            <View style={{ marginBottom: 14 }} wrap={false}>
              <View style={shared.subSectionHeader}>
                <TargetIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>The Acquisition Case</Text>
              </View>
              <Text style={shared.bodyText}>
                {data.buyerThesis.acquisitionCase}
              </Text>
            </View>
          ) : null}

          {/* Why this category */}
          {data.buyerThesis.whyThisCategory ? (
            <View style={{ marginBottom: 14 }} wrap={false}>
              <View style={shared.subSectionHeader}>
                <UsersIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>
                  Why {data.categoryName}
                </Text>
              </View>
              <Text style={shared.bodyText}>
                {data.buyerThesis.whyThisCategory}
              </Text>
            </View>
          ) : null}

          {/* Strengths & Gaps — two columns */}
          {(data.strengths.length > 0 || data.gaps.length > 0) && (
            <View style={shared.twoColumn} wrap={false}>
              {data.strengths.length > 0 && (
                <View style={[shared.column, shared.columnGreen]}>
                  <View style={shared.columnHeader}>
                    <TrendingUpIcon size={12} color={colors.green600} />
                    <Text style={shared.columnTitle}>What They'd Value</Text>
                  </View>
                  {data.strengths.map((str, i) => (
                    <View key={i} style={shared.listItem}>
                      <View style={shared.listBulletIcon}>
                        <ArrowRightIcon size={10} color={colors.gray400} />
                      </View>
                      <Text style={shared.listText}>{str}</Text>
                    </View>
                  ))}
                </View>
              )}
              {data.gaps.length > 0 && (
                <View style={[shared.column, shared.columnAmber]}>
                  <View style={shared.columnHeader}>
                    <TrendingDownIcon size={12} color={colors.amber600} />
                    <Text style={shared.columnTitle}>What They'd Probe</Text>
                  </View>
                  {data.gaps.map((gap, i) => (
                    <View key={i} style={shared.listItem}>
                      <View style={shared.listBulletIcon}>
                        <AlertCircleIcon size={10} color={colors.gray400} />
                      </View>
                      <Text style={shared.listText}>{gap}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Example Buyers */}
          {data.exampleBuyers.length > 0 && (
            <View style={{ marginTop: 14 }}>
              <View style={shared.subSectionHeader}>
                <Building2Icon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>Example Buyers</Text>
              </View>
              {data.exampleBuyers.map((buyer, i) => (
                <View key={i} style={s.buyerCard} wrap={false}>
                  <Text style={s.buyerName}>{buyer.name}</Text>
                  <Text style={shared.bodyTextSmall}>{buyer.rationale}</Text>
                  {buyer.maActivity && (
                    <Text
                      style={[
                        shared.bodyTextSmall,
                        { marginTop: 4, color: colors.slate500, fontStyle: "italic" },
                      ]}
                    >
                      M&A Activity: {buyer.maActivity}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
        <PageFooter documentType="Buyer Deep Dive" />
      </Page>

      {/* ---- Deal Structure & Tensions ---- */}
      <Page size="LETTER" style={shared.page} wrap>
        <View style={shared.contentWrap}>
          <SectionHeader
            title="Deal Structure & Tensions"
            subtitle="Expected terms and negotiation dynamics"
          />

          {/* Structure cards (3-col) */}
          <View style={shared.subSectionHeader}>
            <DollarSignIcon size={14} color={colors.slate500} />
            <Text style={shared.subSectionTitle}>Expected Deal Structure</Text>
          </View>
          <View style={s.structureGrid}>
            {/* Cash vs. Equity */}
            {(() => {
              const raw = data.structures?.[0]?.upfrontCashRange || data.dealStructure.cashEquitySplit || "Varies by deal";
              const commaIdx = raw.indexOf(",");
              const title = commaIdx > 0 ? raw.substring(0, commaIdx) : raw;
              const detail = commaIdx > 0 ? raw : null;
              const rationale = data.structures?.[0]?.rationale || "";
              const subtext = [detail, rationale].filter(Boolean).join(". ");
              return (
                <View style={s.structureCard}>
                  <Text style={s.structureLabel}>CASH VS. EQUITY</Text>
                  <Text style={[s.structureValue, { fontFamily: "Helvetica-Bold" }]}>{title}</Text>
                  {subtext ? <Text style={[s.structureValue, { marginTop: 3, fontSize: 8 }]}>{subtext}</Text> : null}
                </View>
              );
            })()}
            {/* Earnout */}
            {(() => {
              const likelihood = data.structures?.[0]?.earnoutLikelihood;
              const earnoutTitle = likelihood
                ? `${likelihood.charAt(0).toUpperCase() + likelihood.slice(1)} Likelihood`
                : "TBD";
              const rawNorms = data.dealStructure.earnoutNorms || "";
              const cleanNorms = rawNorms.replace(/[⚠️*#]+/g, "").replace(/Earnout Likelihood:\s*/gi, "").replace(/^(High|Medium|Low)\s+/i, "").replace(/\s+/g, " ").trim();
              const tacticalRaw = data.leverage?.tacticalAdvice || "";
              const parts: string[] = [];
              if (cleanNorms && cleanNorms !== tacticalRaw) parts.push(cleanNorms);
              if (tacticalRaw) parts.push(tacticalRaw);
              const subtext = parts.length > 0 ? parts.join(" ") : null;
              return (
                <View style={s.structureCard}>
                  <Text style={s.structureLabel}>EARNOUT EXPECTATIONS</Text>
                  <Text style={[s.structureValue, { fontFamily: "Helvetica-Bold" }]}>{earnoutTitle}</Text>
                  {subtext && <Text style={[s.structureValue, { marginTop: 3, fontSize: 8 }]}>{subtext}</Text>}
                </View>
              );
            })()}
            {/* Retention */}
            {(() => {
              const raw = data.structures?.[0]?.retentionExpectation || data.dealStructure.employmentTerms || "Negotiated case-by-case";
              const splitMatch = raw.match(/^(.+?\b(?:months?|years?)\b)(.*)/i);
              const title = splitMatch ? splitMatch[1] : raw;
              const rest = splitMatch?.[2]?.replace(/^\s*(?:with|,)\s*/i, "").trim() || null;
              const mentor = data.mentorAdvice || "";
              const parts: string[] = [];
              if (rest) parts.push(rest.charAt(0).toUpperCase() + rest.slice(1));
              if (mentor) parts.push(mentor);
              const subtext = parts.length > 0 ? parts.join(". ") : null;
              return (
                <View style={[s.structureCard, s.structureCardLast]}>
                  <Text style={s.structureLabel}>RETENTION & TRANSITION</Text>
                  <Text style={[s.structureValue, { fontFamily: "Helvetica-Bold" }]}>{title}</Text>
                  {subtext && <Text style={[s.structureValue, { marginTop: 3, fontSize: 8 }]}>{subtext}</Text>}
                </View>
              );
            })()}
          </View>

          {/* Tensions */}
          {sortedTensions.length > 0 && (
            <View style={{ marginTop: 6 }}>
              <View style={shared.subSectionHeader}>
                <AlertTriangleIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>Tensions to Navigate</Text>
              </View>
              {sortedTensions.map((tension, i) => (
                <View key={i} style={s.tensionCard} wrap={false}>
                  <View style={s.tensionRank}>
                    <Text style={s.tensionRankText}>#{tension.rank}</Text>
                  </View>
                  <View style={s.tensionContent}>
                    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginBottom: 3 }}>
                      <Text style={s.tensionStatement}>{tension.statement}</Text>
                      {tension.severity && (
                        <View
                          style={[
                            s.severityBadgeWrap,
                            tension.severity === "high"
                              ? s.severityHigh
                              : s.severityMedium,
                          ]}
                        >
                          <Text style={[s.severityBadgeText, { color: tension.severity === "high" ? colors.red600 : colors.amber600 }]}>
                            {tension.severity.toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={s.tensionWhyItMatters}>
                      {tension.whyItMatters}
                    </Text>
                    {tension.options.length > 0 && (
                      <View style={s.tensionOptions}>
                        {tension.options.map((opt, j) => (
                          <View key={j} style={s.tensionOption}>
                            <View style={{ marginRight: 5, marginTop: 1, flexShrink: 0 }}>
                              <CheckCircleIcon
                                size={10}
                                color={colors.gray400}
                              />
                            </View>
                            <Text style={s.tensionOptionText}>{opt}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
        <PageFooter documentType="Buyer Deep Dive" />
      </Page>

      {/* ---- Leverage + Preparation ---- */}
      <Page size="LETTER" style={shared.page} wrap>
        <View style={shared.contentWrap}>
          {/* Leverage Position */}
          {(data.leverage.have.length > 0 ||
            data.leverage.against.length > 0) && (
            <View style={{ marginBottom: 20 }}>
              <SectionHeader title="Your Leverage Position" />
              <View style={shared.twoColumn} wrap={false}>
                <View style={[shared.column, shared.columnGreen]}>
                  <View style={shared.columnHeader}>
                    <TrendingUpIcon size={12} color={colors.green600} />
                    <Text style={shared.columnTitle}>What You Have</Text>
                  </View>
                  {data.leverage.have.map((item, i) => (
                    <View key={i} style={shared.listItem}>
                      <View style={shared.listBulletIcon}>
                        <CheckCircleIcon size={10} color={colors.gray400} />
                      </View>
                      <Text style={shared.listText}>{item}</Text>
                    </View>
                  ))}
                </View>
                <View style={[shared.column, shared.columnAmber]}>
                  <View style={shared.columnHeader}>
                    <TrendingDownIcon size={12} color={colors.amber600} />
                    <Text style={shared.columnTitle}>Working Against You</Text>
                  </View>
                  {data.leverage.against.map((item, i) => (
                    <View key={i} style={shared.listItem}>
                      <View style={shared.listBulletIcon}>
                        <AlertCircleIcon size={10} color={colors.gray400} />
                      </View>
                      <Text style={shared.listText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* What You Can Build */}
              {data.leverage.canBuild.length > 0 && (
                <View style={{ marginTop: 10, overflow: "hidden" }} wrap={false}>
                  <View style={shared.subSectionHeader}>
                    <SparklesIcon size={14} color={colors.slate500} />
                    <Text style={shared.subSectionTitle}>
                      What You Can Build Before Going to Market
                    </Text>
                  </View>
                  {data.leverage.canBuild.map((item, i) => (
                    <View key={i} style={shared.listItem}>
                      <View style={shared.listBulletIcon}>
                        <TrendingUpIcon size={10} color={colors.gray400} />
                      </View>
                      <Text style={shared.listText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Preparation Roadmap */}
          <SectionHeader
            title="Preparation Roadmap"
            subtitle={`What to prepare before engaging ${data.categoryName}`}
          />

          {/* High Priority */}
          {highPrep.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <View style={shared.subSectionHeader}>
                <AlertTriangleIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>High Priority</Text>
              </View>
              {highPrep.map((item, i) => (
                <View
                  key={i}
                  style={[s.prepCard, s.prepCardHigh]}
                  wrap={false}
                >
                  <View style={s.prepHeader}>
                    <Text style={s.prepAction}>
                      {item.improve || item.action}
                    </Text>
                    <View style={s.prepMeta}>
                      {item.type && (
                        <View style={s.prepTypeBadgeWrap}>
                          <Text style={s.prepTypeBadgeText}>{item.type.toUpperCase()}</Text>
                        </View>
                      )}
                      <ClockIcon size={10} color={colors.slate500} />
                      <Text style={s.prepTimeline}>{item.timeline}</Text>
                    </View>
                  </View>
                  <Text style={shared.bodyTextSmall}>
                    {item.whyItMatters || item.rationale}
                  </Text>
                  {(item.targetGood || item.targetMinimumViable) && (
                    <View style={s.prepTargets}>
                      {item.targetGood && (
                        <View style={s.prepTargetRow}>
                          <Text style={s.prepTargetLabel}>Target (Good):</Text>
                          <Text style={s.prepTargetValue}>
                            {item.targetGood}
                          </Text>
                        </View>
                      )}
                      {item.targetMinimumViable && (
                        <View style={s.prepTargetRow}>
                          <Text style={s.prepTargetLabel}>
                            Minimum Viable:
                          </Text>
                          <Text style={s.prepTargetValue}>
                            {item.targetMinimumViable}
                          </Text>
                        </View>
                      )}
                      {item.currentState && (
                        <View style={s.prepTargetRow}>
                          <Text style={s.prepTargetLabel}>Current State:</Text>
                          <Text style={s.prepTargetValue}>
                            {item.currentState}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                  {item.whatToBuild && (
                    <View style={s.prepDetailRow}>
                      <View style={s.prepDetailIcon}>
                        <SparklesIcon size={9} color={colors.slate500} />
                      </View>
                      <Text style={s.prepDetailContent}>
                        <Text style={s.prepDetailLabel}>What to Build  </Text>
                        {item.whatToBuild}
                      </Text>
                    </View>
                  )}
                  {item.mentorTip && (
                    <View style={[s.prepDetailRow, s.prepDetailRowMentor]}>
                      <View style={s.prepDetailIcon}>
                        <SparklesIcon size={9} color={colors.slate500} />
                      </View>
                      <Text style={s.prepDetailContent}>
                        <Text style={s.prepDetailLabel}>Mentor Tip  </Text>
                        {item.mentorTip}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Additional Prep */}
          {otherPrep.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <View style={shared.subSectionHeader}>
                <ClockIcon size={14} color={colors.slate500} />
                <Text style={shared.subSectionTitle}>
                  Additional Preparation
                </Text>
              </View>
              {otherPrep.map((item, i) => (
                <View
                  key={i}
                  style={[s.prepCard, s.prepCardOther]}
                  wrap={false}
                >
                  <View style={s.prepHeader}>
                    <Text style={s.prepAction}>
                      {item.improve || item.action}
                    </Text>
                    <View style={s.prepMeta}>
                      {item.type && (
                        <View style={s.prepTypeBadgeWrap}>
                          <Text style={s.prepTypeBadgeText}>{item.type.toUpperCase()}</Text>
                        </View>
                      )}
                      <ClockIcon size={10} color={colors.slate500} />
                      <Text style={s.prepTimeline}>{item.timeline}</Text>
                    </View>
                  </View>
                  <Text style={shared.bodyTextSmall}>
                    {item.whyItMatters || item.rationale}
                  </Text>
                  {(item.targetGood || item.targetMinimumViable) && (
                    <View style={s.prepTargets}>
                      {item.targetGood && (
                        <View style={s.prepTargetRow}>
                          <Text style={s.prepTargetLabel}>Target (Good):</Text>
                          <Text style={s.prepTargetValue}>
                            {item.targetGood}
                          </Text>
                        </View>
                      )}
                      {item.targetMinimumViable && (
                        <View style={s.prepTargetRow}>
                          <Text style={s.prepTargetLabel}>
                            Minimum Viable:
                          </Text>
                          <Text style={s.prepTargetValue}>
                            {item.targetMinimumViable}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                  {item.whatToBuild && (
                    <View style={s.prepDetailRow}>
                      <View style={s.prepDetailIcon}>
                        <SparklesIcon size={9} color={colors.slate500} />
                      </View>
                      <Text style={s.prepDetailContent}>
                        <Text style={s.prepDetailLabel}>What to Build  </Text>
                        {item.whatToBuild}
                      </Text>
                    </View>
                  )}
                  {item.mentorTip && (
                    <View style={[s.prepDetailRow, s.prepDetailRowMentor]}>
                      <View style={s.prepDetailIcon}>
                        <SparklesIcon size={9} color={colors.slate500} />
                      </View>
                      <Text style={s.prepDetailContent}>
                        <Text style={s.prepDetailLabel}>Mentor Tip  </Text>
                        {item.mentorTip}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Mentor Advice */}
          {data.mentorAdvice && (
            <View style={s.mentorCallout} wrap={false}>
              <View style={{ marginRight: 10, marginTop: 1, flexShrink: 0 }}>
                <SparklesIcon size={15} color={colors.slate500} />
              </View>
              <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
                <Text style={s.mentorCalloutTitle}>Mentor Advice</Text>
                <Text style={s.mentorCalloutText}>{data.mentorAdvice}</Text>
              </View>
            </View>
          )}

          <CtaBlock />
        </View>
        <PageFooter documentType="Buyer Deep Dive" />
      </Page>
    </Document>
  );
}
