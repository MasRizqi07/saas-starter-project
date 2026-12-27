import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Authentication Error",
};

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;

  return (
    <AuthShell
      title="We could not verify your sign-in"
      description="The verification link may have expired or was already used."
      footer={
        <Link href="/login" className="font-medium text-[var(--accent-primary)] hover:underline">
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--status-danger)]/40 bg-[var(--status-danger-bg)] p-3.5 text-sm text-[var(--status-danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{reason || "Invalid or expired authentication callback."}</span>
        </div>
        <Button className="w-full" asChild>
          <Link href="/login">Return to sign in</Link>
        </Button>
      </div>
    </AuthShell>
  );
}
