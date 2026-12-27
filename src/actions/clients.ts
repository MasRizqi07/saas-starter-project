"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import {
  recordWorkspaceEvent,
  syncWorkspaceMetricsProjection,
} from "@/lib/projections/workspace-metrics";
import type { ActionResult } from "@/actions/workspaces";

const clientInputSchema = z.object({
  name: z.string().trim().min(2, "Client name must be at least 2 characters").max(100),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid contact email")
    .optional()
    .or(z.literal("")),
  companyDomain: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function createClientAction(input: {
  name: string;
  contactEmail?: string;
  companyDomain?: string;
  notes?: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = clientInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid client details." };
  }

  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const client = await prisma.$transaction(async (tx) => {
      const created = await tx.client.create({
        data: {
          workspaceId: ctx.workspace.id,
          name: parsed.data.name,
          contactEmail: parsed.data.contactEmail || null,
          companyDomain: parsed.data.companyDomain || null,
          notes: parsed.data.notes || null,
        },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "client",
        entityId: created.id,
        eventType: "client.created",
        summary: `Added client ${created.name}`,
      });

      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
      return created;
    });

    revalidatePath("/dashboard/clients");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: client.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create client.",
    };
  }
}

export async function updateClientAction(
  clientId: string,
  input: {
    name: string;
    contactEmail?: string;
    companyDomain?: string;
    notes?: string;
    status?: "ACTIVE" | "ARCHIVED";
  }
): Promise<ActionResult<{ id: string }>> {
  const parsed = clientInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid client details." };
  }

  try {
    const ctx = await requireWorkspaceContext("MEMBER");

    const existing = await prisma.client.findFirst({
      where: { id: clientId, workspaceId: ctx.workspace.id },
    });
    if (!existing) {
      return { ok: false, error: "Client not found in this workspace." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.client.update({
        where: { id: existing.id },
        data: {
          name: parsed.data.name,
          contactEmail: parsed.data.contactEmail || null,
          companyDomain: parsed.data.companyDomain || null,
          notes: parsed.data.notes || null,
          status: input.status ?? existing.status,
        },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "client",
        entityId: existing.id,
        eventType: "client.updated",
        summary: `Updated client ${parsed.data.name}`,
      });

      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
    });

    revalidatePath("/dashboard/clients");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: existing.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update client.",
    };
  }
}

export async function deleteClientAction(
  clientId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    const existing = await prisma.client.findFirst({
      where: { id: clientId, workspaceId: ctx.workspace.id },
    });
    if (!existing) {
      return { ok: false, error: "Client not found in this workspace." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.client.delete({ where: { id: existing.id } });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "client",
        entityId: existing.id,
        eventType: "client.deleted",
        summary: `Removed client ${existing.name}`,
      });

      await syncWorkspaceMetricsProjection(tx, ctx.workspace.id);
    });

    revalidatePath("/dashboard/clients");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");
    return { ok: true, data: { id: existing.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to remove client.",
    };
  }
}
