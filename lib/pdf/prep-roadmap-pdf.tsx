/**
 * PrepRoadmapPdf — @react-pdf/renderer document for the Prep Roadmap.
 *
 * Design:
 * - Cover page (dark)
 * - Each priority group starts on its own page with a clear header
 * - Cards visually match the web UI (same hierarchy, weights, spacing)
 * - "What to Build" and "Mentor Tip" are condensed inline rows per item
 * - CTA footer at the very end
 */
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
} from "@react-pdf/renderer";
import { colors } from "./styles";
import {
  LightbulbIcon,
  SparklesIcon,
} from "./icons";
import {
  CoverPage,
  PageFooter,
  CtaBlock,
  shared,
} from "./shared-pdf-components";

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
  /* ---- Section header (Prep-specific with priority coloring) ---- */
  sectionHeader: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    letterSpacing: -0.3,
    marginBottom: 3,
  },
  sectionCount: {
    fontSize: 10,
    color: colors.slate400,
  },
  sectionDivider: {
    borderBottomWidth: 2,
    borderBottomColor: colors.gray200,
  },

  /* ---- Card ---- */
  card: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    paddingLeft: 20,
    borderWidth: 1,
    borderColor: colors.gray200,
    borderLeftWidth: 3,
    borderRadius: 6,
    backgroundColor: "#fafafa",
    marginBottom: 12,
    overflow: "hidden",
  },
  cardHighBorder: {
    borderLeftColor: colors.slate800,
  },
  cardOtherBorder: {
    borderLeftColor: colors.slate300,
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 6,
    lineHeight: 1.3,
  },
  cardMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginBottom: 8,
  },
  cardMetaGap: {
    width: 6,
  },

  /* ---- Badges ---- */
  badgeWrap: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    lineHeight: 1,
  },
  badgeHigh: {
    borderColor: colors.red300,
    backgroundColor: colors.red50,
  },
  badgeHighText: {
    color: colors.red600,
  },
  badgeMedium: {
    borderColor: colors.amber300,
    backgroundColor: colors.amber50,
  },
  badgeMediumText: {
    color: colors.amber600,
  },
  badgeLow: {
    borderColor: colors.green300,
    backgroundColor: colors.green50,
  },
  badgeLowText: {
    color: colors.green600,
  },
  badgeType: {
    borderColor: colors.gray200,
    backgroundColor: colors.white,
  },
  badgeTypeText: {
    color: colors.slate600,
  },
  timeline: {
    fontSize: 9,
    color: colors.slate500,
    marginLeft: 6,
  },
  category: {
    fontSize: 9,
    color: colors.slate400,
    marginLeft: "auto",
  },

  /* ---- Targets ---- */
  targetsRow: {
    flexDirection: "row",
    backgroundColor: colors.slate100,
    borderRadius: 5,
    padding: 12,
    marginBottom: 8,
    overflow: "hidden",
  },
  targetCol: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    paddingHorizontal: 5,
  },
  targetLabel: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.5,
    color: colors.slate500,
    marginBottom: 3,
  },
  targetLabelGood: { color: colors.green600 },
  targetLabelMin: { color: colors.amber600 },
  targetValue: {
    fontSize: 9,
    color: colors.gray700,
    lineHeight: 1.5,
  },

  /* ---- Inline detail rows ---- */
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: colors.slate50,
    borderRadius: 4,
    marginBottom: 6,
    overflow: "hidden",
  },
  detailRowMentor: {
    backgroundColor: colors.yellow50,
  },
  detailIcon: {
    marginRight: 7,
    marginTop: 1,
    flexShrink: 0,
  },
  detailLabel: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: colors.slate600,
  },
  detailContent: {
    fontSize: 9,
    lineHeight: 1.55,
    color: colors.slate500,
    flex: 1,
  },

});

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function PriorityBadge({ priority }: { priority: string }) {
  const key = priority.toLowerCase();
  const wrapStyle =
    key === "high" ? s.badgeHigh : key === "medium" ? s.badgeMedium : s.badgeLow;
  const textStyle =
    key === "high" ? s.badgeHighText : key === "medium" ? s.badgeMediumText : s.badgeLowText;
  return (
    <View style={[s.badgeWrap, wrapStyle]}>
      <Text style={[s.badgeText, textStyle]}>{priority.toUpperCase()}</Text>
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
        <View style={[s.badgeWrap, s.badgeType]}>
          <Text style={[s.badgeText, s.badgeTypeText]}>{item.type.toUpperCase()}</Text>
        </View>
        {item.timeline ? <Text style={s.timeline}>{item.timeline}</Text> : null}
        <Text style={s.category}>{item.buyerCategory}</Text>
      </View>

      {item.whyItMatters ? (
        <Text style={shared.bodyText}>{item.whyItMatters}</Text>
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
            <LightbulbIcon size={12} color={colors.slate500} />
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
            <SparklesIcon size={12} color={colors.slate500} />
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

function PrepSectionHeader({
  label,
  count,
  isHigh,
}: {
  label: string;
  count: number;
  isHigh: boolean;
}) {
  return (
    <View style={s.sectionHeader}>
      <View style={{ flexDirection: "row", alignItems: "baseline", marginBottom: 4 }}>
        <Text
          style={[
            s.sectionTitle,
            isHigh ? { color: colors.red700 } : {},
          ]}
        >
          {label.toUpperCase()}
        </Text>
        <Text style={[s.sectionCount, { marginLeft: 10 }]}>
          {count} {count === 1 ? "item" : "items"}
        </Text>
      </View>
      <View
        style={[
          s.sectionDivider,
          isHigh
            ? { borderBottomColor: colors.red200 }
            : {},
        ]}
      />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Main document                                                      */
/* ------------------------------------------------------------------ */

export function PrepRoadmapPdf({ data }: { data: PrepPdfData }) {
  const groups = [
    {
      label: "High Priority",
      key: "high",
      items: data.items.filter((i) => i.priority.toLowerCase() === "high"),
    },
    {
      label: "Medium Priority",
      key: "medium",
      items: data.items.filter((i) => i.priority.toLowerCase() === "medium"),
    },
    {
      label: "Low Priority",
      key: "low",
      items: data.items.filter((i) => i.priority.toLowerCase() === "low"),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <Document title={`${data.companyName} - Preparation Roadmap`} author="ExitClarity">
      {/* ---- Cover Page ---- */}
      <CoverPage
        title={`Preparation\nRoadmap`}
        companyName={data.companyName}
        summaryLabel="CONSOLIDATED ACROSS ALL BUYER CATEGORIES"
        summaryText={`${data.items.length} preparation actions across ${data.categoryCount} buyer ${data.categoryCount === 1 ? "category" : "categories"} — ${data.highCount} high priority, ${data.mediumCount} medium priority${data.lowCount > 0 ? `, ${data.lowCount} low priority` : ""}.`}
        documentType="Prep Roadmap"
      />

      {/* ---- Priority group pages ---- */}
      {groups.map((group, groupIdx) => {
        const isHigh = group.key === "high";
        const isLastGroup = groupIdx === groups.length - 1;

        return (
          <Page key={group.key} size="LETTER" style={shared.page} wrap>
            <View style={shared.contentWrap}>
              <PrepSectionHeader
                label={group.label}
                count={group.items.length}
                isHigh={isHigh}
              />
              {group.items.map((item, i) => (
                <PrepCard key={`${group.key}-${i}`} item={item} />
              ))}

              {/* CTA only after the last group */}
              {isLastGroup && <CtaBlock />}
            </View>
            <PageFooter documentType="Prep Roadmap" />
          </Page>
        );
      })}
    </Document>
  );
}
