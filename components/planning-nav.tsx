"use client";

import { usePathname, useRouter } from "next/navigation";

const PLANNING_TABS = [
  { label: "Prep Roadmap", href: "/prep" },
  { label: "Deal Structures", href: "/deal-structure" },
  { label: "Decision Memo", href: "/memo" },
  { label: "Valuation Model", href: "/valuation" },
];

export function PlanningNav() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="ec-planning-nav">
      {PLANNING_TABS.map((tab) => {
        const isActive = pathname.startsWith(tab.href);
        return (
          <button
            key={tab.href}
            onClick={() => router.push(tab.href)}
            className={`ec-planning-tab ${isActive ? "active" : ""}`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
