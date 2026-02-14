"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Database, FileText, Play, GitBranch } from "lucide-react";

const TABS = [
  { label: "Database", href: "/admin/database", icon: Database },
  { label: "Prompts", href: "/admin/prompts", icon: FileText },
  { label: "Testing", href: "/admin/testing", icon: Play },
  { label: "Flow", href: "/admin/flow", icon: GitBranch },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-background">
      <AppHeader stepLabel="Admin" />
      <div className="container mx-auto px-4">
        <nav className="flex border-b mt-4 mb-6 gap-1">
          {TABS.map((tab) => {
            const isActive = pathname.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  isActive
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
    </div>
  );
}
