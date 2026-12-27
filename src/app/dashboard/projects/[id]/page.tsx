import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { canWriteOperations } from "@/lib/dal/rbac";
import { ProjectDetailView } from "@/components/dashboard/project-detail-view";

export const metadata = {
  title: "Project Detail",
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireWorkspaceContext("VIEWER");

  const project = await prisma.project.findFirst({
    where: { id, workspaceId: ctx.workspace.id },
    include: {
      client: { select: { name: true } },
      healthProjection: true,
      tasks: {
        include: { assignee: { select: { fullName: true, email: true } } },
        orderBy: [{ status: "asc" }, { position: "asc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!project) {
    notFound();
  }

  const [memberships, events] = await Promise.all([
    prisma.workspaceMembership.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: { user: { select: { id: true, fullName: true, email: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    prisma.workspaceEvent.findMany({
      where: {
        workspaceId: ctx.workspace.id,
        OR: [
          { entityType: "project", entityId: project.id },
          {
            entityType: "task",
            entityId: { in: project.tasks.map((t) => t.id) },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, summary: true, createdAt: true },
    }),
  ]);

  return (
    <ProjectDetailView
      project={{
        id: project.id,
        code: project.code,
        name: project.name,
        description: project.description,
        status: project.status,
        priority: project.priority,
        budgetCents: project.budgetCents,
        currency: project.currency,
        dueDate: project.dueDate ? project.dueDate.toISOString() : null,
        clientName: project.client?.name ?? null,
        completionPct: project.healthProjection?.completionPct ?? 0,
        doneTasks: project.healthProjection?.doneTasks ?? 0,
        totalTasks: project.healthProjection?.totalTasks ?? 0,
        overdueTasks: project.healthProjection?.overdueTasks ?? 0,
      }}
      tasks={project.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        assigneeName: t.assignee?.fullName || t.assignee?.email || null,
      }))}
      members={memberships.map((m) => ({
        userId: m.user.id,
        label: m.user.fullName || m.user.email,
      }))}
      events={events.map((e) => ({
        id: e.id,
        summary: e.summary,
        createdAt: e.createdAt.toISOString(),
      }))}
      canWrite={canWriteOperations(ctx.role)}
    />
  );
}
