import { requireWorkspaceContext } from "@/lib/dal/auth";
import { SettingsConsole } from "@/components/dashboard/settings-console";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const ctx = await requireWorkspaceContext("VIEWER");

  return (
    <SettingsConsole
      user={{
        email: ctx.user.email,
        fullName: ctx.user.fullName ?? "",
        timezone: ctx.user.timezone,
      }}
      workspace={{
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        billingEmail: ctx.workspace.billingEmail ?? "",
      }}
      role={ctx.role}
      canDeleteWorkspace={ctx.workspaces.length > 1}
    />
  );
}
