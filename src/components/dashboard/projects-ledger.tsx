"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  createProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from "@/actions/projects";
import {
  formatCurrencyCents,
  formatShortDate,
  PRIORITY_META,
  PROJECT_STATUS_META,
} from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select-field";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StatePanel } from "@/components/ui/state-panel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-provider";

type ProjectStatus = "PLANNING" | "ACTIVE" | "AT_RISK" | "COMPLETED" | "ARCHIVED";
type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface ProjectRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: PriorityLevel;
  budgetCents: number;
  currency: string;
  dueDate: string | null;
  clientId: string | null;
  clientName: string | null;
  totalTasks: number;
  doneTasks: number;
  completionPct: number;
}

interface ClientOption {
  id: string;
  name: string;
}

interface ProjectsLedgerProps {
  projects: ProjectRow[];
  clients: ClientOption[];
  canWrite: boolean;
  canDelete: boolean;
  activeCount: number;
  projectLimit: number;
}

export function ProjectsLedger({
  projects,
  clients,
  canWrite,
  canDelete,
  activeCount,
  projectLimit,
}: ProjectsLedgerProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRow | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("PLANNING");
  const [priority, setPriority] = useState<PriorityLevel>("MEDIUM");
  const [budgetDollars, setBudgetDollars] = useState("0");
  const [dueDate, setDueDate] = useState("");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setClientId("");
    setStatus("PLANNING");
    setPriority("MEDIUM");
    setBudgetDollars("0");
    setDueDate("");
    setFormOpen(true);
  };

  const openEdit = (project: ProjectRow) => {
    setEditing(project);
    setName(project.name);
    setDescription(project.description ?? "");
    setClientId(project.clientId ?? "");
    setStatus(project.status);
    setPriority(project.priority);
    setBudgetDollars(String(Math.round(project.budgetCents / 100)));
    setDueDate(project.dueDate ? project.dueDate.slice(0, 10) : "");
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        name,
        description,
        clientId,
        status,
        priority,
        budgetDollars: Number(budgetDollars) || 0,
        dueDate,
      };

      const res = editing
        ? await updateProjectAction(editing.id, payload)
        : await createProjectAction(payload);

      if (!res.ok) {
        notify({ title: "Project save failed", description: res.error, tone: "error" });
        return;
      }

      setFormOpen(false);
      router.refresh();
      notify({
        title: editing ? "Project updated" : "Project created",
        tone: "success",
      });
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteProjectAction(deleteTarget.id);
      if (!res.ok) {
        notify({ title: "Delete failed", description: res.error, tone: "error" });
        return;
      }
      setDeleteTarget(null);
      router.refresh();
      notify({ title: "Project deleted", tone: "success" });
    });
  };

  const filtered = projects.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      (p.clientName?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
    const matchesPriority = priorityFilter === "ALL" || p.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });

  const hasFilters = Boolean(search.trim() || statusFilter !== "ALL" || priorityFilter !== "ALL");

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            Operations · {activeCount} / {projectLimit} active quota
          </p>
          <h1 className="page-title mt-1 font-semibold">Projects Ledger</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Scope client engagements, monitor completion, and manage budgets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" asChild>
            <a href="/api/workspaces/export/projects" download>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </a>
          </Button>
          {canWrite && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New project</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <label htmlFor="project-search" className="sr-only">
            Search projects by name, code, or client
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <Input
            id="project-search"
            placeholder="Search by code, name, or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="project-status-filter" className="sr-only">
            Filter by status
          </label>
          <Select
            id="project-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="AT_RISK">At Risk</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="project-priority-filter" className="sr-only">
            Filter by priority
          </label>
          <Select
            id="project-priority-filter"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="ALL">All priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>
        </div>
      </div>

      {/* Ledger table / honest states */}
      {projects.length === 0 ? (
        <StatePanel
          variant="empty"
          title="No projects in this workspace yet"
          description="Create your first project to organize deliverables, track budgets, and populate workspace projections."
          action={
            canWrite ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create first project</span>
              </Button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <StatePanel
          variant="filtered"
          title="No projects match your current filters"
          description="Clear the search query or reset status and priority filters to view all workspace projects."
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                  setPriorityFilter("ALL");
                }}
              >
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Deliverables</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3 text-right">Budget</th>
                  {(canWrite || canDelete) && (
                    <th className="px-5 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((project) => {
                  const statusMeta = PROJECT_STATUS_META[project.status];
                  const priorityMeta = PRIORITY_META[project.priority];
                  return (
                    <tr
                      key={project.id}
                      className="transition-colors hover:bg-[var(--bg-subtle)]/50"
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
                          {project.clientName ?? "Internal scope"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={priorityMeta.tone}>{priorityMeta.label}</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                            <div
                              className="h-full bg-[var(--accent-primary)]"
                              style={{ width: `${project.completionPct}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                            {project.doneTasks}/{project.totalTasks}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {formatShortDate(project.dueDate)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-tabular text-xs font-medium">
                        {formatCurrencyCents(project.budgetCents, project.currency)}
                      </td>
                      {(canWrite || canDelete) && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canWrite && (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${project.name}`}
                                onClick={() => openEdit(project)}
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${project.name}`}
                                onClick={() => setDeleteTarget(project)}
                              >
                                <Trash2
                                  className="h-4 w-4 text-[var(--status-danger)]"
                                  aria-hidden="true"
                                />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Project Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.code}` : "Create project"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update project status, budget, client link, or schedule."
                : "Scope a new project. Active projects count toward your workspace plan limit."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="prj-name" className="block text-sm font-medium">
                Project name
              </label>
              <Input
                id="prj-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Q3 Billing Portal Upgrade"
                minLength={2}
                maxLength={120}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prj-client" className="block text-sm font-medium">
                Client account
              </label>
              <Select
                id="prj-client"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              >
                <option value="">Internal scope (no client)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="prj-status" className="block text-sm font-medium">
                  Status
                </label>
                <Select
                  id="prj-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                >
                  <option value="PLANNING">Planning</option>
                  <option value="ACTIVE">Active</option>
                  <option value="AT_RISK">At Risk</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prj-priority" className="block text-sm font-medium">
                  Priority
                </label>
                <Select
                  id="prj-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="prj-budget" className="block text-sm font-medium">
                  Budget (USD)
                </label>
                <Input
                  id="prj-budget"
                  type="number"
                  min={0}
                  step={1}
                  value={budgetDollars}
                  onChange={(e) => setBudgetDollars(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prj-due" className="block text-sm font-medium">
                  Target date
                </label>
                <Input
                  id="prj-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prj-desc" className="block text-sm font-medium">
                Scope summary
              </label>
              <Textarea
                id="prj-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key deliverables, constraints, or client notes..."
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                {editing ? "Save changes" : "Create project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete project {deleteTarget?.code}?</DialogTitle>
            <DialogDescription>
              This permanently removes {deleteTarget?.name} and all tasks inside it. Workspace
              metrics will recalculate immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" loading={isPending} onClick={handleDelete}>
              Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
