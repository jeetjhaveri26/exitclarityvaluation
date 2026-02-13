/**
 * PrepRoadmapPdf — @react-pdf/renderer document for the Prep Roadmap.
 *
 * Design:
 * - Cover page (dark)
 * - Each priority group starts on its own page with a clear header
 * - Cards are sized to fit ~2 per page comfortably
 * - "What to Build" and "Mentor Tip" are condensed inline rows
 * - A single "Mentor Advice" summary callout at the end (not a list)
 * - CTA footer at the very end
 */
import {
  Document,
  Page,
  View,
  Text,
  Link,
  StyleSheet,
} from "@react-pdf/renderer";
import { colors, pagePadding, footerStyles } from "./styles";
import {
  AlertTriangleIcon,
  ClockIcon,
  LightbulbIcon,
  SparklesIcon,
  MailIcon,
} from "./icons";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface PrepPdfItem {
  buyerCategory: string;
  improve: string;
  action: string;
  whyItMatters: string;
  targetGood: string | null;
  targetMinimumViable: string | null;
  currentState: string | null;
  type: string;
  priority: string;
  timeline: string;
  whatToBuild: string | null;
  mentorTip: string | null;
}

export interface PrepPdfData {
  companyName: string;
  categoryCount: number;
  items: PrepPdfItem[];
  highCount: number;
  mediumCount: number;
  lowCount: number;
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const s = StyleSheet.create({
  /* ---- Page ---- */
  page: {
    paddingTop: pagePadding,
    paddingBottom: pagePadding + 6,
    paddingHorizontal: pagePadding,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: colors.slate800,
    backgroundColor: colors.white,
  },

  /* ---- Cover ---- */
  coverPage: {
    padding: pagePadding + 8,
    backgroundColor: colors.dark,
    color: colors.white,
    fontFamily: "Helvetica",
    display: "flex",
    flexDirection: "column",
  },
  coverBrand: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    letterSpacing: -0.5,
    paddingBottom: 30,
  },
  coverBrandLight: {
    fontFamily: "Helvetica",
    fontWeight: 400,
  },
  coverContent: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 30,
  },
  coverTitle: {
    fontSize: 42,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1.1,
    letterSpacing: -1.5,
    marginBottom: 20,
  },
  coverCompany: {
    fontSize: 24,
    fontFamily: "Helvetica-Bold",
    opacity: 0.9,
  },
  coverSummaryBox: {
    backgroundColor: "rgba(255,255,255,0.08)",
    padding: 20,
    borderRadius: 4,
    marginTop: "auto",
  },
  coverSummaryLabel: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1.5,
    opacity: 0.5,
    marginBottom: 10,
  },
  coverSummaryText: {
    fontSize: 12,
    lineHeight: 1.6,
    opacity: 0.9,
  },
  coverFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 14,
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
    fontSize: 9,
    color: "rgba(255,255,255,0.5)",
  },
  coverFooterBrand: {
    fontFamily: "Helvetica-Bold",
    color: "rgba(255,255,255,0.7)",
  },

  /* ---- Section header ---- */
  sectionHeader: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 3,
  },
  sectionSubtitle: {
    fontSize: 10,
    color: colors.slate400,
    marginBottom: 10,
  },
  sectionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.gray200,
  },

  /* ---- Content wrap ---- */
  contentWrap: {
    flex: 1,
  },

  /* ---- Card ---- */
  card: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    paddingLeft: 18,
    borderWidth: 1,
    borderColor: colors.gray200,
    borderLeftWidth: 3,
    borderRadius: 5,
    backgroundColor: "#fafafa",
    marginBottom: 14,
  },
  cardHighBorder: {
    borderLeftColor: colors.slate800,
  },
  cardOtherBorder: {
    borderLeftColor: colors.slate300,
  },
  cardTitle: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 5,
    lineHeight: 1.35,
  },
  cardMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginBottom: 7,
  },
  cardMetaGap: {
    width: 6,
  },

  /* ---- Badges ---- */
  badge: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 99,
    borderWidth: 1,
  },
  badgeHigh: {
    color: colors.red600,
    borderColor: colors.red300,
    backgroundColor: colors.red50,
  },
  badgeMedium: {
    color: colors.amber600,
    borderColor: colors.amber300,
    backgroundColor: colors.amber50,
  },
  badgeLow: {
    color: colors.green600,
    borderColor: colors.green300,
    backgroundColor: colors.green50,
  },
  badgeType: {
    color: colors.slate600,
    borderColor: colors.gray200,
    backgroundColor: colors.white,
  },
  timeline: {
    fontSize: 8.5,
    color: colors.slate500,
    marginLeft: 5,
  },
  category: {
    fontSize: 8.5,
    color: colors.slate400,
    marginLeft: "auto",
  },

  /* ---- Body text ---- */
  bodyText: {
    fontSize: 9.5,
    lineHeight: 1.6,
    color: colors.gray600,
    marginBottom: 7,
  },

  /* ---- Targets ---- */
  targetsRow: {
    flexDirection: "row",
    backgroundColor: colors.slate100,
    borderRadius: 4,
    padding: 10,
    marginBottom: 7,
  },
  targetCol: {
    flex: 1,
    paddingHorizontal: 4,
  },
  targetLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.4,
    color: colors.slate500,
    marginBottom: 3,
  },
  targetLabelGood: { color: colors.green600 },
  targetLabelMin: { color: colors.amber600 },
  targetValue: {
    fontSize: 8.5,
    color: colors.gray700,
    lineHeight: 1.45,
  },

  /* ---- Inline detail rows ---- */
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: 9,
    backgroundColor: colors.slate50,
    borderRadius: 3,
    marginBottom: 5,
  },
  detailRowMentor: {
    backgroundColor: colors.yellow50,
  },
  detailIcon: {
    marginRight: 6,
    marginTop: 1,
  },
  detailLabel: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
  },
  detailContent: {
    fontSize: 8.5,
    lineHeight: 1.5,
    color: colors.slate500,
    flex: 1,
  },

  /* ---- Mentor Advice callout ---- */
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

  /* ---- CTA ---- */
  cta: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.slate50,
    borderWidth: 2,
    borderColor: colors.slate200,
    borderRadius: 6,
    marginTop: 14,
  },
  ctaTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 3,
  },
  ctaText: {
    fontSize: 9.5,
    color: colors.slate500,
    lineHeight: 1.6,
  },
  ctaLink: {
    color: colors.blue600,
    textDecoration: "underline",
  },
});

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function PriorityBadge({ priority }: { priority: string }) {
  const key = priority.toLowerCase();
  const badgeStyle =
    key === "high" ? s.badgeHigh : key === "medium" ? s.badgeMedium : s.badgeLow;
  return <Text style={[s.badge, badgeStyle]}>{priority.toUpperCase()}</Text>;
}

