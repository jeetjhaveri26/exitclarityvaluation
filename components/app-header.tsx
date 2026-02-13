"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { CompanySelector } from "@/components/company-selector";

interface AppHeaderProps {
  stepLabel?: string;
  showBackButton?: boolean;
  backUrl?: string;
  backLabel?: string;
}

export function AppHeader({
  stepLabel,
  showBackButton,
  backUrl,
  backLabel = "Back",
}: AppHeaderProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut({ callbackUrl: "/auth/signin" });
  };

  return (
    <header className="border-b">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <h1
            className="text-xl font-bold cursor-pointer hover:text-primary transition-colors"
            onClick={() => router.push("/dashboard")}
          >
            ExitClarity
          </h1>
          <div className="flex items-center gap-4">
            <CompanySelector />
            {stepLabel && (
              <div className="text-sm text-muted-foreground hidden sm:block">
                {stepLabel}
              </div>
            )}
            {showBackButton && backUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push(backUrl)}
              >
                {backLabel}
              </Button>
            )}
            {session?.user?.email && (
              <div className="relative" ref={menuRef}>
                <Button
                  variant="ghost"
                  size="default"
                  className="text-sm h-9 sm:h-9 px-2 sm:px-3"
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  <span className="hidden sm:inline">{session.user.email}</span>
                  <span className="sm:hidden">Menu</span>
                  <svg
                    className={`ml-1 h-4 w-4 transition-transform ${menuOpen ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 max-w-[calc(100vw-2rem)] bg-background border rounded-md z-50 shadow-lg">
                    <div className="py-1">
                      <div className="px-4 py-2 text-xs text-muted-foreground border-b sm:hidden truncate">
                        {session.user.email}
                      </div>
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          router.push("/dashboard");
                          setMenuOpen(false);
                        }}
                      >
                        Dashboard
                      </button>
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          router.push("/intake");
                          setMenuOpen(false);
                        }}
                      >
                        Edit Intake
                      </button>
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          router.push("/universe");
                          setMenuOpen(false);
                        }}
                      >
                        Buyer Categories
                      </button>
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          router.push("/prep");
                          setMenuOpen(false);
                        }}
                      >
                        Prep Roadmap
                      </button>
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          router.push("/deal-structure");
                          setMenuOpen(false);
                        }}
                      >
                        Deal Structure
                      </button>
                      <div className="border-t my-1" />
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted text-muted-foreground"
                        onClick={() => {
                          router.push("/admin");
                          setMenuOpen(false);
                        }}
                      >
                        Admin / Debug
                      </button>
                      <div className="border-t my-1" />
                      <button
                        className="w-full px-4 py-3 sm:py-2 text-left text-sm hover:bg-muted text-red-600"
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
        </div>
      </div>
    </header>
  );
}
