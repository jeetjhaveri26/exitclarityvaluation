import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-neutral-900">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-sm border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold tracking-tight">
              ExitClarity
            </span>
            <Link
              href="/auth/signin"
              className="text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero - Full viewport height */}
      <section className="min-h-screen flex items-center pt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 w-full">
          <div className="max-w-3xl">
            {/* Eyebrow */}
            <p className="text-xs sm:text-sm font-medium text-neutral-500 uppercase tracking-wider mb-4 sm:mb-6">
              M&A Intelligence
            </p>

            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.15] mb-6 sm:mb-8">
              Your acquisition narrative,<br className="hidden md:block" /> in 15 minutes.
            </h1>

            {/* Subhead */}
            <p className="text-lg sm:text-xl md:text-2xl text-neutral-600 leading-relaxed mb-8 sm:mb-10 max-w-2xl">
              Answer 6 questions. Get your buyer universe, fit scores, and a board-ready memo.
            </p>

            {/* CTA */}
            <div className="flex flex-col items-start gap-4">
              <Link
                href="/auth/signin"
                className="group inline-flex items-center justify-center gap-2 bg-neutral-900 text-white font-medium px-6 py-3 hover:bg-neutral-800 transition-colors w-full sm:w-auto"
              >
                Start now
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <span className="text-sm text-neutral-500">
                Free · Private · No credit card
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-px bg-neutral-200" />
      </div>

      {/* What you get */}
      <section className="py-16 sm:py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 sm:gap-12 md:grid-cols-3 md:gap-16">
            {/* 1 */}
            <div>
              <span className="text-sm font-medium text-neutral-400 uppercase tracking-wider">01</span>
              <h3 className="text-xl font-semibold mt-3 mb-3">Acquisition Thesis</h3>
              <p className="text-neutral-600 leading-relaxed">
                Your "why would anyone buy you" narrative—the foundation of every M&A conversation.
              </p>
            </div>

            {/* 2 */}
            <div>
              <span className="text-sm font-medium text-neutral-400 uppercase tracking-wider">02</span>
              <h3 className="text-xl font-semibold mt-3 mb-3">Buyer Universe</h3>
              <p className="text-neutral-600 leading-relaxed">
                3-5 buyer categories with fit scores, strengths, and gaps. Know who's likely to acquire and why.
              </p>
            </div>

            {/* 3 */}
            <div>
              <span className="text-sm font-medium text-neutral-400 uppercase tracking-wider">03</span>
              <h3 className="text-xl font-semibold mt-3 mb-3">Strategic Memo</h3>
              <p className="text-neutral-600 leading-relaxed">
                A board-ready document: narrative, buyer map, deal structure expectations, and next steps.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-px bg-neutral-200" />
      </div>

      {/* Value prop - reframed without fake quote */}
      <section className="py-16 sm:py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-3xl">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold leading-snug text-neutral-900 mb-4">
              You have the facts. You need the story.
            </h2>
            <p className="text-base sm:text-lg text-neutral-600 leading-relaxed">
              Buyers don't acquire spreadsheets—they acquire narratives. ExitClarity transforms your business fundamentals into the strategic story that makes acquirers lean in.
            </p>
            <p className="mt-6 text-sm text-neutral-500">
              Built by operators who've been on both sides of the table.
            </p>
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-px bg-neutral-200" />
      </div>

      {/* Final CTA */}
      <section className="py-16 sm:py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between md:gap-8">
            <div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight mb-2">
                Ready?
              </h2>
              <p className="text-neutral-600 text-base sm:text-lg">
                15 minutes from now, you'll know your M&A positioning.
              </p>
            </div>
            <Link
              href="/auth/signin"
              className="group inline-flex items-center justify-center gap-2 bg-neutral-900 text-white font-medium px-6 py-3 hover:bg-neutral-800 transition-colors shrink-0 w-full sm:w-auto"
            >
              Get started
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-neutral-500">
            <span className="font-medium text-neutral-900">ExitClarity</span>
            <span>© 2025</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
