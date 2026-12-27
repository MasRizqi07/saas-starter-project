"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  ACTIVE_WORKSPACE_COOKIE,
  requireWorkspaceContext,
} from "@/lib/dal/auth";
import { PLANS } from "@/config/brand";
import { recordWorkspaceEvent } from "@/lib/projections/workspace-metrics";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(60),
});

const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2, "Workspace name must be at least 2 characters").max(60),
  billingEmail: z
    .string()
    .trim()
    .email("Enter a valid billing email")
    .optional()
    .or(z.literal("")),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required").max(80),
  timezone: z.string().trim().min(2).max(60),
});

function buildWorkspaceSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "studio"}-${suffix}`;
}

export async function switchActiveWorkspaceAction(
  slug: string
): Promise<ActionResult<{ slug: string }>> {
  try {
    const ctx = await requireWorkspaceContext("VIEWER");
    const target = ctx.workspaces.find((w) => w.slug === slug);
    if (!target) {
      return { ok: false, error: "You do not have access to that workspace." };
    }

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_WORKSPACE_COOKIE, target.slug, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    revalidatePath("/dashboard", "layout");
    return { ok: true, data: { slug: target.slug } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to switch workspace.",
    };
  }
}

export async function createWorkspaceAction(input: {
  name: string;
}): Promise<ActionResult<{ id: string; slug: string }>> {
  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const ctx = await requireWorkspaceContext("VIEWER");
    const slug = buildWorkspaceSlug(parsed.data.name);

    const workspace = await prisma.$transaction(async (tx) => {
      const created = await tx.workspace.create({
        data: {
          name: parsed.data.name,
          slug,
          planTier: "FREE",
          billingEmail: ctx.user.email,
          memberships: {
            create: { userId: ctx.user.id, role: "OWNER" },
          },
          subscription: {
            create: {
              planTier: "FREE",
              status: "free",
              seatLimit: PLANS.FREE.seatLimit,
              projectLimit: PLANS.FREE.projectLimit,
            },
          },
          metricsProjection: {
            create: {},
          },
        },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: created.id,
        actorId: ctx.user.id,
        entityType: "workspace",
        entityId: created.id,
        eventType: "workspace.created",
        summary: `Created workspace ${created.name}`,
      });

      return created;
    });

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspace.slug, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    revalidatePath("/dashboard", "layout");
    return { ok: true, data: { id: workspace.id, slug: workspace.slug } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create workspace.",
    };
  }
}

export async function updateWorkspaceAction(input: {
  name: string;
  billingEmail?: string;
}): Promise<ActionResult<{ name: string }>> {
  const parsed = updateWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid workspace details." };
  }

  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    await prisma.$transaction(async (tx) => {
      await tx.workspace.update({
        where: { id: ctx.workspace.id },
        data: {
          name: parsed.data.name,
          billingEmail: parsed.data.billingEmail || null,
        },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "workspace",
        entityId: ctx.workspace.id,
        eventType: "workspace.updated",
        summary: `Updated workspace settings for ${parsed.data.name}`,
      });
    });

    revalidatePath("/dashboard", "layout");
    return { ok: true, data: { name: parsed.data.name } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update workspace.",
    };
  }
}

export async function deleteWorkspaceAction(input: {
  confirmName: string;
}): Promise<ActionResult<{ nextSlug: string }>> {
  try {
    const ctx = await requireWorkspaceContext("OWNER");

    if (input.confirmName.trim() !== ctx.workspace.name) {
      return {
        ok: false,
        error: "Confirmation text does not match the current workspace name.",
      };
    }

    const fallbackWorkspace = ctx.workspaces.find((w) => w.id !== ctx.workspace.id);
    if (!fallbackWorkspace) {
      return {
        ok: false,
        error: "Create another workspace before deleting your only remaining workspace.",
      };
    }

    await prisma.workspace.delete({
      where: { id: ctx.workspace.id },
    });

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_WORKSPACE_COOKIE, fallbackWorkspace.slug, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    revalidatePath("/dashboard", "layout");
    return { ok: true, data: { nextSlug: fallbackWorkspace.slug } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to delete workspace.",
    };
  }
}

export async function updateProfileAction(input: {
  fullName: string;
  timezone: string;
}): Promise<ActionResult<{ fullName: string }>> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid profile input." };
  }

  try {
    const ctx = await requireWorkspaceContext("VIEWER");

    await prisma.user.update({
      where: { id: ctx.user.id },
      data: {
        fullName: parsed.data.fullName,
        timezone: parsed.data.timezone,
      },
    });

    const supabase = await createClient();
    await supabase.auth.updateUser({
      data: { full_name: parsed.data.fullName, name: parsed.data.fullName },
    });

    revalidatePath("/dashboard", "layout");
    return { ok: true, data: { fullName: parsed.data.fullName } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update profile.",
    };
  }
}
