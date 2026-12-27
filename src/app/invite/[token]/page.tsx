import crypto from "crypto";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentAuthUser } from "@/lib/dal/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { AcceptInviteCard } from "@/components/dashboard/accept-invite-card";

export const metadata = {
  title: "Workspace Invitation",
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const invitation = await prisma.workspaceInvitation.findUnique({
    where: { tokenHash },
    include: { workspace: { select: { name: true } } },
  });

  if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) {
    return (
      <AuthShell
        title="Invitation unavailable"
        description="This workspace invitation link is invalid, already accepted, or expired."
        footer={
          <Link href="/login" className="font-medium text-[var(--accent-primary)] hover:underline">
            Go to sign in
          </Link>
        }
      >
        <Button className="w-full" asChild>
          <Link href="/">Return home</Link>
        </Button>
      </AuthShell>
    );
  }

  const user = await getCurrentAuthUser();

  return (
    <AuthShell
      title={`Join ${invitation.workspace.name}`}
      description="Accept your workspace invite to access projects and team operations."
      footer={
        <Link href="/dashboard" className="font-medium text-[var(--accent-primary)] hover:underline">
          Go to your current workspace
        </Link>
      }
    >
      {user ? (
        <AcceptInviteCard
          token={token}
          workspaceName={invitation.workspace.name}
          role={invitation.role}
        />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            Sign in or create an account to accept your invitation to{" "}
            <strong className="text-[var(--text-primary)]">{invitation.workspace.name}</strong>.
          </p>
          <Button className="w-full" asChild>
            <Link href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}>
              Sign in to accept
            </Link>
          </Button>
          <Button variant="outline" className="w-full" asChild>
            <Link href="/signup">Create new account</Link>
          </Button>
        </div>
      )}
    </AuthShell>
  );
}
