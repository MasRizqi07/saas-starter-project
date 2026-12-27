"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { acceptInvitationAction } from "@/actions/team";
import { switchActiveWorkspaceAction } from "@/actions/workspaces";
import { Button } from "@/components/ui/button";

export function AcceptInviteCard({
  token,
  workspaceName,
  role,
}: {
  token: string;
  workspaceName: string;
  role: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleAccept = () => {
    setError("");
    startTransition(async () => {
      const res = await acceptInvitationAction(token);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      await switchActiveWorkspaceAction(res.data.workspaceSlug);
      router.push("/dashboard");
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">
        You have been invited to join{" "}
        <strong className="text-[var(--text-primary)]">{workspaceName}</strong> as{" "}
        <strong className="text-[var(--text-primary)]">{role}</strong>.
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger)]/40 bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <Button className="w-full" loading={isPending} onClick={handleAccept}>
        Accept workspace invitation
      </Button>
    </div>
  );
}
