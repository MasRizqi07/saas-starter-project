import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { canManageWorkspace } from "@/lib/dal/rbac";
import { PLANS } from "@/config/brand";
import { TeamConsole } from "@/components/dashboard/team-console";

export const metadata = {
  title: "Team",
};

export default async function TeamPage() {
  const ctx = await requireWorkspaceContext("VIEWER");

  const [memberships, invitations, subscription] = await Promise.all([
    prisma.workspaceMembership.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: { user: { select: { id: true, fullName: true, email: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    prisma.workspaceInvitation.findMany({
      where: {
        workspaceId: ctx.workspace.id,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscription.findUnique({
      where: { workspaceId: ctx.workspace.id },
      select: { seatLimit: true },
    }),
  ]);

  const seatLimit = subscription?.seatLimit ?? PLANS[ctx.workspace.planTier].seatLimit;

  return (
    <TeamConsole
      currentUserId={ctx.user.id}
      currentRole={ctx.role}
      members={memberships.map((m) => ({
        membershipId: m.id,
        userId: m.user.id,
        fullName: m.user.fullName,
        email: m.user.email,
        role: m.role,
        joinedAt: m.joinedAt.toISOString(),
      }))}
      invitations={invitations.map((i) => ({
        id: i.id,
        email: i.email,
        role: i.role,
        expiresAt: i.expiresAt.toISOString(),
      }))}
      seatLimit={seatLimit}
      canManage={canManageWorkspace(ctx.role)}
    />
  );
}
