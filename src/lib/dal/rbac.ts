import { PLANS, type PlanTierId } from "@/config/brand";

export type WorkspaceRoleType = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

const ROLE_WEIGHT: Record<WorkspaceRoleType, number> = {
  VIEWER: 10,
  MEMBER: 20,
  ADMIN: 30,
  OWNER: 40,
};

export function hasMinimumRole(
  actualRole: WorkspaceRoleType,
  requiredRole: WorkspaceRoleType
): boolean {
  return ROLE_WEIGHT[actualRole] >= ROLE_WEIGHT[requiredRole];
}

export function canWriteOperations(role: WorkspaceRoleType): boolean {
  return hasMinimumRole(role, "MEMBER");
}

export function canManageWorkspace(role: WorkspaceRoleType): boolean {
  return hasMinimumRole(role, "ADMIN");
}

export function canManageBilling(role: WorkspaceRoleType): boolean {
  return hasMinimumRole(role, "ADMIN");
}

export function canRemoveOrDemoteMember(params: {
  actorRole: WorkspaceRoleType;
  targetRole: WorkspaceRoleType;
  ownerCount: number;
  isSelf: boolean;
}): { allowed: boolean; reason?: string } {
  if (!hasMinimumRole(params.actorRole, "ADMIN")) {
    return { allowed: false, reason: "Only workspace owners or admins can manage members." };
  }

  if (params.targetRole === "OWNER" && params.actorRole !== "OWNER") {
    return { allowed: false, reason: "Only an owner can modify another owner." };
  }

  if (params.targetRole === "OWNER" && params.ownerCount <= 1) {
    return { allowed: false, reason: "Workspace must retain at least one owner." };
  }

  if (params.isSelf && params.targetRole === "OWNER" && params.ownerCount <= 1) {
    return { allowed: false, reason: "Transfer ownership before leaving this workspace." };
  }

  return { allowed: true };
}

export function checkProjectQuota(params: {
  planTier: PlanTierId;
  activeProjectCount: number;
  customLimit?: number | null;
}): { allowed: boolean; limit: number; remaining: number } {
  const limit = params.customLimit ?? PLANS[params.planTier].projectLimit;
  const remaining = Math.max(0, limit - params.activeProjectCount);
  return {
    allowed: params.activeProjectCount < limit,
    limit,
    remaining,
  };
}

export function checkSeatQuota(params: {
  planTier: PlanTierId;
  currentMemberCount: number;
  pendingInviteCount: number;
  customLimit?: number | null;
}): { allowed: boolean; limit: number; used: number } {
  const limit = params.customLimit ?? PLANS[params.planTier].seatLimit;
  const used = params.currentMemberCount + params.pendingInviteCount;
  return {
    allowed: used < limit,
    limit,
    used,
  };
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) on CSV export.
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
