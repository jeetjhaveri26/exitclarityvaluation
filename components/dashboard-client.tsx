"use client";

import { useRouter } from "next/navigation";

interface DashboardCategory {
  id: string;
  name: string;
  fitScore: number;
  hasDeepDive: boolean;
}

interface DashboardData {
  companyName: string;
  sector: string | null;
  stage: string | null;
  categories: DashboardCategory[];
  hasMemo: boolean;
  hasPrep: boolean;
  hasDealStructure: boolean;
}

function getScoreClass(score: number): string {
  if (score >= 75) return "ec-score ec-score-high";
  if (score >= 60) return "ec-score ec-score-mid";
  return "ec-score ec-score-low";
}

export function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter();

  const hasCategories = data.categories.length > 0;
  const deepDiveCount = data.categories.filter((c) => c.hasDeepDive).length;
  const unexploredCount = data.categories.length - deepDiveCount;

  // Collect outputs for the grid
  const outputs: Array<{
    label: string;
    meta: string;
    emoji: string;
    href: string;
  }> = [];

  // Deep dive outputs
  data.categories
    .filter((c) => c.hasDeepDive)
    .forEach((cat) => {
      outputs.push({
        label: cat.name.length > 24 ? cat.name.slice(0, 22) + "..." : cat.name,
        meta: "Deep Dive",
        emoji: "\uD83D\uDCC4",
        href: `/universe/${cat.id}`,
      });
    });

  if (data.hasPrep) {
    outputs.push({ label: "Prep Roadmap", meta: "All categories", emoji: "\uD83D\uDCCB", href: "/prep" });
  }
  if (data.hasDealStructure) {
    outputs.push({ label: "Deal Structures", meta: "All categories", emoji: "\u2696\uFE0F", href: "/deal-structure" });
  }
  if (data.hasMemo) {
    outputs.push({ label: "Decision Memo", meta: "Board-ready", emoji: "\uD83D\uDCCA", href: "/memo" });
  }

  return (
    <div className="ec-content">
      {/* Company header */}
      <div className="ec-company-header">
        <div className="ec-company-left">
          <span className="ec-company-name">{data.companyName}</span>
          <div className="ec-company-tags">
            {data.sector && <span className="ec-tag">{data.sector}</span>}
            {data.stage && <span className="ec-tag">{data.stage}</span>}
          </div>
        </div>
        <a href="/intake" className="ec-edit-link">Edit Intake</a>
      </div>

      {/* Buyer Categories */}
      {!hasCategories ? (
        <div className="ec-section">
          <div
            style={{
              border: "2px dashed var(--ec-border)",
              borderRadius: "8px",
              padding: "2.5rem",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "1.125rem", fontWeight: 600, color: "var(--text-primary)", marginBottom: "0.5rem" }}>
              Start your M&amp;A analysis
            </div>
            <div style={{ fontSize: "0.9375rem", color: "var(--text-muted)", marginBottom: "1.25rem" }}>
              Tell us about your company to generate buyer categories and fit analysis.
            </div>
            <button className="ec-btn-primary" onClick={() => router.push("/intake")}>
              Begin Intake
            </button>
          </div>
        </div>
      ) : (
        <div className="ec-section">
          <div className="ec-section-header">
            <div>
              <span className="ec-section-title">Buyer Categories</span>
              <span className="ec-section-count">{data.categories.length} identified</span>
            </div>
            <a href="/universe" className="ec-section-link">View All &rarr;</a>
          </div>
          <div className="ec-buyer-list">
            {data.categories.map((cat) => (
              <div
                key={cat.id}
                className={`ec-buyer-card ${cat.hasDeepDive ? "has-dive" : ""}`}
                onClick={() => router.push(`/universe/${cat.id}`)}
              >
                <div className={getScoreClass(cat.fitScore)}>{cat.fitScore}</div>
                <div className="ec-buyer-name">{cat.name}</div>
                <div className="ec-buyer-action">
                  {cat.hasDeepDive ? "Deep Dive \u2713" : "Explore \u2192"}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Divider */}
      {outputs.length > 0 && <div className="ec-divider" />}

      {/* Your Outputs */}
      {outputs.length > 0 && (
        <div className="ec-section">
          <div className="ec-section-header">
            <span className="ec-section-title">Your Outputs</span>
          </div>
          <div className="ec-output-grid">
            {outputs.map((output) => (
              <div
                key={output.href}
                className="ec-output-card"
                onClick={() => router.push(output.href)}
              >
                <div className="ec-output-icon-box">{output.emoji}</div>
                <div className="ec-output-info">
                  <div className="ec-output-name">{output.label}</div>
                  <div className="ec-output-meta">{output.meta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Contextual CTA */}
      {hasCategories && unexploredCount > 0 && (
        <div className="ec-bottom-cta">
          {unexploredCount} buyer {unexploredCount === 1 ? "category" : "categories"} unexplored.
          <button onClick={() => router.push("/universe")}>Continue exploring &rarr;</button>
        </div>
      )}
      {hasCategories && unexploredCount === 0 && deepDiveCount > 0 && !data.hasMemo && (
        <div className="ec-bottom-cta">
          All categories explored.
          <button onClick={() => router.push("/memo")}>Generate Decision Memo &rarr;</button>
        </div>
      )}
    </div>
  );
}
