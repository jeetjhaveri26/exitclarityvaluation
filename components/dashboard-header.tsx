"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

interface DashboardHeaderProps {
  email: string;
}

export function DashboardHeader({ email }: DashboardHeaderProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold">ExitClarity</h1>
        <div className="relative" ref={menuRef}>
          <Button
            variant="ghost"
            size="sm"
            className="text-sm"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {email}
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
            <div className="absolute right-0 mt-2 w-48 bg-background border rounded-md shadow-lg z-50">
              <div className="py-1">
                <button
                  className="w-full px-4 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => {
                    router.push("/intake");
                    setMenuOpen(false);
                  }}
                >
                  Edit Intake
                </button>
                <div className="border-t my-1" />
                <button
                  className="w-full px-4 py-2 text-left text-sm hover:bg-muted text-red-600"
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
