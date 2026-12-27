"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import {
  recordWorkspaceEvent,
  syncProjectHealthProjection,
  syncWorkspaceMetricsProjection,
} from "@/lib/projections/workspace-metrics";
import type { ActionResult } from "@/actions/workspaces";

const taskStatusEnum = z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]);
const priorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

const createTaskSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(2, "Deliverable title must be at least 2 characters").max(160),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  priority: priorityEnum.default("MEDIUM"),
  assigneeId: z.string().trim().optional().or(z.literal("")),
  dueDate: z.string().trim().optional().or(z.literal("")),
});

export async function createTaskAction(input: {
  projectId: string;
  title: string;
  description?: string;
  priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  assigneeId?: string;
  dueDate?: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task details." };
  }

  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const project = await prisma.project.findFirst({
      where: { id: parsed.data.projectId, workspaceId: ctx.workspace.id },
      select: { id: true, code: true },
    });
    if (!project) {
      return { ok: false, error: "Project not found in this workspace." };
    }

    let validAssigneeId: string | null = null;
    if (parsed.data.assigneeId) {
      const membership = await prisma.workspaceMembership.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: ctx.workspace.id,
            userId: parsed.data.assigneeId,
          },
        },
        select: { userId: true },
      });
      if (!membership) {
        return { ok: false, error: "Assignee is not a member of this workspace." };
      }
      validAssigneeId = membership.userId;
    }

    const dueDateValue = parsed.data.dueDate ? new Date(parsed.data.dueDate) : null;

    const created = await prisma.$transaction(async (tx) => {
      const count = await tx.task.count({ where: { projectId: project.id } });
      const task = await tx.task.create({
        data: {
          workspaceId: ctx.workspace.id,
          projectId: project.id,
          title: parsed.data.title,
          description: parsed.data.description || null,
          priority: parsed.data.priority,
          assigneeId: validAssigneeId,
          dueDate:
            dueDateValue && !Number.isNaN(dueDateValue.getTime())
              ? dueDateValue
              : null,
          position: count,
        },
      });

      await syncProjectHealthProjection(tx, project.id);
      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "task",
        entityId: task.id,
        eventType: "task.created",
        summary: `Added task "${task.title}" to ${project.code}`,
      });
      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
      return task;
    });

    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: created.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create task.",
    };
  }
}

export async function updateTaskStatusAction(
  taskId: string,
  status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE"
): Promise<ActionResult<{ id: string; status: string }>> {
  const parsedStatus = taskStatusEnum.safeParse(status);
  if (!parsedStatus.success) {
    return { ok: false, error: "Invalid task status." };
  }

  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const existing = await prisma.task.findFirst({
      where: { id: taskId, workspaceId: ctx.workspace.id },
      include: { project: { select: { id: true, code: true } } },
    });
    if (!existing) {
      return { ok: false, error: "Task not found in this workspace." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: existing.id },
        data: {
          status: parsedStatus.data,
          completedAt: parsedStatus.data === "DONE" ? new Date() : null,
        },
      });

      await syncProjectHealthProjection(tx, existing.projectId);
      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "task",
        entityId: existing.id,
        eventType: "task.status_changed",
        summary: `Marked "${existing.title}" as ${parsedStatus.data.replace("_", " ")}`,
      });
      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
    });

    revalidatePath(`/dashboard/projects/${existing.projectId}`);
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: existing.id, status: parsedStatus.data } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update task status.",
    };
  }
}

export async function deleteTaskAction(
  taskId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const existing = await prisma.task.findFirst({
      where: { id: taskId, workspaceId: ctx.workspace.id },
    });
    if (!existing) {
      return { ok: false, error: "Task not found in this workspace." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id: existing.id } });
      await syncProjectHealthProjection(tx, existing.projectId);
      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "task",
        entityId: existing.id,
        eventType: "task.deleted",
        summary: `Removed task "${existing.title}"`,
      });
      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
    });

    revalidatePath(`/dashboard/projects/${existing.projectId}`);
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: existing.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete task.",
    };
  }
}
