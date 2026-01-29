"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function IntakeStart() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);

  const handleStart = async () => {
    setIsCreating(true);

    try {
      const response = await fetch("/api/intake/create", {
        method: "POST",
      });

      if (response.ok) {
        const session = await response.json();
        router.push(`/intake/${session.id}`);
      } else {
        console.error("Failed to create session");
      }
    } catch (error) {
      console.error("Error creating session:", error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl p-8">
        <div className="text-center space-y-6">
          <h1 className="text-3xl font-bold">Start New M&A Session</h1>
          <p className="text-lg text-muted-foreground">
            We'll ask you 6 questions about your business to help build your acquisition narrative.
          </p>
          <p className="text-sm text-muted-foreground">
            This takes about 15-20 minutes. Your responses are automatically saved as you type.
          </p>
          <Button size="lg" onClick={handleStart} disabled={isCreating}>
            {isCreating ? "Starting..." : "Begin"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
