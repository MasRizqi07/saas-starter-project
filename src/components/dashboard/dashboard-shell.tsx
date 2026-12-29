"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Activity,
  Bell,
  Briefcase,
  Building2,
  Check,
  ChevronsUpDown,
  CreditCard,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import {
  createWorkspaceAction,
  switchActiveWorkspaceAction,
} from "@/actions/workspaces";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";

interface ShellWorkspace {
  id: string;
  name: string;
  slug: string;
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
  planTier: "FREE" | "PRO" | "SCALE";
}

interface ShellEvent {
  id: string;
  summary: string;
  entityType: string;
  createdAt: string;
}

interface DashboardShellProps {
  user: {
    id: string;
    email: string;
    fullName: string | null;
  };
  activeWorkspace: ShellWorkspace;
  workspaces: ShellWorkspace[];
  recentEvents: ShellEvent[];
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    label: "Operations",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
      { label: "Projects", href: "/dashboard/projects", icon: FolderKanban, exact: false },
      { label: "Clients", href: "/dashboard/clients", icon: Briefcase, exact: false },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "Team", href: "/dashboard/team", icon: Users, exact: false },
      { label: "Activity", href: "/dashboard/activity", icon: Activity, exact: false },
      { label: "Billing", href: "/dashboard/billing", icon: CreditCard, exact: false },
      { label: "Settings", href: "/dashboard/settings", icon: Settings, exact: false },
    ],
  },
] as const;

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/projects/")) return "Project Detail";
  if (pathname.startsWith("/dashboard/projects")) return "Projects";
  if (pathname.startsWith("/dashboard/clients")) return "Clients";
  if (pathname.startsWith("/dashboard/team")) return "Team & Roles";
  if (pathname.startsWith("/dashboard/activity")) return "Activity Ledger";
  if (pathname.startsWith("/dashboard/billing")) return "Billing & Plans";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  return "Workspace";
}

