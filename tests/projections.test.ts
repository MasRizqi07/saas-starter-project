import { describe, expect, it } from "vitest";
import {
  computeProjectHealthStats,
  computeWorkspaceMetricsStats,
} from "@/lib/projections/workspace-metrics";

describe("CQRS Read-Model Projection Calculators", () => {
  it("computes project health accurately including overdue non-done tasks", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    const stats = computeProjectHealthStats(
      [
        { status: "DONE", dueDate: new Date("2026-12-20T00:00:00Z") },
        { status: "IN_PROGRESS", dueDate: new Date("2026-12-25T00:00:00Z") },
        { status: "TODO", dueDate: new Date("2027-01-05T00:00:00Z") },
        { status: "DONE", dueDate: null },
      ],
      now
    );

    expect(stats).toEqual({
      totalTasks: 4,
      doneTasks: 2,
      overdueTasks: 1,
      completionPct: 50,
    });
  });

  it("returns 0% completion cleanly for projects with no tasks", () => {
    expect(computeProjectHealthStats([])).toEqual({
      totalTasks: 0,
      doneTasks: 0,
      overdueTasks: 0,
      completionPct: 0,
    });
  });

  it("aggregates active budgets, at-risk projects, and 7-day completed tasks", () => {
    const now = new Date("2026-12-27T12:00:00Z");
    const metrics = computeWorkspaceMetricsStats(
      {
        projects: [
          { status: "ACTIVE", budgetCents: 500000 },
          { status: "AT_RISK", budgetCents: 300000 },
          { status: "COMPLETED", budgetCents: 900000 },
          { status: "ARCHIVED", budgetCents: 400000 },
        ],
        tasks: [
          { status: "TODO", completedAt: null },
          { status: "REVIEW", completedAt: null },
          { status: "DONE", completedAt: new Date("2026-12-26T10:00:00Z") },
          { status: "DONE", completedAt: new Date("2026-12-10T10:00:00Z") },
        ],
        activeClientsCount: 3,
      },
      now
    );

    expect(metrics).toEqual({
      activeProjectsCount: 2,
      atRiskProjectsCount: 1,
      openTasksCount: 2,
      completedTasks7dCount: 1,
      activeClientsCount: 3,
      totalBudgetCents: 800000,
    });
  });
});
