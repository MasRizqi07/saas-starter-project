import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { canManageWorkspace, canWriteOperations } from "@/lib/dal/rbac";
import { PLANS } from "@/config/brand";
import { ProjectsLedger } from "@/components/dashboard/projects-ledger";

export const metadata = {
  title: "Projects",
};

export default async function ProjectsPage() {
  const ctx = await requireWorkspaceContext("VIEWER");

  const [projects, clients, subscription] = await Promise.all([
    prisma.project.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: {
        client: { select: { id: true, name: true } },
        healthProjection: true,
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
    }),
    prisma.client.findMany({
      where: { workspaceId: ctx.workspace.id, status: "ACTIVE" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.subscription.findUnique({
      where: { workspaceId: ctx.workspace.id },
      select: { projectLimit: true },
    }),
  ]);

  const activeCount = projects.filter(
    (p) => p.status !== "ARCHIVED" && p.status !== "COMPLETED"
  ).length;
  const projectLimit =
    subscription?.projectLimit ?? PLANS[ctx.workspace.planTier].projectLimit;

  return (
    <ProjectsLedger
      projects={projects.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        status: p.status,
        priority: p.priority,
        budgetCents: p.budgetCents,
        currency: p.currency,
        dueDate: p.dueDate ? p.dueDate.toISOString() : null,
        clientId: p.clientId,
        clientName: p.client?.name ?? null,
        totalTasks: p.healthProjection?.totalTasks ?? 0,
        doneTasks: p.healthProjection?.doneTasks ?? 0,
        completionPct: p.healthProjection?.completionPct ?? 0,
      }))}
      clients={clients}
      canWrite={canWriteOperations(ctx.role)}
      canDelete={canManageWorkspace(ctx.role)}
      activeCount={activeCount}
      projectLimit={projectLimit}
    />
  );
}
