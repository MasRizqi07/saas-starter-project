import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAuthUser, ensureUserAndDefaultWorkspace, ACTIVE_WORKSPACE_COOKIE } from "@/lib/dal/auth";
import { sanitizeCsvCell } from "@/lib/dal/rbac";
import { cookies } from "next/headers";

export async function GET() {
  const authUser = await getCurrentAuthUser();
  if (!authUser) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { memberships } = await ensureUserAndDefaultWorkspace(authUser);
  const cookieStore = await cookies();
  const requestedSlug = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const active =
    memberships.find((m) => m.workspace.slug === requestedSlug) ?? memberships[0];

  if (!active) {
    return NextResponse.json({ error: "No active workspace" }, { status: 403 });
  }

  const projects = await prisma.project.findMany({
    where: { workspaceId: active.workspace.id },
    include: {
      client: { select: { name: true } },
      healthProjection: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const header = [
    "Code",
    "Project Name",
    "Client",
    "Status",
    "Priority",
    "Budget (USD)",
    "Tasks Done",
    "Total Tasks",
    "Due Date",
  ].join(",");

  const rows = projects.map((p) =>
    [
      sanitizeCsvCell(p.code),
      sanitizeCsvCell(p.name),
      sanitizeCsvCell(p.client?.name ?? "Internal"),
      sanitizeCsvCell(p.status),
      sanitizeCsvCell(p.priority),
      sanitizeCsvCell((p.budgetCents / 100).toFixed(2)),
      sanitizeCsvCell(p.healthProjection?.doneTasks ?? 0),
      sanitizeCsvCell(p.healthProjection?.totalTasks ?? 0),
      sanitizeCsvCell(p.dueDate ? p.dueDate.toISOString().slice(0, 10) : ""),
    ].join(",")
  );

  const csv = [header, ...rows].join("\r\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${active.workspace.slug}-projects.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
