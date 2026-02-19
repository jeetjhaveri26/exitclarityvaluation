"use client";

import { useRouter } from "next/navigation";
import { useCompany, type CompanySummary } from "@/components/providers/company-provider";
import { useState, useRef, useEffect } from "react";

export function CompanySelector() {
  const { companies, selectedCompany, setSelectedCompany, refreshCompanies, loading } =
    useCompany();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (loading || companies.length === 0) return null;

  const handleSelect = (company: CompanySummary) => {
    setSelectedCompany(company);
    setOpen(false);
    router.refresh();
  };

  const handleAddCompany = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "New Company" }),
      });
      if (res.ok) {
        const data = await res.json();
        // Set selected company FIRST (saves to localStorage) so that
        // refreshCompanies() picks it up and guards don't see null
        setSelectedCompany(data.company);
        setOpen(false);
        router.push("/intake");
        // Refresh list in the background — won't overwrite selection
        // because localStorage now has the new company ID
        refreshCompanies();
      }
    } catch {
      // Silent fail
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="ec-company-badge"
      >
        <span style={{ maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {selectedCompany?.name || "Select Company"}
        </span>
        <svg
          className={`transition-transform ${open ? "rotate-180" : ""}`}
          style={{ width: "12px", height: "12px", flexShrink: 0 }}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute left-0 mt-1 w-56 z-50"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--ec-border)",
            borderRadius: "8px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
          }}
        >
          <div style={{ padding: "0.25rem 0" }}>
            {companies.map((company) => (
              <button
                key={company.id}
                onClick={() => handleSelect(company)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  width: "100%",
                  padding: "0.5rem 0.75rem",
                  border: "none",
                  background: selectedCompany?.id === company.id ? "var(--ec-muted)" : "none",
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: "0.8125rem",
                  fontWeight: selectedCompany?.id === company.id ? 600 : 500,
                  color: "var(--text-secondary)",
                }}
              >
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {company.name}
                </span>
                {selectedCompany?.id === company.id && (
                  <span style={{
                    width: "6px", height: "6px", borderRadius: "50%",
                    background: "var(--text-primary)", flexShrink: 0,
                  }} />
                )}
              </button>
            ))}
            <div style={{ height: "1px", background: "var(--border-subtle)", margin: "0.25rem 0" }} />
            <button
              onClick={handleAddCompany}
              disabled={creating}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                width: "100%",
                padding: "0.5rem 0.75rem",
                border: "none",
                background: "none",
                cursor: creating ? "wait" : "pointer",
                textAlign: "left",
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "var(--text-muted)",
              }}
            >
              {creating ? "Creating..." : "+ Add Company"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
