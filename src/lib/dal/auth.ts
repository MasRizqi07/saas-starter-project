import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { PLANS } from "@/config/brand";
import { hasMinimumRole, type WorkspaceRoleType } from "@/lib/dal/rbac";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";

export const ACTIVE_WORKSPACE_COOKIE = "ledgerops_workspace";

function slugifyWorkspace(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "workspace"}-${suffix}`;
}

export async function getCurrentAuthUser(): Promise<SupabaseAuthUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export async function requireAuthUser(): Promise<SupabaseAuthUser> {
  const user = await getCurrentAuthUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function ensureUserAndDefaultWorkspace(authUser: SupabaseAuthUser) {
  const email = authUser.email;
  if (!email) {
    throw new Error("Authenticated user is missing an email address.");
  }

  const displayName =
    (typeof authUser.user_metadata?.full_name === "string" &&
      authUser.user_metadata.full_name.trim()) ||
    (typeof authUser.user_metadata?.name === "string" &&
      authUser.user_metadata.name.trim()) ||
    email.split("@")[0];

  const user = await prisma.user.upsert({
    where: { id: authUser.id },
    update: { email },
    create: {
      id: authUser.id,
      email,
      fullName: displayName,
      avatarUrl:
        typeof authUser.user_metadata?.avatar_url === "string"
          ? authUser.user_metadata.avatar_url
          : null,
    },
  });

  const existingMemberships = await prisma.workspaceMembership.findMany({
    where: { userId: user.id },
    include: { workspace: true },
    orderBy: { joinedAt: "asc" },
  });

  if (existingMemberships.length > 0) {
    return { user, memberships: existingMemberships };
  }

  const workspaceName = `${displayName}'s Studio`;
  const created = await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: workspaceName,
        slug: slugifyWorkspace(displayName),
        planTier: "FREE",
        billingEmail: email,
        memberships: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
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
          create: {
            activeProjectsCount: 0,
            atRiskProjectsCount: 0,
            openTasksCount: 0,
            completedTasks7dCount: 0,
            activeClientsCount: 0,
            totalBudgetCents: 0,
          },
        },
        events: {
          create: {
            actorId: user.id,
            entityType: "workspace",
            entityId: "initial",
            eventType: "workspace.created",
            summary: `Created workspace ${workspaceName}`,
          },
        },
      },
    });

    const membership = await tx.workspaceMembership.findUniqueOrThrow({
      where: {
        workspaceId_userId: { workspaceId: workspace.id, userId: user.id },
      },
      include: { workspace: true },
    });

    return membership;
  });

  return { user, memberships: [created] };
}

export interface WorkspaceContext {
  authUser: SupabaseAuthUser;
  user: {
    id: string;
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
    timezone: string;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    planTier: "FREE" | "PRO" | "SCALE";
    billingEmail: string | null;
  };
  role: WorkspaceRoleType;
  workspaces: Array<{
    id: string;
    name: string;
    slug: string;
    role: WorkspaceRoleType;
    planTier: "FREE" | "PRO" | "SCALE";
  }>;
}

export async function requireWorkspaceContext(
  minRole: WorkspaceRoleType = "VIEWER"
): Promise<WorkspaceContext> {
  const authUser = await requireAuthUser();
  const { user, memberships } = await ensureUserAndDefaultWorkspace(authUser);

  const cookieStore = await cookies();
  const requestedSlug = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;

  const activeMembership =
    memberships.find((m) => m.workspace.slug === requestedSlug) ??
    memberships[0];

  if (!activeMembership) {
    throw new Error("No workspace membership found for authenticated user.");
  }

  if (!hasMinimumRole(activeMembership.role, minRole)) {
    throw new Error(`Insufficient workspace permissions: requires ${minRole}.`);
  }

  return {
    authUser,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone,
    },
    workspace: {
      id: activeMembership.workspace.id,
      name: activeMembership.workspace.name,
      slug: activeMembership.workspace.slug,
      planTier: activeMembership.workspace.planTier,
      billingEmail: activeMembership.workspace.billingEmail,
    },
    role: activeMembership.role,
    workspaces: memberships.map((m) => ({
      id: m.workspace.id,
      name: m.workspace.name,
      slug: m.workspace.slug,
      role: m.role,
      planTier: m.workspace.planTier,
    })),
  };
}