function PageFooter() {
  return (
    <View style={footerStyles.footer} fixed>
      <Text style={footerStyles.brandSmall}>
        Exit<Text style={{ fontWeight: 400 }}>Clarity</Text>
      </Text>
      <Text>Prep Roadmap</Text>
      <Text render={({ pageNumber }) => `Page ${pageNumber}`} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Card                                                               */
/* ------------------------------------------------------------------ */

function PrepCard({ item }: { item: PrepPdfItem }) {
  const key = item.priority.toLowerCase();
  const isHigh = key === "high";
  const hasTargets = item.targetGood || item.targetMinimumViable || item.currentState;

  return (
    <View
      style={[s.card, isHigh ? s.cardHighBorder : s.cardOtherBorder]}
      wrap={false}
      minPresenceAhead={30}
    >
      <Text style={s.cardTitle}>{item.improve || item.action}</Text>

      <View style={s.cardMeta}>
        <PriorityBadge priority={item.priority} />
        <View style={s.cardMetaGap} />
        <Text style={[s.badge, s.badgeType]}>{item.type.toUpperCase()}</Text>
        {item.timeline ? <Text style={s.timeline}>{item.timeline}</Text> : null}
        <Text style={s.category}>{item.buyerCategory}</Text>
      </View>

      {item.whyItMatters ? (
        <Text style={s.bodyText}>{item.whyItMatters}</Text>
      ) : null}

      {hasTargets ? (
        <View style={s.targetsRow}>
          {item.targetGood ? (
            <View style={s.targetCol}>
              <Text style={[s.targetLabel, s.targetLabelGood]}>TARGET (GOOD)</Text>
              <Text style={s.targetValue}>{item.targetGood}</Text>
            </View>
          ) : null}
          {item.targetMinimumViable ? (
            <View style={s.targetCol}>
              <Text style={[s.targetLabel, s.targetLabelMin]}>MINIMUM VIABLE</Text>
              <Text style={s.targetValue}>{item.targetMinimumViable}</Text>
            </View>
          ) : null}
          {item.currentState ? (
            <View style={s.targetCol}>
              <Text style={s.targetLabel}>CURRENT STATE</Text>
              <Text style={s.targetValue}>{item.currentState}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {item.whatToBuild ? (
        <View style={s.detailRow}>
          <View style={s.detailIcon}>
            <LightbulbIcon size={11} color={colors.slate500} />
          </View>
          <Text style={s.detailContent}>
            <Text style={s.detailLabel}>What to Build  </Text>
            {item.whatToBuild}
          </Text>
        </View>
      ) : null}

      {item.mentorTip ? (
        <View style={[s.detailRow, s.detailRowMentor]}>
          <View style={s.detailIcon}>
            <SparklesIcon size={11} color={colors.slate500} />
          </View>
          <Text style={s.detailContent}>
            <Text style={s.detailLabel}>Mentor Tip  </Text>
            {item.mentorTip}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Section header                                                     */
/* ------------------------------------------------------------------ */

function SectionHeader({
  label,
  count,
  subtitle,
  isHigh,
}: {
  label: string;
  count: number;
  subtitle: string;
  isHigh: boolean;
}) {
  return (
    <View style={s.sectionHeader}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 3 }}>
        {isHigh ? (
          <AlertTriangleIcon size={16} color={colors.slate500} />
        ) : (
          <ClockIcon size={16} color={colors.slate500} />
        )}
        <Text style={[s.sectionTitle, { marginLeft: 7 }]}>{label}</Text>
      </View>
      <Text style={s.sectionSubtitle}>
        {count} {count === 1 ? "preparation action" : "preparation actions"} — {subtitle}
      </Text>
      <View style={s.sectionDivider} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Build mentor advice summary text                                   */
/* ------------------------------------------------------------------ */

function buildMentorSummary(items: PrepPdfItem[]): string {
  const highItems = items.filter(
    (i) => i.priority.toLowerCase() === "high" && i.mentorTip
  );
  const otherItems = items.filter(
    (i) => i.priority.toLowerCase() !== "high" && i.mentorTip
  );

  const parts: string[] = [];

  if (highItems.length > 0) {
    const topTips = highItems.slice(0, 3).map((i) => {
      // Extract first sentence of mentor tip
      const firstSentence = i.mentorTip!.split(/\.\s/)[0];
      return firstSentence.endsWith(".") ? firstSentence : firstSentence + ".";
    });
    parts.push(topTips.join(" "));
  }

  if (otherItems.length > 0) {
    parts.push(
      `Additionally, ${otherItems.length} medium/low priority ${
        otherItems.length === 1 ? "item has" : "items have"
      } supporting guidance — address these as bandwidth allows.`
    );
  }

  parts.push(
    "This memo should inform — not replace — conversations with advisors who know your specific situation."
  );

  return parts.join(" ");
}

/* ------------------------------------------------------------------ */
/*  Main document                                                      */
/* ------------------------------------------------------------------ */

export function PrepRoadmapPdf({ data }: { data: PrepPdfData }) {
  const groups = [
    {
      label: "High Priority",
      key: "high",
      subtitle: "address before outreach",
      items: data.items.filter((i) => i.priority.toLowerCase() === "high"),
    },
    {
      label: "Medium Priority",
      key: "medium",
      subtitle: "strengthen during preparation",
      items: data.items.filter((i) => i.priority.toLowerCase() === "medium"),
    },
    {
      label: "Low Priority",
      key: "low",
      subtitle: "nice to have improvements",
      items: data.items.filter((i) => i.priority.toLowerCase() === "low"),
    },
  ].filter((g) => g.items.length > 0);

  const mentorSummary = buildMentorSummary(data.items);
  const hasMentorTips = data.items.some((i) => i.mentorTip);

  return (
    <Document title={`${data.companyName} - Preparation Roadmap`} author="ExitClarity">
      {/* ---- Cover Page ---- */}
      <Page size="LETTER" style={s.coverPage}>
        <Text style={s.coverBrand}>
          Exit<Text style={s.coverBrandLight}>Clarity</Text>
        </Text>
        <View style={s.coverContent}>
          <Text style={s.coverTitle}>
            Preparation{"\n"}Roadmap
          </Text>
          <Text style={s.coverCompany}>{data.companyName}</Text>
        </View>
        <View style={s.coverSummaryBox}>
          <Text style={s.coverSummaryLabel}>
            CONSOLIDATED ACROSS ALL BUYER CATEGORIES
          </Text>
          <Text style={s.coverSummaryText}>
            {data.items.length} preparation actions across {data.categoryCount} buyer{" "}
            {data.categoryCount === 1 ? "category" : "categories"} — {data.highCount} high
            priority, {data.mediumCount} medium priority
            {data.lowCount > 0 ? `, ${data.lowCount} low priority` : ""}.
          </Text>
        </View>
        <View style={s.coverFooter}>
          <Text style={s.coverFooterBrand}>
            Exit<Text style={{ fontWeight: 400 }}>Clarity</Text>
          </Text>
          <Text>Prep Roadmap</Text>
          <Text>Page 1</Text>
        </View>
      </Page>

      {/* ---- Priority group pages ---- */}
      {groups.map((group, groupIdx) => {
        const isHigh = group.key === "high";
        const isLastGroup = groupIdx === groups.length - 1;

        return (
          <Page key={group.key} size="LETTER" style={s.page} wrap>
            <View style={s.contentWrap}>
              <SectionHeader
                label={group.label}
                count={group.items.length}
                subtitle={group.subtitle}
                isHigh={isHigh}
              />
              {group.items.map((item, i) => (
                <PrepCard key={`${group.key}-${i}`} item={item} />
              ))}

              {/* Mentor Advice + CTA only after the last group */}
              {isLastGroup && hasMentorTips && (
                <View style={s.mentorCallout} wrap={false}>
                  <View style={{ marginRight: 10, marginTop: 1 }}>
                    <SparklesIcon size={15} color={colors.slate500} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.mentorCalloutTitle}>Mentor Advice</Text>
                    <Text style={s.mentorCalloutText}>{mentorSummary}</Text>
                  </View>
                </View>
              )}

              {isLastGroup && (
                <View style={s.cta} wrap={false}>
                  <View style={{ marginRight: 10, marginTop: 1 }}>
                    <MailIcon size={15} color={colors.slate500} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.ctaTitle}>Need Help With Next Steps?</Text>
                    <Text style={s.ctaText}>
                      For assistance with outreach strategy and transaction support, contact{" "}
                      <Link src="mailto:help@exitvelocity.me" style={s.ctaLink}>
                        help@exitvelocity.me
                      </Link>
                    </Text>
                  </View>
                </View>
              )}
            </View>
            <PageFooter />
          </Page>
        );
      })}
    </Document>
  );
}
