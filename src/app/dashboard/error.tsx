"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <div className="py-10">
      <StatePanel
        variant="error"
        title="Unable to load workspace data"
        description={
          error.message ||
          "A server or database error interrupted this request. Retry or verify your database connection."
        }
        action={<Button onClick={reset}>Retry loading</Button>}
      />
    </div>
  );
}
