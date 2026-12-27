"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Tabs from "@radix-ui/react-tabs";
import { AlertCircle, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  deleteWorkspaceAction,
  updateProfileAction,
  updateWorkspaceAction,
} from "@/actions/workspaces";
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

interface SettingsConsoleProps {
  user: {
    email: string;
    fullName: string;
    timezone: string;
  };
  workspace: {
    name: string;
    slug: string;
    billingEmail: string;
  };
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
  canDeleteWorkspace: boolean;
}

interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: string;
}

const TIMEZONES = [
  "UTC",
  "Asia/Jakarta",
  "Asia/Singapore",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
];

export function SettingsConsole({
  user,
  workspace,
  role,
  canDeleteWorkspace,
}: SettingsConsoleProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  // Profile state
  const [fullName, setFullName] = useState(user.fullName);
  const [timezone, setTimezone] = useState(user.timezone || "UTC");

  // Workspace state
  const [wsName, setWsName] = useState(workspace.name);
  const [wsBillingEmail, setWsBillingEmail] = useState(workspace.billingEmail);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmDeleteName, setConfirmDeleteName] = useState("");

  // Password state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // MFA TOTP state
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");

  const canManageWorkspace = role === "OWNER" || role === "ADMIN";

  useEffect(() => {
    const loadFactors = async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.mfa.listFactors();
      if (data?.totp) {
        setFactors(
          data.totp.map((f) => ({
            id: f.id,
            friendly_name: f.friendly_name,
            status: f.status,
          }))
        );
      }
      setMfaLoading(false);
    };
    loadFactors();
  }, []);

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateProfileAction({ fullName, timezone });
      if (!res.ok) {
        notify({ title: "Profile update failed", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Profile updated", tone: "success" });
    });
  };

  const handleWorkspaceSave = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateWorkspaceAction({
        name: wsName,
        billingEmail: wsBillingEmail,
      });
      if (!res.ok) {
        notify({ title: "Workspace update failed", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Workspace settings saved", tone: "success" });
    });
  };

  const handleDeleteWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await deleteWorkspaceAction({ confirmName: confirmDeleteName });
      if (!res.ok) {
        notify({ title: "Delete blocked", description: res.error, tone: "error" });
        return;
      }
      setDeleteModalOpen(false);
      router.push("/dashboard");
      router.refresh();
      notify({ title: "Workspace deleted", tone: "success" });
    });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordBusy(false);

    if (error) {
      setPasswordError(error.message);
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    notify({ title: "Password updated", tone: "success" });
  };

  const handleStartMfaEnroll = async () => {
    setMfaBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Authenticator App",
    });
    setMfaBusy(false);

    if (error || !data) {
      notify({
        title: "MFA setup unavailable",
        description: error?.message || "Enable TOTP MFA in your Supabase Auth settings.",
        tone: "error",
      });
      return;
    }

    setEnrollData({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    });
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollData) return;
    setMfaBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollData.factorId,
      code: totpCode.trim(),
    });
    setMfaBusy(false);

    if (error) {
      notify({ title: "Verification failed", description: error.message, tone: "error" });
      return;
    }

    setFactors((prev) => [
      ...prev,
      { id: enrollData.factorId, friendly_name: "Authenticator App", status: "verified" },
    ]);
    setEnrollData(null);
    setTotpCode("");
    notify({ title: "Two-factor authentication enabled", tone: "success" });
  };

  const handleDisableMfa = async (factorId: string) => {
    setMfaBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    setMfaBusy(false);

    if (error) {
      notify({ title: "Could not remove factor", description: error.message, tone: "error" });
      return;
    }
    setFactors((prev) => prev.filter((f) => f.id !== factorId));
    notify({ title: "Authenticator removed", tone: "success" });
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const verifiedFactors = factors.filter((f) => f.status === "verified");

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-5">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
          Account & Workspace Controls
        </p>
        <h1 className="page-title mt-1 font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your profile, workspace identity, password, and two-factor authentication.
        </p>
      </div>

      <Tabs.Root defaultValue="profile" className="space-y-6">
        <Tabs.List
          aria-label="Settings sections"
          className="flex flex-wrap gap-2 border-b border-[var(--border-hairline)] pb-3"
        >
          {[
            { value: "profile", label: "Profile" },
            { value: "workspace", label: "Workspace" },
            { value: "security", label: "Security & MFA" },
          ].map((tab) => (
            <Tabs.Trigger
              key={tab.value}
              value={tab.value}
              className="min-h-10 rounded-[var(--radius-sm)] border border-transparent px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] data-[state=active]:border-[var(--border-hairline)] data-[state=active]:bg-[var(--bg-surface)] data-[state=active]:text-[var(--text-primary)]"
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="profile">
          <Card className="max-w-2xl">
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <CardTitle>Personal profile</CardTitle>
              <CardDescription>
                Displayed across project assignments and the workspace audit log.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleProfileSave} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="settings-fullname" className="block text-sm font-medium">
                    Full name
                  </label>
                  <Input
                    id="settings-fullname"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="settings-email" className="block text-sm font-medium">
                    Account email
                  </label>
                  <Input id="settings-email" value={user.email} disabled />
                  <p className="text-xs text-[var(--text-secondary)]">
                    Managed by your authentication provider.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="settings-timezone" className="block text-sm font-medium">
                    Timezone
                  </label>
                  <Select
                    id="settings-timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    {TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button type="submit" loading={isPending}>
                  Save profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </Tabs.Content>

        <Tabs.Content value="workspace" className="space-y-6">
          <Card className="max-w-2xl">
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <CardTitle>Workspace identity</CardTitle>
              <CardDescription>
                Slug: <span className="font-mono-tabular">{workspace.slug}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleWorkspaceSave} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="settings-ws-name" className="block text-sm font-medium">
                    Workspace name
                  </label>
                  <Input
                    id="settings-ws-name"
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    disabled={!canManageWorkspace}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="settings-ws-email" className="block text-sm font-medium">
                    Billing contact email
                  </label>
                  <Input
                    id="settings-ws-email"
                    type="email"
                    value={wsBillingEmail}
                    onChange={(e) => setWsBillingEmail(e.target.value)}
                    disabled={!canManageWorkspace}
                    placeholder="billing@company.com"
                  />
                </div>
                {canManageWorkspace ? (
                  <Button type="submit" loading={isPending}>
                    Save workspace
                  </Button>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Contact a workspace Owner or Admin to modify workspace details.
                  </p>
                )}
              </form>
            </CardContent>
          </Card>

          {role === "OWNER" && (
            <Card className="max-w-2xl border-[var(--status-danger)]/40">
              <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
                <CardTitle className="text-[var(--status-danger)]">Danger zone</CardTitle>
                <CardDescription>
                  Permanently deletes this workspace and all its clients, projects, tasks, and
                  event records.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5">
                <Button
                  variant="destructive"
                  disabled={!canDeleteWorkspace}
                  onClick={() => {
                    setConfirmDeleteName("");
                    setDeleteModalOpen(true);
                  }}
                >
                  Delete workspace
                </Button>
                {!canDeleteWorkspace && (
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    Create a second workspace before deleting your only workspace.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </Tabs.Content>

        <Tabs.Content value="security" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <CardTitle>Change password</CardTitle>
              <CardDescription>
                Update the password for your Supabase account.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="sec-new-pw" className="block text-sm font-medium">
                    New password
                  </label>
                  <Input
                    id="sec-new-pw"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="sec-confirm-pw" className="block text-sm font-medium">
                    Confirm new password
                  </label>
                  <Input
                    id="sec-confirm-pw"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                {passwordError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger)]/40 bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{passwordError}</span>
                  </div>
                )}
                <Button type="submit" loading={passwordBusy}>
                  Update password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Two-factor authentication</CardTitle>
                <Badge variant={verifiedFactors.length > 0 ? "success" : "neutral"}>
                  {verifiedFactors.length > 0 ? "Enabled" : "Not enabled"}
                </Badge>
              </div>
              <CardDescription>
                Protect your workspace account with a TOTP authenticator app.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              {mfaLoading ? (
                <p className="text-sm text-[var(--text-secondary)]">Checking MFA status...</p>
              ) : enrollData ? (
                <form onSubmit={handleVerifyMfa} className="space-y-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Scan this QR code in your authenticator app or enter the manual secret key,
                    then submit the 6-digit code.
                  </p>
                  <div className="inline-block rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={enrollData.qrCode}
                      alt="Authenticator QR code"
                      width={168}
                      height={168}
                    />
                  </div>
                  <p className="break-all font-mono-tabular text-xs text-[var(--text-secondary)]">
                    Secret: {enrollData.secret}
                  </p>
                  <div className="space-y-1.5">
                    <label htmlFor="mfa-code" className="block text-sm font-medium">
                      6-digit verification code
                    </label>
                    <Input
                      id="mfa-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="123456"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setEnrollData(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={mfaBusy}>
                      Verify and enable
                    </Button>
                  </div>
                </form>
              ) : verifiedFactors.length > 0 ? (
                <ul className="space-y-3">
                  {verifiedFactors.map((factor) => (
                    <li
                      key={factor.id}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] p-3"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck
                          className="h-4 w-4 text-[var(--status-success)]"
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium">
                          {factor.friendly_name || "Authenticator App"}
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        loading={mfaBusy}
                        onClick={() => handleDisableMfa(factor.id)}
                      >
                        Disable
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Button variant="outline" loading={mfaBusy} onClick={handleStartMfaEnroll}>
                  Set up authenticator app
                </Button>
              )}

              <div className="border-t border-[var(--border-hairline)] pt-4">
                <Button variant="destructive" onClick={handleSignOut}>
                  Sign out of this session
                </Button>
              </div>
            </CardContent>
          </Card>
        </Tabs.Content>
      </Tabs.Root>

      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm workspace deletion</DialogTitle>
            <DialogDescription>
              Type <strong>{workspace.name}</strong> below to permanently delete this workspace.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleDeleteWorkspace} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="confirm-ws-delete" className="block text-sm font-medium">
                Workspace name confirmation
              </label>
              <Input
                id="confirm-ws-delete"
                value={confirmDeleteName}
                onChange={(e) => setConfirmDeleteName(e.target.value)}
                placeholder={workspace.name}
                required
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={isPending}
                disabled={confirmDeleteName.trim() !== workspace.name}
              >
                Permanently delete
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