export function DashboardShell({
  user,
  activeWorkspace,
  workspaces,
  recentEvents,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [isPending, startTransition] = useTransition();

  const initials = (user.fullName || user.email).slice(0, 2).toUpperCase();
  const pageTitle = getBreadcrumbLabel(pathname);

  const handleSwitchWorkspace = (slug: string) => {
    if (slug === activeWorkspace.slug) return;
    startTransition(async () => {
      const res = await switchActiveWorkspaceAction(slug);
      if (!res.ok) {
        notify({ title: "Workspace switch failed", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Switched workspace", tone: "success" });
    });
  };

  const handleCreateWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createWorkspaceAction({ name: newWorkspaceName });
      if (!res.ok) {
        notify({ title: "Could not create workspace", description: res.error, tone: "error" });
        return;
      }
      setNewWorkspaceName("");
      setCreateOpen(false);
      router.refresh();
      notify({ title: "Workspace created", description: "Switched to your new workspace.", tone: "success" });
    });
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const renderNavLinks = (isCollapsed: boolean, closeMobile?: () => void) => (
    <nav aria-label="Workspace navigation" className="flex-1 space-y-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {!isCollapsed && (
            <p className="mb-2 px-3 font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              {group.label}
            </p>
          )}
          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={closeMobile}
                    aria-current={active ? "page" : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    title={isCollapsed ? item.label : undefined}
                    className={cn(
                      "relative flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm transition-colors duration-150",
                      isCollapsed && "justify-center px-0",
                      active
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                        : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-[var(--accent-primary)]"
                      />
                    )}
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const renderWorkspaceSwitcher = (isCollapsed: boolean) => (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Switch workspace, current ${activeWorkspace.name}`}
          className={cn(
            "flex min-h-11 w-full items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-left transition-colors hover:border-[var(--border-strong)]",
            isCollapsed && "justify-center px-0"
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-primary)] font-mono-tabular text-xs font-semibold text-[var(--accent-foreground)]"
          >
            {activeWorkspace.name.slice(0, 2).toUpperCase()}
          </span>
          {!isCollapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                  {activeWorkspace.name}
                </span>
                <span className="block font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {activeWorkspace.planTier} · {activeWorkspace.role}
                </span>
              </span>
              <ChevronsUpDown
                className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </>
          )}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 w-64 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)] shadow-[var(--shadow-overlay)]"
        >
          <DropdownMenu.Label className="px-2.5 py-1.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Your workspaces
          </DropdownMenu.Label>
          {workspaces.map((ws) => (
            <DropdownMenu.Item
              key={ws.id}
              onSelect={() => handleSwitchWorkspace(ws.slug)}
              className="flex min-h-10 items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm outline-none hover:bg-[var(--bg-subtle)] focus:bg-[var(--bg-subtle)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Building2 className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="truncate font-medium">{ws.name}</span>
              </span>
              {ws.id === activeWorkspace.id && (
                <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              )}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--border-hairline)]" />
          <DropdownMenu.Item
            onSelect={() => setCreateOpen(true)}
            className="flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm font-medium text-[var(--accent-primary)] outline-none hover:bg-[var(--accent-soft)] focus:bg-[var(--accent-soft)]"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create workspace</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col overflow-hidden border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-[width] duration-200 md:flex",
          collapsed ? "w-[74px]" : "w-[252px]"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-hairline)] px-3">
          {!collapsed && (
            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-1 text-[var(--text-primary)]"
            >
              <span className="font-display text-lg font-semibold tracking-tight">
                {BRAND.name}
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
            className={cn(
              "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              collapsed && "mx-auto"
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="p-3">{renderWorkspaceSwitcher(collapsed)}</div>

        <div className="flex flex-1 flex-col overflow-y-auto px-3 py-2">
          {renderNavLinks(collapsed)}
        </div>

        <div className="border-t border-[var(--border-hairline)] p-3">
          <button
            type="button"
            onClick={handleSignOut}
            aria-label={collapsed ? "Sign out" : undefined}
            title={collapsed ? "Sign out" : undefined}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              collapsed && "justify-center px-0"
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main viewport column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="md:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm" aria-label="Open navigation menu">
                    <Menu className="h-4 w-4" aria-hidden="true" />
                    <span>Menu</span>
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" title={BRAND.name}>
                  <div className="flex h-full flex-col gap-5">
                    {renderWorkspaceSwitcher(false)}
                    {renderNavLinks(false, () => setMobileOpen(false))}
                    <div className="border-t border-[var(--border-hairline)] pt-3">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            <div className="min-w-0">
              <p className="hidden font-mono-tabular text-[11px] text-[var(--text-secondary)] sm:block">
                {activeWorkspace.name} / {pageTitle}
              </p>
              <p className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                {pageTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            {/* Live notifications popover backed by WorkspaceEvent */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Open recent workspace activity"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-[min(90vw,340px)] rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)] shadow-[var(--shadow-overlay)]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Recent Activity
                    </span>
                    <Link
                      href="/dashboard/activity"
                      className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  {recentEvents.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                      No workspace events recorded yet.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
                      {recentEvents.map((ev) => (
                        <li key={ev.id} className="py-2.5">
                          <p className="text-xs font-medium text-[var(--text-primary)]">
                            {ev.summary}
                          </p>
                          <p className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                            {ev.entityType} · {formatDateTime(ev.createdAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            {/* User account menu */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Open account menu"
                  className="flex min-h-11 items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] font-mono-tabular text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {initials}
                  </span>
                  <span className="hidden max-w-[140px] truncate text-sm font-medium sm:block">
                    {user.fullName || user.email}
                  </span>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-56 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)] shadow-[var(--shadow-overlay)]"
                >
                  <div className="border-b border-[var(--border-hairline)] px-2.5 py-2">
                    <p className="truncate text-sm font-semibold">
                      {user.fullName || "Workspace User"}
                    </p>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {user.email}
                    </p>
                    <Badge variant="accent" className="mt-1.5">
                      {activeWorkspace.role}
                    </Badge>
                  </div>
                  <DropdownMenu.Item asChild>
                    <Link
                      href="/dashboard/settings"
                      className="mt-1 flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm outline-none hover:bg-[var(--bg-subtle)] focus:bg-[var(--bg-subtle)]"
                    >
                      <Settings className="h-4 w-4" aria-hidden="true" />
                      <span>Account settings</span>
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={handleSignOut}
                    className="flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm text-[var(--status-danger)] outline-none hover:bg-[var(--status-danger-bg)] focus:bg-[var(--status-danger-bg)]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>

      {/* Create Workspace Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new workspace</DialogTitle>
            <DialogDescription>
              Each workspace isolates its own clients, projects, team roles, and billing plan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWorkspace} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="workspace-name-input" className="block text-sm font-medium">
                Workspace name
              </label>
              <Input
                id="workspace-name-input"
                placeholder="e.g. Northwind Studio"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                minLength={2}
                maxLength={60}
                required
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Create workspace
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
