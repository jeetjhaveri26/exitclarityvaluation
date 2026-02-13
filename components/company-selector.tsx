"use client";

import { useRouter } from "next/navigation";
import { useCompany, type CompanySummary } from "@/components/providers/company-provider";
import { useState, useRef, useEffect } from "react";
import { Building2, ChevronDown, Plus, Loader2 } from "lucide-react";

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
        await refreshCompanies();
        setSelectedCompany(data.company);
        setOpen(false);
        router.push("/intake");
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
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm border rounded-md hover:bg-muted transition-colors max-w-[180px]"
      >
        <Building2 className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">
          {selectedCompany?.name || "Select Company"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 flex-shrink-0 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-1 w-56 bg-background border rounded-md shadow-lg z-50">
          <div className="py-1">
            {companies.map((company) => (
              <button
                key={company.id}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 ${
                  selectedCompany?.id === company.id
                    ? "bg-muted/50 font-medium"
                    : ""
                }`}
                onClick={() => handleSelect(company)}
              >
                <Building2 className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                <div className="flex-1 min-w-0">
                  <div className="truncate">{company.name}</div>
                </div>
                {selectedCompany?.id === company.id && (
                  <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                )}
              </button>
            ))}
            <div className="border-t my-1" />
            <button
              className="w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 text-muted-foreground"
              onClick={handleAddCompany}
              disabled={creating}
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              {creating ? "Creating..." : "Add Company"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
