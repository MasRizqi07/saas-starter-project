import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StatePanel } from "@/components/ui/state-panel";

export const metadata = {
  title: "Activity Ledger",
};

const ENTITY_FILTERS = [
  { key: "all", label: "All" },
  { key: "project", label: "Projects" },
  { key: "task", label: "Deliverables" },
  { key: "client", label: "Clients" },
  { key: "member", label: "Team" },
  { key: "billing", label: "Billing" },
  { key: "workspace", label: "Workspace" },
] as const;

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const activeType = ENTITY_FILTERS.some((f) => f.key === type) ? type! : "all";
  const ctx = await requireWorkspaceContext("VIEWER");

  const events = await prisma.workspaceEvent.findMany({
    where: {
      workspaceId: ctx.workspace.id,
      ...(activeType !== "all" ? { entityType: activeType } : {}),
    },
    include: {
      actor: { select: { fullName: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-5">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
          CQRS Event Stream
        </p>
        <h1 className="page-title mt-1 font-semibold">Activity & Audit Ledger</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Append-only log of workspace mutations that drive real-time metric projections.
        </p>
      </div>

      <nav aria-label="Filter activity by entity type" className="flex flex-wrap gap-2">
        {ENTITY_FILTERS.map((filter) => {
          const isSelected = activeType === filter.key;
          return (
            <Link
              key={filter.key}
              href={
                filter.key === "all"
                  ? "/dashboard/activity"
                  : `/dashboard/activity?type=${filter.key}`
              }
              aria-current={isSelected ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-[var(--radius-sm)] border px-3.5 text-xs font-medium transition-colors ${
                isSelected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-foreground)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>

      {events.length === 0 ? (
        <StatePanel
          variant={activeType === "all" ? "empty" : "filtered"}
          title={
            activeType === "all"
              ? "No activity recorded yet"
              : `No ${activeType} events found`
          }
          description="Workspace actions such as creating projects, completing deliverables, or updating billing appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-5 py-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="whitespace-nowrap px-5 py-3 font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {formatDateTime(ev.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">{ev.entityType}</Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      {ev.summary}
                      <span className="ml-2 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                        {ev.eventType}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-[var(--text-secondary)]">
                      {ev.actor?.fullName || ev.actor?.email || "System"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
