import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { PLANS } from "@/config/brand";
import {
  formatCurrencyCents,
  formatDateTime,
  formatShortDate,
  PROJECT_STATUS_META,
} from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";

export const metadata = {
  title: "Overview",
};

export default async function DashboardOverviewPage() {
  const ctx = await requireWorkspaceContext("VIEWER");

  const [projection, subscription, attentionProjects, recentEvents] = await Promise.all([
    prisma.workspaceMetricsProjection.findUnique({
      where: { workspaceId: ctx.workspace.id },
    }),
    prisma.subscription.findUnique({
      where: { workspaceId: ctx.workspace.id },
    }),
    prisma.project.findMany({
      where: {
        workspaceId: ctx.workspace.id,
        status: { notIn: ["ARCHIVED", "COMPLETED"] },
      },
      include: {
        client: { select: { name: true } },
        healthProjection: true,
      },
      orderBy: [{ status: "desc" }, { dueDate: "asc" }, { updatedAt: "desc" }],
      take: 6,
    }),
    prisma.workspaceEvent.findMany({
      where: { workspaceId: ctx.workspace.id },
      include: { actor: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const metrics = projection ?? {
    activeProjectsCount: 0,
    atRiskProjectsCount: 0,
    openTasksCount: 0,
    completedTasks7dCount: 0,
    activeClientsCount: 0,
    totalBudgetCents: 0,
  };

  const projectLimit = subscription?.projectLimit ?? PLANS[ctx.workspace.planTier].projectLimit;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            Workspace Overview
          </p>
          <h1 className="page-title mt-1 font-semibold">
            {ctx.workspace.name}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Projected operational summary for {ctx.user.fullName || ctx.user.email}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" asChild>
            <Link href="/dashboard/clients">Add client</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/projects">Open projects ledger</Link>
          </Button>
        </div>
      </div>

      {/* Operational summary strip: real projected values only, zero invented deltas */}
      <dl className="grid grid-cols-2 gap-px border border-[var(--border-hairline)] bg-[var(--border-hairline)] lg:grid-cols-4">
        <div className="bg-[var(--bg-surface)] p-5">
          <dt className="text-xs font-medium text-[var(--text-secondary)]">
            Active projects
          </dt>
          <dd className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
              {metrics.activeProjectsCount}
            </span>
            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              / {projectLimit} plan limit
            </span>
          </dd>
        </div>

        <div className="bg-[var(--bg-surface)] p-5">
          <dt className="text-xs font-medium text-[var(--text-secondary)]">
            At-risk projects
          </dt>
          <dd className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
              {metrics.atRiskProjectsCount}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              {metrics.atRiskProjectsCount > 0 ? "Needs review" : "All on track"}
            </span>
          </dd>
        </div>

        <div className="bg-[var(--bg-surface)] p-5">
          <dt className="text-xs font-medium text-[var(--text-secondary)]">
            Open deliverables
          </dt>
          <dd className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
              {metrics.openTasksCount}
            </span>
            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {metrics.completedTasks7dCount} done (7d)
            </span>
          </dd>
        </div>

        <div className="bg-[var(--bg-surface)] p-5">
          <dt className="text-xs font-medium text-[var(--text-secondary)]">
            Active scope budget
          </dt>
          <dd className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono-tabular text-2xl font-semibold text-[var(--text-primary)]">
              {formatCurrencyCents(metrics.totalBudgetCents)}
            </span>
            <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
              {metrics.activeClientsCount} clients
            </span>
          </dd>
        </div>
      </dl>

      {/* Primary decision layout: Active scope ledger (2/3) + Live activity & shortcuts (1/3) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <CardTitle>Active & at-risk projects</CardTitle>
                <CardDescription>
                  Ordered by risk status and upcoming target dates.
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard/projects">Manage all</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {attentionProjects.length === 0 ? (
                <div className="p-6">
                  <StatePanel
                    variant="empty"
                    title="No active projects yet"
                    description="Create your first client project to start tracking deliverables, due dates, and workspace progress."
                    action={
                      <Button asChild>
                        <Link href="/dashboard/projects">Create first project</Link>
                      </Button>
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                        <th className="px-5 py-3">Project</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Progress</th>
                        <th className="px-4 py-3">Due</th>
                        <th className="px-5 py-3 text-right">Budget</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {attentionProjects.map((project) => {
                        const statusMeta = PROJECT_STATUS_META[project.status];
                        const pct = project.healthProjection?.completionPct ?? 0;
                        const done = project.healthProjection?.doneTasks ?? 0;
                        const total = project.healthProjection?.totalTasks ?? 0;

                        return (
                          <tr
                            key={project.id}
                            className="transition-colors hover:bg-[var(--bg-subtle)]/60"
                          >
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/dashboard/projects/${project.id}`}
                                className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline"
                              >
                                <span className="mr-2 font-mono-tabular text-xs text-[var(--text-secondary)]">
                                  {project.code}
                                </span>
                                {project.name}
                              </Link>
                              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                {project.client?.name ?? "Internal scope"}
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                                  <div
                                    className="h-full bg-[var(--accent-primary)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                                  {done}/{total}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                              {formatShortDate(project.dueDate)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono-tabular text-xs font-medium text-[var(--text-primary)]">
                              {formatCurrencyCents(project.budgetCents, project.currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <CardTitle>Workspace actions</CardTitle>
              <CardDescription>Jump straight into active workflows.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-4">
              <Button variant="outline" className="w-full justify-between" asChild>
                <Link href="/dashboard/projects">
                  <span>Open projects ledger</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {metrics.activeProjectsCount}/{projectLimit}
                  </span>
                </Link>
              </Button>
              <Button variant="outline" className="w-full justify-between" asChild>
                <Link href="/dashboard/team">
                  <span>Manage team & invites</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {ctx.role}
                  </span>
                </Link>
              </Button>
              <Button variant="outline" className="w-full justify-between" asChild>
                <Link href="/dashboard/billing">
                  <span>Billing & plan quota</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {ctx.workspace.planTier}
                  </span>
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <CardTitle>Live activity log</CardTitle>
                <CardDescription>Recorded from workspace writes.</CardDescription>
              </div>
              <Link
                href="/dashboard/activity"
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Full log
              </Link>
            </CardHeader>
            <CardContent className="pt-4">
              {recentEvents.length === 0 ? (
                <p className="py-4 text-sm text-[var(--text-secondary)]">
                  No workspace events recorded yet. Creating a client or project appends entries
                  here automatically.
                </p>
              ) : (
                <ol className="space-y-3.5">
                  {recentEvents.map((event) => (
                    <li
                      key={event.id}
                      className="border-l-2 border-[var(--border-hairline)] pl-3"
                    >
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {event.summary}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {event.actor?.fullName || event.actor?.email || "System"} ·{" "}
                        {formatDateTime(event.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
