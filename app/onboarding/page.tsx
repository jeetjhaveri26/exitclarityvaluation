"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Onboarding() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/company/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: companyName.trim() || "My Company", // Default name if not provided
        }),
      });

      if (response.ok) {
        router.push("/intake");
      } else {
        const data = await response.json();
        setError(data.error || "Failed to create company");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Welcome to ExitClarity</CardTitle>
          <CardDescription className="text-base">
            Build your M&A narrative and understand your buyer universe
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>
              In the next few minutes, you'll answer questions about your company,
              your situation as a founder, and your market. We'll use this to:
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Articulate why a buyer would acquire you</li>
              <li>Identify the buyer categories most relevant to your company</li>
              <li>Generate preparation guidance for each path</li>
            </ul>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Company Name (optional)</Label>
              <Input
                id="name"
                type="text"
                placeholder="e.g., Acme Inc."
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">
                You can change this later or we'll extract it from your intake responses
              </p>
            </div>

            {error && (
              <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
              {isLoading ? "Starting..." : "Start Intake"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
