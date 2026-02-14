/**
 * Shared @react-pdf/renderer components used across all PDF documents.
 * Provides consistent cover pages, footers, section headers, CTA blocks,
 * and two-column layouts.
 */
import {
  Page,
  View,
  Text,
  Link,
  StyleSheet,
} from "@react-pdf/renderer";
import { colors, pagePadding, footerStyles } from "./styles";
import { MailIcon } from "./icons";

/* ------------------------------------------------------------------ */
/*  Shared styles                                                      */
/* ------------------------------------------------------------------ */

export const shared = StyleSheet.create({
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
  contentWrap: {
    flex: 1,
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
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 10,
    color: colors.slate400,
    marginBottom: 10,
  },
  sectionDivider: {
    borderBottomWidth: 2,
    borderBottomColor: colors.gray200,
  },

  /* ---- Sub-section header ---- */
  subSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  subSectionTitle: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginLeft: 6,
  },

  /* ---- Body text ---- */
  bodyText: {
    fontSize: 10,
    lineHeight: 1.55,
    color: colors.gray600,
    marginBottom: 8,
  },
  bodyTextSmall: {
    fontSize: 9,
    lineHeight: 1.55,
    color: colors.gray600,
  },

  /* ---- CTA ---- */
  cta: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 16,
    paddingHorizontal: 18,
    backgroundColor: colors.slate50,
    borderWidth: 2,
    borderColor: colors.slate200,
    borderRadius: 6,
    marginTop: 18,
    overflow: "hidden",
  },
  ctaTitle: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginBottom: 4,
  },
  ctaText: {
    fontSize: 10,
    color: colors.slate500,
    lineHeight: 1.6,
  },
  ctaLink: {
    color: colors.blue600,
    textDecoration: "underline",
  },

  /* ---- Two-column layout ---- */
  twoColumn: {
    flexDirection: "row",
    marginTop: 10,
    marginBottom: 10,
  },
  column: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    overflow: "hidden",
  },
  columnGreen: {
    backgroundColor: colors.green50,
    borderColor: colors.green300,
    marginRight: 8,
  },
  columnAmber: {
    backgroundColor: colors.amber50,
    borderColor: colors.amber300,
    marginLeft: 8,
  },
  columnHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  columnTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: colors.slate800,
    marginLeft: 5,
  },

  /* ---- List items ---- */
  listItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  listBulletIcon: {
    marginRight: 6,
    marginTop: 1,
    flexShrink: 0,
  },
  listText: {
    fontSize: 9.5,
    lineHeight: 1.5,
    color: colors.gray700,
    flex: 1,
    flexShrink: 1,
  },
});

/* ------------------------------------------------------------------ */
/*  Cover Page                                                         */
/* ------------------------------------------------------------------ */

export function CoverPage({
  title,
  companyName,
  summaryLabel,
  summaryText,
  documentType,
  children,
}: {
  title: string;
  companyName: string;
  summaryLabel: string;
  summaryText: string;
  documentType: string;
  children?: React.ReactNode;
}) {
  return (
    <Page size="LETTER" style={shared.coverPage}>
      <Text style={shared.coverBrand}>
        Exit<Text style={shared.coverBrandLight}>Clarity</Text>
      </Text>
      <View style={shared.coverContent}>
        <Text style={shared.coverTitle}>{title}</Text>
        <Text style={shared.coverCompany}>{companyName}</Text>
        {children}
      </View>
      <View style={shared.coverSummaryBox}>
        <Text style={shared.coverSummaryLabel}>{summaryLabel}</Text>
        <Text style={shared.coverSummaryText}>{summaryText}</Text>
      </View>
      <View style={shared.coverFooter}>
        <Text style={shared.coverFooterBrand}>
          Exit<Text style={{ fontWeight: 400 }}>Clarity</Text>
        </Text>
        <Text>{documentType}</Text>
        <Text>Page 1</Text>
      </View>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/*  Page Footer                                                        */
/* ------------------------------------------------------------------ */

export function PageFooter({ documentType }: { documentType: string }) {
  return (
    <View style={footerStyles.footer} fixed>
      <Text style={footerStyles.brandSmall}>
        Exit<Text style={{ fontWeight: 400 }}>Clarity</Text>
      </Text>
      <Text>{documentType}</Text>
      <Text render={({ pageNumber }) => `Page ${pageNumber}`} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Section Header                                                     */
/* ------------------------------------------------------------------ */

export function SectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={shared.sectionHeader}>
      <Text style={shared.sectionTitle}>{title}</Text>
      {subtitle && <Text style={shared.sectionSubtitle}>{subtitle}</Text>}
      <View style={shared.sectionDivider} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  CTA Block                                                          */
/* ------------------------------------------------------------------ */

export function CtaBlock() {
  return (
    <View style={shared.cta} wrap={false}>
      <View style={{ marginRight: 10, marginTop: 1, flexShrink: 0 }}>
        <MailIcon size={15} color={colors.slate500} />
      </View>
      <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
        <Text style={shared.ctaTitle}>Need Help With Next Steps?</Text>
        <Text style={shared.ctaText}>
          For assistance with outreach strategy and transaction support, contact{" "}
          <Link src="mailto:help@exitvelocity.me" style={shared.ctaLink}>
            help@exitvelocity.me
          </Link>
        </Text>
      </View>
    </View>
  );
}
