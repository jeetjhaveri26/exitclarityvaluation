"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  const errorMessages: Record<string, string> = {
    Configuration: "There is a problem with the server configuration.",
    AccessDenied: "Access denied. You do not have permission to sign in.",
    Verification: "The sign in link may have expired or already been used.",
    Default: "An unexpected error occurred during sign in.",
  };

  const errorMessage = errorMessages[error || ""] || errorMessages.Default;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-neutral-900">
            ExitClarity
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-md">
          <p className="text-sm font-medium text-neutral-500 uppercase tracking-wider mb-4">
            Authentication Error
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900 mb-4">
            Something went wrong.
          </h1>
          <p className="text-neutral-600 mb-6">
            {errorMessage}
          </p>
          {error && (
            <p className="text-sm font-mono text-neutral-400 mb-8">
              Error: {error}
            </p>
          )}
          <Link
            href="/auth/signin"
            className="inline-flex items-center gap-2 bg-neutral-900 text-white font-medium px-6 py-3 hover:bg-neutral-800 transition-colors"
          >
            Try again
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}

export default function AuthError() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-neutral-500">Loading...</div>
      </div>
    }>
      <AuthErrorContent />
    </Suspense>
  );
}
