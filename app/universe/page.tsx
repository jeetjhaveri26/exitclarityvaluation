"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { useCompany } from "@/components/providers/company-provider";

interface BuyerCategory {
  id: string;
  name: string;
  description: string;
  fitScore: number;
  fitReasoning: string;
  strengths: string[];
  gaps: string[];
  hasDeepDive: boolean;
}

interface UniverseData {
  companyName: string;
  categories: BuyerCategory[];
}

function getScoreStyle(score: number): React.CSSProperties {
  const base: React.CSSProperties = {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: "1rem",
    fontWeight: 500,
    minWidth: 44,
    height: 44,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    flexShrink: 0,
  };
  if (score >= 75) {
    return { ...base, background: "rgba(77, 124, 91, 0.06)", color: "#4D7C5B" };
  }
  if (score >= 60) {
    return { ...base, background: "rgba(161, 131, 67, 0.06)", color: "#A18343" };
  }
  return { ...base, background: "#F4F4F3", color: "#A1A1AA" };
}

function getFitLabel(score: number): string {
  if (score >= 80) return "Strong Fit";
  if (score >= 60) return "Good Fit";
  return "Exploratory";
}

export default function UniversePage() {
  const router = useRouter();
  const { selectedCompany } = useCompany();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<UniverseData | null>(null);

  useEffect(() => {
    fetchUniverse();
  }, [selectedCompany?.id]);

  const fetchUniverse = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = selectedCompany ? `?companyId=${selectedCompany.id}` : "";
      const response = await fetch(`/api/universe${params}`);
      const result = await response.json();

      if (response.ok && result.data) {
        setData(result.data);
      } else if (response.status === 401) {
        router.push("/auth/signin");
      } else if (response.status === 404) {
        router.push("/intake");
      } else {
        setError(result.error || "Failed to load buyer universe");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{
            width: 32, height: 32, border: "3px solid var(--ec-border)",
            borderTopColor: "var(--text-primary)", borderRadius: "50%",
            margin: "0 auto 1rem", animation: "spin 1s linear infinite",
          }} />
          <p style={{ fontSize: "0.9375rem", color: "var(--text-muted)" }}>Analyzing your buyer universe...</p>
        </div>
      </div>
    );
  }

  const categories = data?.categories || [];

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      <AppHeader />

      <div className="ec-content">
        {/* Page header — title left, ghost buttons right */}
        <div style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          marginBottom: "2rem",
        }}>
          <div>
            <h2 style={{
              fontSize: "1.75rem",
              fontWeight: 700,
              color: "var(--text-primary)",
              letterSpacing: "-0.03em",
              lineHeight: 1.3,
            }}>
              Buyer Universe
            </h2>
            <p style={{
              fontSize: "0.9375rem",
              color: "var(--text-muted)",
              marginTop: "0.25rem",
            }}>
              {categories.length} buyer categor{categories.length === 1 ? "y" : "ies"} identified for {data?.companyName}
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0, marginTop: "0.25rem" }}>
            <button
              onClick={() => router.push("/prep")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                color: "var(--text-secondary)",
                padding: "0.5rem 0.875rem",
                border: "1px solid var(--ec-border)",
                borderRadius: "6px",
                background: "var(--surface)",
                cursor: "pointer",
                fontFamily: "'DM Sans', sans-serif",
                transition: "all 0.15s",
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <path d="m9 14 2 2 4-4" />
              </svg>
              Compare Prep
            </button>
            <button
              onClick={() => router.push("/deal-structure")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                color: "var(--text-secondary)",
                padding: "0.5rem 0.875rem",
                border: "1px solid var(--ec-border)",
                borderRadius: "6px",
                background: "var(--surface)",
                cursor: "pointer",
                fontFamily: "'DM Sans', sans-serif",
                transition: "all 0.15s",
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v18" />
                <path d="m8 8-4 4 4 4" />
                <path d="m16 8 4 4-4 4" />
              </svg>
              Compare Deals
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            padding: "0.875rem 1rem", borderRadius: "8px",
            border: "1px solid var(--ec-border)", background: "var(--surface)",
            fontSize: "1rem", color: "var(--text-secondary)", marginBottom: "2rem",
          }}>
            {error}
          </div>
        )}

        {/* Buyer Cards — no section header, just the list */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
          {categories.map((category, index) => (
            <div
              key={category.id}
              onClick={() => router.push(`/universe/${category.id}`)}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "1.125rem",
                padding: "1.125rem 1.25rem",
                background: "var(--surface)",
                border: "1px solid var(--ec-border)",
                borderRadius: 8,
                cursor: "pointer",
                transition: "all 0.2s",
                textDecoration: "none",
                color: "inherit",
                // Deep dive cards get 3px sage left border
                ...(category.hasDeepDive
                  ? { borderLeft: "3px solid #4D7C5B" }
                  : {}),
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#C8C8CC";
                e.currentTarget.style.boxShadow = "0 1px 4px rgba(0,0,0,0.03)";
                if (category.hasDeepDive) {
                  e.currentTarget.style.borderLeft = "3px solid #4D7C5B";
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "var(--ec-border)";
                e.currentTarget.style.boxShadow = "none";
                if (category.hasDeepDive) {
                  e.currentTarget.style.borderLeft = "3px solid #4D7C5B";
                }
              }}
            >
              {/* Rank circle */}
              <div style={{
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "#A1A1AA",
                width: 24,
                height: 24,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "#F4F4F3",
                borderRadius: "50%",
                flexShrink: 0,
                marginTop: "0.125rem",
              }}>
                {index + 1}
              </div>

              {/* Body: name, description, deep dive badge */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: "0.9375rem",
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  lineHeight: 1.4,
                  marginBottom: "0.375rem",
                }}>
                  {category.name}
                </div>
                <div style={{
                  fontSize: "0.875rem",
                  color: "var(--text-secondary)",
                  lineHeight: 1.55,
                }}>
                  {category.description}
                </div>
                {/* Deep dive badge — only shown on completed cards */}
                {category.hasDeepDive && (
                  <div style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.25rem",
                    fontSize: "0.8125rem",
                    fontWeight: 500,
                    color: "#4D7C5B",
                    marginTop: "0.5rem",
                  }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Deep dive generated
                  </div>
                )}
              </div>

              {/* Right column: color-coded score + fit label + arrow */}
              <div style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "0.375rem",
                flexShrink: 0,
                marginTop: "0.125rem",
              }}>
                {/* Color-coded score badge */}
                <div style={getScoreStyle(category.fitScore)}>
                  {category.fitScore}
                </div>
                {/* Fit label */}
                <div style={{
                  fontSize: "0.625rem",
                  fontWeight: 500,
                  color: "#A1A1AA",
                  letterSpacing: "0.02em",
                }}>
                  {getFitLabel(category.fitScore)}
                </div>
                {/* Click arrow */}
                <div style={{
                  color: "#A1A1AA",
                  fontSize: "1rem",
                  marginTop: "0.25rem",
                  transition: "color 0.15s",
                }}>
                  &#x203A;
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom signpost — single centered line, dot-separated links, NO arrows */}
        <div style={{
          marginTop: "2.5rem",
          textAlign: "center",
          fontSize: "0.875rem",
          color: "#A1A1AA",
          padding: "1.25rem 0",
          borderTop: "1px solid #F0F0F0",
        }}>
          Ready to plan or compare?
          <span style={{ color: "#E4E4E7", margin: "0 0.625rem" }}>&middot;</span>
          <button
            onClick={() => router.push("/prep")}
            style={{
              color: "#78716C",
              textDecoration: "none",
              fontWeight: 500,
              border: "none",
              background: "none",
              cursor: "pointer",
              borderBottom: "1px solid transparent",
              fontSize: "0.875rem",
              fontFamily: "'DM Sans', sans-serif",
              transition: "all 0.15s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderBottomColor = "#78716C"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderBottomColor = "transparent"; }}
          >
            Prep Roadmap
          </button>
          <span style={{ color: "#E4E4E7", margin: "0 0.625rem" }}>&middot;</span>
          <button
            onClick={() => router.push("/deal-structure")}
            style={{
              color: "#78716C",
              textDecoration: "none",
              fontWeight: 500,
              border: "none",
              background: "none",
              cursor: "pointer",
              borderBottom: "1px solid transparent",
              fontSize: "0.875rem",
              fontFamily: "'DM Sans', sans-serif",
              transition: "all 0.15s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderBottomColor = "#78716C"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderBottomColor = "transparent"; }}
          >
            Deal Structures
          </button>
          <span style={{ color: "#E4E4E7", margin: "0 0.625rem" }}>&middot;</span>
          <button
            onClick={() => router.push("/memo")}
            style={{
              color: "#78716C",
              textDecoration: "none",
              fontWeight: 500,
              border: "none",
              background: "none",
              cursor: "pointer",
              borderBottom: "1px solid transparent",
              fontSize: "0.875rem",
              fontFamily: "'DM Sans', sans-serif",
              transition: "all 0.15s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderBottomColor = "#78716C"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderBottomColor = "transparent"; }}
          >
            Decision Memo
          </button>
        </div>
      </div>
    </div>
  );
}
