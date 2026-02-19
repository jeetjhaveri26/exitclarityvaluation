"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { CompanySelector } from "@/components/company-selector";
import { useCompany } from "@/components/providers/company-provider";

const PLANNING_ITEMS = [
  { label: "Prep Roadmap", href: "/prep" },
  { label: "Deal Structures", href: "/deal-structure" },
  { label: "Decision Memo", href: "/memo" },
];

export function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const { selectedCompany } = useCompany();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [planDropdownOpen, setPlanDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const planDropdownRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const hasBuyerCategories =
    selectedCompany && selectedCompany._count.buyerCategories > 0;
  const planningDisabled = !hasBuyerCategories;

  const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Safe default: if no allowlist is configured, hide admin for everyone.
  // Only show admin link if the user's email is explicitly in the allowlist.
  const isAdmin =
    adminEmails.length > 0 &&
    !!session?.user?.email &&
    adminEmails.includes(session.user.email.toLowerCase());

  const isPlanningActive = ["/prep", "/deal-structure", "/memo"].some((p) =>
    pathname.startsWith(p)
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        planDropdownRef.current &&
        !planDropdownRef.current.contains(event.target as Node)
      ) {
        setPlanDropdownOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setPlanDropdownOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut({ callbackUrl: "/auth/signin" });
  };

  return (
    <header>
      {/* Desktop nav */}
      <nav className="ec-nav hidden md:flex">
        <div
          className="ec-nav-logo"
          onClick={() => router.push("/dashboard")}
        >
          ExitClarity
        </div>

        <div className="ec-nav-center">
          <button
            onClick={() => router.push("/dashboard")}
            className={`ec-nav-item ${pathname.startsWith("/dashboard") ? "active" : ""}`}
          >
            Dashboard
          </button>

          <button
            onClick={() => { if (!planningDisabled) router.push("/universe"); }}
            disabled={planningDisabled}
            className={`ec-nav-item ${pathname.startsWith("/universe") ? "active" : ""}`}
          >
            Buyers
          </button>

          {/* Plan & Decide dropdown */}
          <div className="relative" ref={planDropdownRef}>
            <button
              onClick={() => {
                if (!planningDisabled) setPlanDropdownOpen(!planDropdownOpen);
              }}
              disabled={planningDisabled}
              className={`ec-nav-item inline-flex items-center gap-1 ${
                isPlanningActive ? "active" : ""
              }`}
            >
              Plan &amp; Decide
              <svg
                className={`h-3 w-3 transition-transform ${planDropdownOpen ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {planDropdownOpen && (
              <div
                className="absolute left-0 mt-1 w-48 z-50"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--ec-border)",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                }}
              >
                <div style={{ padding: "0.25rem 0" }}>
                  {PLANNING_ITEMS.map((item) => {
                    const active = pathname.startsWith(item.href);
                    return (
                      <button
                        key={item.href}
                        onClick={() => {
                          router.push(item.href);
                          setPlanDropdownOpen(false);
                        }}
                        className={`ec-nav-item ${active ? "active" : ""}`}
                        style={{
                          display: "block",
                          width: "100%",
                          textAlign: "left",
                          padding: "0.5rem 0.75rem",
                          borderRadius: "0",
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="ec-nav-right">
          <CompanySelector />

          {session?.user?.email && (
            <div className="relative" ref={userMenuRef}>
              <button
                className="ec-nav-email cursor-pointer"
                style={{ padding: "0.25rem 0.5rem", borderRadius: "6px", border: "none", background: "none" }}
                onClick={() => setUserMenuOpen(!userMenuOpen)}
              >
                {session.user.email.length > 18
                  ? session.user.email.slice(0, 16) + "..."
                  : session.user.email}
              </button>
              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-1 w-48 z-50"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--ec-border)",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                  }}
                >
                  <div style={{ padding: "0.25rem 0" }}>
                    {isAdmin && (
                      <>
                        <button
                          className="ec-nav-item"
                          style={{ display: "block", width: "100%", textAlign: "left", padding: "0.5rem 0.75rem", borderRadius: "0" }}
                          onClick={() => { router.push("/admin"); setUserMenuOpen(false); }}
                        >
                          Admin / Debug
                        </button>
                        <div style={{ height: "1px", background: "var(--border-subtle)", margin: "0.25rem 0" }} />
                      </>
                    )}
                    <button
                      className="ec-nav-item"
                      style={{ display: "block", width: "100%", textAlign: "left", padding: "0.5rem 0.75rem", borderRadius: "0", color: "#B91C1C" }}
                      onClick={handleSignOut}
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Mobile nav */}
      <nav className="md:hidden ec-nav justify-between">
        <div className="ec-nav-logo" onClick={() => router.push("/dashboard")}>
          ExitClarity
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle menu"
          style={{ background: "none", border: "none", padding: "0.5rem", cursor: "pointer", color: "var(--text-muted)" }}
        >
          {mobileMenuOpen ? (
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </nav>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden" style={{ background: "var(--surface)", borderBottom: "1px solid var(--ec-border)" }}>
          <div style={{ padding: "0.75rem 1rem" }}>
            <div style={{ paddingBottom: "0.5rem", marginBottom: "0.5rem", borderBottom: "1px solid var(--border-subtle)" }}>
              <CompanySelector />
            </div>

            <button
              onClick={() => { router.push("/dashboard"); setMobileMenuOpen(false); }}
              className={`ec-nav-item ${pathname.startsWith("/dashboard") ? "active" : ""}`}
              style={{ display: "block", width: "100%", textAlign: "left", marginBottom: "0.125rem" }}
            >
              Dashboard
            </button>

            <button
              onClick={() => { if (!planningDisabled) { router.push("/universe"); setMobileMenuOpen(false); } }}
              disabled={planningDisabled}
              className={`ec-nav-item ${pathname.startsWith("/universe") ? "active" : ""}`}
              style={{ display: "block", width: "100%", textAlign: "left", marginBottom: "0.125rem" }}
            >
              Buyers
            </button>

            {PLANNING_ITEMS.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <button
                  key={item.href}
                  onClick={() => {
                    if (!planningDisabled) {
                      router.push(item.href);
                      setMobileMenuOpen(false);
                    }
                  }}
                  disabled={planningDisabled}
                  className={`ec-nav-item ${active ? "active" : ""}`}
                  style={{ display: "block", width: "100%", textAlign: "left", marginBottom: "0.125rem" }}
                >
                  {item.label}
                </button>
              );
            })}

            <div style={{ height: "1px", background: "var(--border-subtle)", margin: "0.5rem 0" }} />

            {session?.user?.email && (
              <div style={{ padding: "0.375rem 0.75rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {session.user.email}
              </div>
            )}
            {isAdmin && (
              <button
                className="ec-nav-item"
                style={{ display: "block", width: "100%", textAlign: "left" }}
                onClick={() => { router.push("/admin"); setMobileMenuOpen(false); }}
              >
                Admin / Debug
              </button>
            )}
            <button
              className="ec-nav-item"
              style={{ display: "block", width: "100%", textAlign: "left", color: "#B91C1C" }}
              onClick={handleSignOut}
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
