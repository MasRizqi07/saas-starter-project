"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { checkProjectQuota } from "@/lib/dal/rbac";
import {
  recordWorkspaceEvent,
  syncProjectHealthProjection,
  syncWorkspaceMetricsProjection,
} from "@/lib/projections/workspace-metrics";
import type { ActionResult } from "@/actions/workspaces";

const projectStatusEnum = z.enum([
  "PLANNING",
  "ACTIVE",
  "AT_RISK",
  "COMPLETED",
  "ARCHIVED",
]);

const priorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(120),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  clientId: z.string().trim().optional().or(z.literal("")),
  status: projectStatusEnum.default("PLANNING"),
  priority: priorityEnum.default("MEDIUM"),
  budgetDollars: z.coerce.number().min(0, "Budget cannot be negative").max(100000000).default(0),
  dueDate: z.string().trim().optional().or(z.literal("")),
});

const updateProjectSchema = createProjectSchema.partial();

export async function createProjectAction(input: {
  name: string;
  description?: string;
  clientId?: string;
  status?: "PLANNING" | "ACTIVE" | "AT_RISK" | "COMPLETED" | "ARCHIVED";
  priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  budgetDollars?: number;
  dueDate?: string;
}): Promise<ActionResult<{ id: string; code: string }>> {
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid project input." };
  }

  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const result = await prisma.$transaction(async (tx) => {
      const [activeCount, subscription, totalWorkspaceProjects] = await Promise.all([
        tx.project.count({
          where: {
            workspaceId: ctx.workspace.id,
            status: { notIn: ["ARCHIVED", "COMPLETED"] },
          },
        }),
        tx.subscription.findUnique({ where: { workspaceId: ctx.workspace.id } }),
        tx.project.count({ where: { workspaceId: ctx.workspace.id } }),
      ]);

      const quota = checkProjectQuota({
        planTier: ctx.workspace.planTier,
        activeProjectCount: activeCount,
        customLimit: subscription?.projectLimit,
      });

      const countsTowardQuota =
        parsed.data.status !== "ARCHIVED" && parsed.data.status !== "COMPLETED";

      if (countsTowardQuota && !quota.allowed) {
        throw new Error(
          `Active project limit reached (${quota.limit}). Archive a completed project or upgrade your workspace plan.`
        );
      }

      let validClientId: string | null = null;
      if (parsed.data.clientId) {
        const client = await tx.client.findFirst({
          where: { id: parsed.data.clientId, workspaceId: ctx.workspace.id },
          select: { id: true },
        });
        if (!client) {
          throw new Error("Selected client does not belong to this workspace.");
        }
        validClientId = client.id;
      }

      const nextSequence = totalWorkspaceProjects + 1;
      const code = `PRJ-${String(nextSequence).padStart(3, "0")}`;
      const dueDateValue = parsed.data.dueDate ? new Date(parsed.data.dueDate) : null;

      const project = await tx.project.create({
        data: {
          workspaceId: ctx.workspace.id,
          clientId: validClientId,
          code,
          name: parsed.data.name,
          description: parsed.data.description || null,
          status: parsed.data.status,
          priority: parsed.data.priority,
          budgetCents: Math.round(parsed.data.budgetDollars * 100),
          dueDate:
            dueDateValue && !Number.isNaN(dueDateValue.getTime())
              ? dueDateValue
              : null,
          ownerId: ctx.user.id,
        },
      });

      await syncProjectHealthProjection(tx, project.id);

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "project",
        entityId: project.id,
        eventType: "project.created",
        summary: `Created project ${project.code} ${project.name}`,
      });

      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
      return project;
    });

    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: result.id, code: result.code } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create project.",
    };
  }
}

export async function updateProjectAction(
  projectId: string,
  input: {
    name?: string;
    description?: string;
    clientId?: string;
    status?: "PLANNING" | "ACTIVE" | "AT_RISK" | "COMPLETED" | "ARCHIVED";
    priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    budgetDollars?: number;
    dueDate?: string;
  }
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid project update." };
  }

  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const existing = await prisma.project.findFirst({
      where: { id: projectId, workspaceId: ctx.workspace.id },
    });
    if (!existing) {
      return { ok: false, error: "Project not found in this workspace." };
    }

    await prisma.$transaction(async (tx) => {
      let clientId = existing.clientId;
      if (parsed.data.clientId !== undefined) {
        if (!parsed.data.clientId) {
          clientId = null;
        } else {
          const client = await tx.client.findFirst({
            where: { id: parsed.data.clientId, workspaceId: ctx.workspace.id },
            select: { id: true },
          });
          if (!client) {
            throw new Error("Selected client does not belong to this workspace.");
          }
          clientId = client.id;
        }
      }

      const dueDate =
        parsed.data.dueDate !== undefined
          ? parsed.data.dueDate
            ? new Date(parsed.data.dueDate)
            : null
          : existing.dueDate;

      const updated = await tx.project.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name ?? existing.name,
          description:
            parsed.data.description !== undefined
              ? parsed.data.description || null
              : existing.description,
          clientId,
          status: parsed.data.status ?? existing.status,
          priority: parsed.data.priority ?? existing.priority,
          budgetCents:
            parsed.data.budgetDollars !== undefined
              ? Math.round(parsed.data.budgetDollars * 100)
              : existing.budgetCents,
          dueDate:
            dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
        },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "project",
        entityId: updated.id,
        eventType: "project.updated",
        summary: `Updated ${updated.code} (${updated.status})`,
      });

      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
    });

    revalidatePath("/dashboard/projects");
    revalidatePath(`/dashboard/projects/${projectId}`);
    revalidatePath("/dashboard");
    return { ok: true, data: { id: projectId } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update project.",
    };
  }
}

export async function deleteProjectAction(
  projectId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    const existing = await prisma.project.findFirst({
      where: { id: projectId, workspaceId: ctx.workspace.id },
    });
    if (!existing) {
      return { ok: false, error: "Project not found in this workspace." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.project.delete({ where: { id: existing.id } });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "project",
        entityId: existing.id,
        eventType: "project.deleted",
        summary: `Deleted project ${existing.code} ${existing.name}`,
      });

      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
    });

    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: existing.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete project.",
    };
  }
}
