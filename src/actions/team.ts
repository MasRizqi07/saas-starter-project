"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import {
  canRemoveOrDemoteMember,
  checkSeatQuota,
  type WorkspaceRoleType,
} from "@/lib/dal/rbac";
import { recordWorkspaceEvent } from "@/lib/projections/workspace-metrics";
import type { ActionResult } from "@/actions/workspaces";

const inviteSchema = z.object({
  email: z.string().trim().email("Enter a valid member email").toLowerCase(),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
});

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function inviteMemberAction(input: {
  email: string;
  role: "ADMIN" | "MEMBER" | "VIEWER";
}): Promise<ActionResult<{ invitePath: string; id: string }>> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid invite details." };
  }

  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    const existingMember = await prisma.workspaceMembership.findFirst({
      where: {
        workspaceId: ctx.workspace.id,
        user: { email: parsed.data.email },
      },
    });
    if (existingMember) {
      return { ok: false, error: "That user is already a member of this workspace." };
    }

    const [memberCount, pendingInviteCount, subscription] = await Promise.all([
      prisma.workspaceMembership.count({ where: { workspaceId: ctx.workspace.id } }),
      prisma.workspaceInvitation.count({
        where: {
          workspaceId: ctx.workspace.id,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
      prisma.subscription.findUnique({ where: { workspaceId: ctx.workspace.id } }),
    ]);

    const seatQuota = checkSeatQuota({
      planTier: ctx.workspace.planTier,
      currentMemberCount: memberCount,
      pendingInviteCount,
      customLimit: subscription?.seatLimit,
    });

    if (!seatQuota.allowed) {
      return {
        ok: false,
        error: `Seat limit reached (${seatQuota.used}/${seatQuota.limit}). Revoke a pending invite or upgrade your workspace plan.`,
      };
    }

    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await prisma.$transaction(async (tx) => {
      const created = await tx.workspaceInvitation.create({
        data: {
          workspaceId: ctx.workspace.id,
          email: parsed.data.email,
          role: parsed.data.role,
          tokenHash,
          expiresAt,
          invitedById: ctx.user.id,
        },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "member",
        entityId: created.id,
        eventType: "member.invited",
        summary: `Invited ${parsed.data.email} as ${parsed.data.role}`,
      });

      return created;
    });

    revalidatePath("/dashboard/team");
    return {
      ok: true,
      data: { id: invitation.id, invitePath: `/invite/${rawToken}` },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create invitation.",
    };
  }
}

export async function revokeInvitationAction(
  invitationId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    const existing = await prisma.workspaceInvitation.findFirst({
      where: { id: invitationId, workspaceId: ctx.workspace.id },
    });
    if (!existing) {
      return { ok: false, error: "Invitation not found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceInvitation.delete({ where: { id: existing.id } });
      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "member",
        entityId: existing.id,
        eventType: "member.invite_revoked",
        summary: `Revoked invitation for ${existing.email}`,
      });
    });

    revalidatePath("/dashboard/team");
    return { ok: true, data: { id: existing.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to revoke invitation.",
    };
  }
}

export async function updateMemberRoleAction(
  membershipId: string,
  nextRole: WorkspaceRoleType
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    const [target, ownerCount] = await Promise.all([
      prisma.workspaceMembership.findFirst({
        where: { id: membershipId, workspaceId: ctx.workspace.id },
        include: { user: { select: { email: true } } },
      }),
      prisma.workspaceMembership.count({
        where: { workspaceId: ctx.workspace.id, role: "OWNER" },
      }),
    ]);

    if (!target) {
      return { ok: false, error: "Member not found in this workspace." };
    }

    if (nextRole === "OWNER" && ctx.role !== "OWNER") {
      return { ok: false, error: "Only an owner can promote another member to Owner." };
    }

    const permission = canRemoveOrDemoteMember({
      actorRole: ctx.role,
      targetRole: target.role,
      ownerCount,
      isSelf: target.userId === ctx.user.id,
    });

    if (!permission.allowed) {
      return { ok: false, error: permission.reason ?? "Action not permitted." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceMembership.update({
        where: { id: target.id },
        data: { role: nextRole },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "member",
        entityId: target.id,
        eventType: "member.role_updated",
        summary: `Changed ${target.user.email} role to ${nextRole}`,
      });
    });

    revalidatePath("/dashboard/team");
    return { ok: true, data: { id: target.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update role.",
    };
  }
}

export async function removeMemberAction(
  membershipId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireWorkspaceContext("ADMIN");

    const [target, ownerCount] = await Promise.all([
      prisma.workspaceMembership.findFirst({
        where: { id: membershipId, workspaceId: ctx.workspace.id },
        include: { user: { select: { email: true } } },
      }),
      prisma.workspaceMembership.count({
        where: { workspaceId: ctx.workspace.id, role: "OWNER" },
      }),
    ]);

    if (!target) {
      return { ok: false, error: "Member not found in this workspace." };
    }

    const permission = canRemoveOrDemoteMember({
      actorRole: ctx.role,
      targetRole: target.role,
      ownerCount,
      isSelf: target.userId === ctx.user.id,
    });

    if (!permission.allowed) {
      return { ok: false, error: permission.reason ?? "Action not permitted." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceMembership.delete({ where: { id: target.id } });
      await recordWorkspaceEvent(tx, {
        workspaceId: ctx.workspace.id,
        actorId: ctx.user.id,
        entityType: "member",
        entityId: target.id,
        eventType: "member.removed",
        summary: `Removed ${target.user.email} from workspace`,
      });
    });

    revalidatePath("/dashboard/team");
    return { ok: true, data: { id: target.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to remove member.",
    };
  }
}

export async function acceptInvitationAction(
  rawToken: string
): Promise<ActionResult<{ workspaceSlug: string }>> {
  try {
    const ctx = await requireWorkspaceContext("VIEWER");
    const tokenHash = hashToken(rawToken);

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { tokenHash },
      include: { workspace: true },
    });

    if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) {
      return { ok: false, error: "This invitation is invalid or has expired." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceMembership.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: ctx.user.id,
          },
        },
        create: {
          workspaceId: invitation.workspaceId,
          userId: ctx.user.id,
          role: invitation.role,
        },
        update: {},
      });

      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });

      await recordWorkspaceEvent(tx, {
        workspaceId: invitation.workspaceId,
        actorId: ctx.user.id,
        entityType: "member",
        entityId: invitation.id,
        eventType: "member.joined",
        summary: `${ctx.user.email} joined the workspace as ${invitation.role}`,
      });
    });

    revalidatePath("/dashboard", "layout");
    return { ok: true, data: { workspaceSlug: invitation.workspace.slug } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to accept invitation.",
    };
  }
}
