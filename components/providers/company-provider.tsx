"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";

export interface CompanySummary {
  id: string;
  name: string;
  sector: string | null;
  stage: string | null;
  currentStep: string;
  createdAt: string;
  _count: { buyerCategories: number };
}

interface CompanyContextValue {
  companies: CompanySummary[];
  selectedCompany: CompanySummary | null;
  setSelectedCompany: (company: CompanySummary) => void;
  loading: boolean;
  refreshCompanies: () => Promise<void>;
}

const CompanyContext = createContext<CompanyContextValue>({
  companies: [],
  selectedCompany: null,
  setSelectedCompany: () => {},
  loading: true,
  refreshCompanies: async () => {},
});

const STORAGE_KEY = "exitclarity-selected-company-id";

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [selectedCompany, setSelectedCompanyState] =
    useState<CompanySummary | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchCompanies = useCallback(async () => {
    if (!session?.user) {
      setCompanies([]);
      setSelectedCompanyState(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/companies");
      if (!response.ok) {
        setLoading(false);
        return;
      }
      const data = await response.json();
      const fetched: CompanySummary[] = data.companies || [];
      setCompanies(fetched);

      if (fetched.length > 0) {
        // Try to restore selection from localStorage
        const savedId =
          typeof window !== "undefined"
            ? localStorage.getItem(STORAGE_KEY)
            : null;
        const saved = savedId
          ? fetched.find((c) => c.id === savedId)
          : undefined;
        setSelectedCompanyState(saved || fetched[0]);
      } else {
        setSelectedCompanyState(null);
      }
    } catch {
      // Network error - leave empty
    } finally {
      setLoading(false);
    }
  }, [session?.user]);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      setLoading(false);
      return;
    }
    fetchCompanies();
  }, [status, fetchCompanies]);

  const setSelectedCompany = useCallback((company: CompanySummary) => {
    setSelectedCompanyState(company);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, company.id);
    }
  }, []);

  return (
    <CompanyContext.Provider
      value={{
        companies,
        selectedCompany,
        setSelectedCompany,
        loading,
        refreshCompanies: fetchCompanies,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  return useContext(CompanyContext);
}
