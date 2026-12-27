import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface ProjectHealthInputTask {
  status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
  dueDate: Date | null;
}

export interface ProjectHealthStats {
  totalTasks: number;
  doneTasks: number;
  overdueTasks: number;
  completionPct: number;
}

export function computeProjectHealthStats(
  tasks: readonly ProjectHealthInputTask[],
  now: Date = new Date()
): ProjectHealthStats {
  const totalTasks = tasks.length;
  let doneTasks = 0;
  let overdueTasks = 0;

  for (const task of tasks) {
    if (task.status === "DONE") {
      doneTasks += 1;
    } else if (task.dueDate && task.dueDate.getTime() < now.getTime()) {
      overdueTasks += 1;
    }
  }

  const completionPct =
    totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

  return { totalTasks, doneTasks, overdueTasks, completionPct };
}

export interface WorkspaceMetricsInput {
  projects: readonly {
    status: "PLANNING" | "ACTIVE" | "AT_RISK" | "COMPLETED" | "ARCHIVED";
    budgetCents: number;
  }[];
  tasks: readonly {
    status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
    completedAt: Date | null;
  }[];
  activeClientsCount: number;
}

export interface WorkspaceMetricsStats {
  activeProjectsCount: number;
  atRiskProjectsCount: number;
  openTasksCount: number;
  completedTasks7dCount: number;
  activeClientsCount: number;
  totalBudgetCents: number;
}

export function computeWorkspaceMetricsStats(
  input: WorkspaceMetricsInput,
  now: Date = new Date()
): WorkspaceMetricsStats {
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  let activeProjectsCount = 0;
  let atRiskProjectsCount = 0;
  let totalBudgetCents = 0;

  for (const project of input.projects) {
    if (project.status !== "ARCHIVED" && project.status !== "COMPLETED") {
      activeProjectsCount += 1;
      totalBudgetCents += project.budgetCents;
    }
    if (project.status === "AT_RISK") {
      atRiskProjectsCount += 1;
    }
  }

  let openTasksCount = 0;
  let completedTasks7dCount = 0;

  for (const task of input.tasks) {
    if (task.status !== "DONE") {
      openTasksCount += 1;
    } else if (task.completedAt && task.completedAt.getTime() >= sevenDaysAgo) {
      completedTasks7dCount += 1;
    }
  }

  return {
    activeProjectsCount,
    atRiskProjectsCount,
    openTasksCount,
    completedTasks7dCount,
    activeClientsCount: input.activeClientsCount,
    totalBudgetCents,
  };
}

type TxClient = Prisma.TransactionClient;

export async function recordWorkspaceEvent(
  tx: TxClient,
  params: {
    workspaceId: string;
    actorId?: string | null;
    entityType: "workspace" | "client" | "project" | "task" | "member" | "billing";
    entityId: string;
    eventType: string;
    summary: string;
    metadata?: Prisma.InputJsonValue;
  }
) {
  return tx.workspaceEvent.create({
    data: {
      workspaceId: params.workspaceId,
      actorId: params.actorId ?? null,
      entityType: params.entityType,
      entityId: params.entityId,
      eventType: params.eventType,
      summary: params.summary,
      metadata: params.metadata,
    },
  });
}

export async function syncProjectHealthProjection(
  tx: TxClient,
  projectId: string,
  now: Date = new Date()
) {
  const tasks = await tx.task.findMany({
    where: { projectId },
    select: { status: true, dueDate: true },
  });

  const stats = computeProjectHealthStats(tasks, now);

  return tx.projectHealthProjection.upsert({
    where: { projectId },
    create: {
      projectId,
      ...stats,
      lastActivityAt: now,
    },
    update: {
      ...stats,
      lastActivityAt: now,
    },
  });
}

export async function syncWorkspaceMetricsProjection(
  tx: TxClient,
  workspaceId: string,
  now: Date = new Date()
) {
  const [projects, tasks, activeClientsCount] = await Promise.all([
    tx.project.findMany({
      where: { workspaceId },
      select: { status: true, budgetCents: true },
    }),
    tx.task.findMany({
      where: { workspaceId },
      select: { status: true, completedAt: true },
    }),
    tx.client.count({
      where: { workspaceId, status: "ACTIVE" },
    }),
  ]);

  const stats = computeWorkspaceMetricsStats(
    { projects, tasks, activeClientsCount },
    now
  );

  return tx.workspaceMetricsProjection.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      ...stats,
      lastEventAt: now,
      version: 1,
    },
    update: {
      ...stats,
      lastEventAt: now,
      version: { increment: 1 },
    },
  });
}

export async function rebuildWorkspaceProjection(workspaceId: string) {
  return prisma.$transaction(async (tx) => {
    const projectIds = await tx.project.findMany({
      where: { workspaceId },
      select: { id: true },
    });

    for (const { id } of projectIds) {
      await syncProjectHealthProjection(tx, id);
    }

    return syncWorkspaceMetricsProjection(tx, workspaceId);
  });
}
