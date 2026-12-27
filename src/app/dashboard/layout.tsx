import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireWorkspaceContext("VIEWER");

  const recentEvents = await prisma.workspaceEvent.findMany({
    where: { workspaceId: ctx.workspace.id },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: {
      id: true,
      summary: true,
      entityType: true,
      createdAt: true,
    },
  });

  return (
    <DashboardShell
      user={ctx.user}
      activeWorkspace={{
        id: ctx.workspace.id,
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        role: ctx.role,
        planTier: ctx.workspace.planTier,
      }}
      workspaces={ctx.workspaces}
      recentEvents={recentEvents.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
      }))}
    >
      {children}
    </DashboardShell>
  );
}
