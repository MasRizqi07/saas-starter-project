import { describe, expect, it } from "vitest";
import {
  canManageBilling,
  canManageWorkspace,
  canRemoveOrDemoteMember,
  canWriteOperations,
  checkProjectQuota,
  checkSeatQuota,
  hasMinimumRole,
  sanitizeCsvCell,
} from "@/lib/dal/rbac";

describe("Workspace RBAC & Quotas", () => {
  it("enforces role hierarchy strictly", () => {
    expect(hasMinimumRole("OWNER", "ADMIN")).toBe(true);
    expect(hasMinimumRole("ADMIN", "MEMBER")).toBe(true);
    expect(hasMinimumRole("MEMBER", "ADMIN")).toBe(false);
    expect(hasMinimumRole("VIEWER", "MEMBER")).toBe(false);

    expect(canWriteOperations("MEMBER")).toBe(true);
    expect(canWriteOperations("VIEWER")).toBe(false);
    expect(canManageWorkspace("ADMIN")).toBe(true);
    expect(canManageWorkspace("MEMBER")).toBe(false);
    expect(canManageBilling("OWNER")).toBe(true);
    expect(canManageBilling("MEMBER")).toBe(false);
  });

  it("blocks removing or demoting the last workspace owner", () => {
    const res = canRemoveOrDemoteMember({
      actorRole: "OWNER",
      targetRole: "OWNER",
      ownerCount: 1,
      isSelf: true,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("at least one owner");
  });

  it("blocks admins from modifying an owner", () => {
    const res = canRemoveOrDemoteMember({
      actorRole: "ADMIN",
      targetRole: "OWNER",
      ownerCount: 2,
      isSelf: false,
    });
    expect(res.allowed).toBe(false);
  });

  it("allows owner to demote another owner when multiple owners exist", () => {
    const res = canRemoveOrDemoteMember({
      actorRole: "OWNER",
      targetRole: "OWNER",
      ownerCount: 2,
      isSelf: false,
    });
    expect(res.allowed).toBe(true);
  });

  it("enforces active project and seat plan quotas", () => {
    expect(
      checkProjectQuota({ planTier: "FREE", activeProjectCount: 2 })
    ).toEqual({ allowed: true, limit: 3, remaining: 1 });

    expect(
      checkProjectQuota({ planTier: "FREE", activeProjectCount: 3 })
    ).toEqual({ allowed: false, limit: 3, remaining: 0 });

    expect(
      checkSeatQuota({
        planTier: "FREE",
        currentMemberCount: 1,
        pendingInviteCount: 1,
      })
    ).toEqual({ allowed: false, limit: 2, used: 2 });
  });

  it("neutralizes CSV formula injection prefixes", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell(`Project "Alpha"`)).toBe(`"Project ""Alpha"""`);
  });
});
