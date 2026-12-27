"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SampleRow {
  code: string;
  name: string;
  client: string;
  status: "ACTIVE" | "AT_RISK" | "PLANNING";
  due: string;
  budget: string;
  done: boolean;
}

const INITIAL_ROWS: SampleRow[] = [
  {
    code: "PRJ-014",
    name: "Q2 ERP Data Migration",
    client: "Sample Client A",
    status: "ACTIVE",
    due: "May 18",
    budget: "$14,500",
    done: false,
  },
  {
    code: "PRJ-015",
    name: "Checkout API Audit",
    client: "Sample Client B",
    status: "AT_RISK",
    due: "May 09",
    budget: "$8,200",
    done: false,
  },
  {
    code: "PRJ-016",
    name: "Portal Design Spec",
    client: "Sample Client C",
    status: "PLANNING",
    due: "Jun 02",
    budget: "$6,400",
    done: true,
  },
];

type FilterTab = "ALL" | "ACTIVE" | "AT_RISK";

export function InteractiveLedgerPreview() {
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [rows, setRows] = useState<SampleRow[]>(INITIAL_ROWS);

  const visibleRows = rows.filter((row) =>
    filter === "ALL" ? true : row.status === filter
  );

  const completedCount = rows.filter((r) => r.done).length;

  const toggleRow = (code: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.code === code ? { ...row, done: !row.done } : row
      )
    );
  };

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
        <div>
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            Interactive sample preview
          </p>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Operations Ledger
          </p>
        </div>

        <div role="tablist" aria-label="Filter sample projects" className="flex items-center gap-1">
          {(["ALL", "ACTIVE", "AT_RISK"] as const).map((tab) => {
            const selected = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(tab)}
                className={cn(
                  "min-h-9 rounded-[var(--radius-sm)] px-2.5 text-xs font-medium transition-colors",
                  selected
                    ? "bg-[var(--accent-primary)] text-[var(--accent-foreground)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {tab === "ALL" ? "All" : tab === "ACTIVE" ? "Active" : "At Risk"}
              </button>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-[var(--border-hairline)]">
        {visibleRows.map((row) => (
          <div
            key={row.code}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            <div className="flex min-w-0 items-start gap-3">
              <button
                type="button"
                onClick={() => toggleRow(row.code)}
                aria-pressed={row.done}
                aria-label={`Mark ${row.name} milestone complete`}
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border transition-colors",
                  row.done
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-foreground)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                )}
              >
                {row.done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {row.code}
                  </span>
                  <span
                    className={cn(
                      "text-sm font-medium text-[var(--text-primary)]",
                      row.done && "line-through text-[var(--text-secondary)]"
                    )}
                  >
                    {row.name}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {row.client} · Due {row.due}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono-tabular text-xs font-medium text-[var(--text-primary)]">
                {row.budget}
              </span>
              <Badge
                variant={
                  row.status === "AT_RISK"
                    ? "danger"
                    : row.status === "ACTIVE"
                      ? "accent"
                      : "neutral"
                }
              >
                {row.status === "AT_RISK"
                  ? "At Risk"
                  : row.status === "ACTIVE"
                    ? "Active"
                    : "Planning"}
              </Badge>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
        <span>Illustrative records only; sign in to view live workspace data.</span>
        <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
          {completedCount}/{rows.length} checked
        </span>
      </div>
    </div>
  );
}
