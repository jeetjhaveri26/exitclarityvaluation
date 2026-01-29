"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Use NEXT_PUBLIC_ prefix for client-side access, or check window location for localhost
const isDev = process.env.NEXT_PUBLIC_DEV_MODE === "true" ||
  (typeof window !== "undefined" &&
   (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"));

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [useDevMode, setUseDevMode] = useState(isDev); // Default to dev mode only in dev environment
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (useDevMode) {
        // Dev mode: Direct sign in without email
        const result = await signIn("dev-login", {
          email,
          redirect: false,
          callbackUrl: "/dashboard",
        });

        if (result?.ok) {
          router.push("/dashboard");
        } else {
          // Show error to user
          setError(result?.error === "CredentialsSignin"
            ? "Dev login failed. Make sure the server is running in development mode."
            : result?.error || "Sign in failed. Please try again.");
          console.error("Dev sign in failed:", result?.error);
        }
      } else {
        // Production mode: Magic link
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
    } catch (error) {
      setError("An unexpected error occurred. Please try again.");
      console.error("Sign in error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Check your email</CardTitle>
            <CardDescription>
              We've sent you a magic link to sign in to your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Click the link in the email to complete your sign in. You can close this window.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Welcome to ExitClarity</CardTitle>
          <CardDescription>
            {useDevMode
              ? "Dev Mode: Enter any email to sign in instantly"
              : "Enter your email to receive a magic link to sign in"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="dev@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
              />
            </div>
            {error && (
              <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading
                ? "Signing in..."
                : useDevMode
                ? "Sign In (Dev Mode)"
                : "Send Magic Link"}
            </Button>
            {isDev && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setUseDevMode(!useDevMode)}
              >
                {useDevMode ? "Switch to Magic Link" : "Switch to Dev Mode"}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
