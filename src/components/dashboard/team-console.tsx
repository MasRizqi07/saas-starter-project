"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import {
  inviteMemberAction,
  removeMemberAction,
  revokeInvitationAction,
  updateMemberRoleAction,
} from "@/actions/team";
import { formatShortDate, ROLE_META } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select-field";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";

type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

interface MemberRow {
  membershipId: string;
  userId: string;
  fullName: string | null;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
}

interface PendingInviteRow {
  id: string;
  email: string;
  role: WorkspaceRole;
  expiresAt: string;
}

interface TeamConsoleProps {
  currentUserId: string;
  currentRole: WorkspaceRole;
  members: MemberRow[];
  invitations: PendingInviteRow[];
  seatLimit: number;
  canManage: boolean;
}

export function TeamConsole({
  currentUserId,
  currentRole,
  members,
  invitations,
  seatLimit,
  canManage,
}: TeamConsoleProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MEMBER" | "VIEWER">("MEMBER");
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState("");

  const usedSeats = members.length + invitations.length;

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await inviteMemberAction({ email, role });
      if (!res.ok) {
        notify({ title: "Invite failed", description: res.error, tone: "error" });
        return;
      }
      const fullUrl = `${window.location.origin}${res.data.invitePath}`;
      setGeneratedInviteUrl(fullUrl);
      setEmail("");
      router.refresh();
      notify({
        title: "Invitation created",
        description: "Copy the invite link and share it with your teammate.",
        tone: "success",
      });
    });
  };

  const handleCopyLink = async () => {
    if (!generatedInviteUrl) return;
    await navigator.clipboard.writeText(generatedInviteUrl);
    notify({ title: "Invite link copied", tone: "success" });
  };

  const handleRoleChange = (membershipId: string, nextRole: WorkspaceRole) => {
    startTransition(async () => {
      const res = await updateMemberRoleAction(membershipId, nextRole);
      if (!res.ok) {
        notify({ title: "Role update failed", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Member role updated", tone: "success" });
    });
  };

  const handleRemoveMember = (membershipId: string) => {
    startTransition(async () => {
      const res = await removeMemberAction(membershipId);
      if (!res.ok) {
        notify({ title: "Removal blocked", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Member removed", tone: "success" });
    });
  };

  const handleRevokeInvite = (invitationId: string) => {
    startTransition(async () => {
      const res = await revokeInvitationAction(invitationId);
      if (!res.ok) {
        notify({ title: "Could not revoke invite", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Invitation revoked", tone: "success" });
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            Workspace Access · {usedSeats} / {seatLimit} seats used
          </p>
          <h1 className="page-title mt-1 font-semibold">Team & Roles</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Control workspace membership with server-enforced Owner, Admin, Member, and Viewer permissions.
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setGeneratedInviteUrl("");
              setInviteOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Invite member</span>
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
          <CardTitle>Active members ({members.length})</CardTitle>
          <CardDescription>
            At least one Owner must remain on the workspace at all times.
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <th className="px-5 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Joined</th>
                {canManage && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {members.map((member) => {
                const roleMeta = ROLE_META[member.role];
                const isSelf = member.userId === currentUserId;
                return (
                  <tr key={member.membershipId}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[var(--text-primary)]">
                        {member.fullName || member.email}{" "}
                        {isSelf && (
                          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">{member.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {canManage && (currentRole === "OWNER" || member.role !== "OWNER") ? (
                        <>
                          <label htmlFor={`role-${member.membershipId}`} className="sr-only">
                            Role for {member.email}
                          </label>
                          <Select
                            id={`role-${member.membershipId}`}
                            value={member.role}
                            disabled={isPending}
                            onChange={(e) =>
                              handleRoleChange(
                                member.membershipId,
                                e.target.value as WorkspaceRole
                              )
                            }
                            className="w-36"
                          >
                            {currentRole === "OWNER" && <option value="OWNER">Owner</option>}
                            <option value="ADMIN">Admin</option>
                            <option value="MEMBER">Member</option>
                            <option value="VIEWER">Viewer</option>
                          </Select>
                        </>
                      ) : (
                        <Badge variant={roleMeta.tone}>{roleMeta.label}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {formatShortDate(member.joinedAt)}
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isPending || (isSelf && member.role === "OWNER")}
                          aria-label={`Remove ${member.email}`}
                          onClick={() => handleRemoveMember(member.membershipId)}
                        >
                          <Trash2
                            className="h-4 w-4 text-[var(--status-danger)]"
                            aria-hidden="true"
                          />
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
          <CardTitle>Pending invitations ({invitations.length})</CardTitle>
          <CardDescription>
            Invitations expire automatically after 7 days.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {invitations.length === 0 ? (
            <p className="px-6 py-8 text-sm text-[var(--text-secondary)]">
              No pending invitations.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {invitations.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5"
                >
                  <div>
                    <p className="text-sm font-medium">{inv.email}</p>
                    <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {inv.role} · Expires {formatShortDate(inv.expiresAt)}
                    </p>
                  </div>
                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleRevokeInvite(inv.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite a workspace member</DialogTitle>
            <DialogDescription>
              Generate a one-time invitation link tied to your workspace seat quota.
            </DialogDescription>
          </DialogHeader>

          {generatedInviteUrl ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="generated-invite-url" className="block text-sm font-medium">
                  Shareable invite link
                </label>
                <div className="flex gap-2">
                  <Input id="generated-invite-url" value={generatedInviteUrl} readOnly />
                  <Button variant="outline" onClick={handleCopyLink} aria-label="Copy invite link">
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy</span>
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => setInviteOpen(false)}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleInvite} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="invite-email" className="block text-sm font-medium">
                  Teammate email
                </label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="invite-role" className="block text-sm font-medium">
                  Assigned role
                </label>
                <Select
                  id="invite-role"
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as "ADMIN" | "MEMBER" | "VIEWER")
                  }
                >
                  <option value="ADMIN">Admin (manage projects, clients, team, billing)</option>
                  <option value="MEMBER">Member (create & edit projects, clients, tasks)</option>
                  <option value="VIEWER">Viewer (read-only access)</option>
                </Select>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setInviteOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={isPending}>
                  Generate invite link
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
