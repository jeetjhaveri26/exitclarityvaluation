"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isDev, setIsDev] = useState(false);
  const [useDevMode, setUseDevMode] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detect dev mode on client side (runs once)
  useEffect(() => {
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    const devModeEnabled = process.env.NEXT_PUBLIC_DEV_MODE === "true" || isLocalhost;
    setIsDev(devModeEnabled);
    setUseDevMode(devModeEnabled);
    setReady(true);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (useDevMode) {
        const result = await signIn("dev-login", {
          email,
          redirect: false,
          callbackUrl: "/dashboard",
        });

        if (result?.ok) {
          router.push("/dashboard");
        } else {
          setError(result?.error === "CredentialsSignin"
            ? "Dev login failed. Make sure the server is running in development mode."
            : result?.error || "Sign in failed. Please try again.");
        }
      } else {
        const result = await signIn("email", {
          email,
          redirect: false,
          callbackUrl: "/dashboard",
        });

        if (result?.error) {
          setError("Failed to send magic link. Please check your email configuration.");
        } else {
          setSubmitted(true);
        }
      }
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!ready) {
    return <div className="min-h-screen bg-white" />;
  }

  if (submitted) {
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
              Check your inbox
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900 mb-4">
              Magic link sent.
            </h1>
            <p className="text-neutral-600 mb-8">
              We've sent a sign-in link to <span className="font-medium text-neutral-900">{email}</span>.
              Click the link in your email to continue.
            </p>
            <div className="h-px bg-neutral-200 mb-6" />
            <p className="text-sm text-neutral-500">
              Didn't receive it? Check your spam folder or{" "}
              <button
                onClick={() => setSubmitted(false)}
                className="text-neutral-900 font-medium hover:underline"
              >
                try again
              </button>.
            </p>
          </div>
        </main>
      </div>
    );
  }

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
            {useDevMode ? "Development Mode" : "Sign In"}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900 mb-4">
            {useDevMode ? "Dev access" : "Enter your email"}
          </h1>
          <p className="text-neutral-600 mb-8">
            {useDevMode
              ? "Enter any email to sign in instantly."
              : "We'll send you a magic link to sign in."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-neutral-900 mb-2">
                Email address
              </label>
              <input
                id="email"
                type="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                className="w-full px-4 py-3 border border-neutral-300 bg-white text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 transition-colors"
              />
            </div>

            {error && (
              <div className="p-4 text-sm text-neutral-900 bg-neutral-100 border-l-3 border-neutral-900">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 bg-neutral-900 text-white font-medium px-6 py-3 hover:bg-neutral-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                "Sending..."
              ) : (
                <>
                  {useDevMode ? "Sign in" : "Send magic link"}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {isDev && (
              <button
                type="button"
                onClick={() => setUseDevMode(!useDevMode)}
                className="w-full text-sm text-neutral-500 hover:text-neutral-900 transition-colors"
              >
                {useDevMode ? "Switch to magic link" : "Switch to dev mode"}
              </button>
            )}
          </form>

          <div className="mt-8 pt-6 border-t border-neutral-200">
            <p className="text-sm text-neutral-500">
              By signing in, you agree to our terms. Your data stays private.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
