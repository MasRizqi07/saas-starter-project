"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { updateProjectAction } from "@/actions/projects";
import {
  createTaskAction,
  deleteTaskAction,
  updateTaskStatusAction,
} from "@/actions/tasks";
import {
  formatCurrencyCents,
  formatDateTime,
  formatShortDate,
  PRIORITY_META,
  PROJECT_STATUS_META,
  TASK_STATUS_META,
} from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select-field";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatePanel } from "@/components/ui/state-panel";
import { useToast } from "@/components/ui/toast-provider";

type ProjectStatus = "PLANNING" | "ACTIVE" | "AT_RISK" | "COMPLETED" | "ARCHIVED";
type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

interface TaskItem {
  id: string;
  title: string;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string | null;
  assigneeName: string | null;
}

interface MemberOption {
  userId: string;
  label: string;
}

interface ProjectEventItem {
  id: string;
  summary: string;
  createdAt: string;
}

interface ProjectDetailViewProps {
  project: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    status: ProjectStatus;
    priority: PriorityLevel;
    budgetCents: number;
    currency: string;
    dueDate: string | null;
    clientName: string | null;
    completionPct: number;
    doneTasks: number;
    totalTasks: number;
    overdueTasks: number;
  };
  tasks: TaskItem[];
  members: MemberOption[];
  events: ProjectEventItem[];
  canWrite: boolean;
}

export function ProjectDetailView({
  project,
  tasks,
  members,
  events,
  canWrite,
}: ProjectDetailViewProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("MEDIUM");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const statusMeta = PROJECT_STATUS_META[project.status];
  const priorityMeta = PRIORITY_META[project.priority];

  const handleProjectStatusChange = (nextStatus: ProjectStatus) => {
    startTransition(async () => {
      const res = await updateProjectAction(project.id, { status: nextStatus });
      if (!res.ok) {
        notify({ title: "Could not update status", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Project status updated", tone: "success" });
    });
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    startTransition(async () => {
      const res = await createTaskAction({
        projectId: project.id,
        title,
        priority,
        assigneeId,
        dueDate,
      });
      if (!res.ok) {
        notify({ title: "Could not add deliverable", description: res.error, tone: "error" });
        return;
      }
      setTitle("");
      setDueDate("");
      router.refresh();
      notify({ title: "Deliverable added", tone: "success" });
    });
  };

  const handleTaskStatusChange = (taskId: string, nextStatus: TaskStatus) => {
    startTransition(async () => {
      const res = await updateTaskStatusAction(taskId, nextStatus);
      if (!res.ok) {
        notify({ title: "Could not update task", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
    });
  };

  const handleDeleteTask = (taskId: string) => {
    startTransition(async () => {
      const res = await deleteTaskAction(taskId);
      if (!res.ok) {
        notify({ title: "Could not delete task", description: res.error, tone: "error" });
        return;
      }
      router.refresh();
      notify({ title: "Deliverable removed", tone: "success" });
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to projects ledger</span>
        </Link>

        <div className="mt-3 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-5 md:flex-row md:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                {project.code}
              </span>
              <Badge variant={statusMeta.tone}>{statusMeta.label}</Badge>
              <Badge variant={priorityMeta.tone}>{priorityMeta.label}</Badge>
            </div>
            <h1 className="page-title mt-2 font-semibold">{project.name}</h1>
            <p className="mt-1 max-w-[65ch] text-sm text-[var(--text-secondary)]">
              {project.description || "No scope summary recorded yet."}
            </p>
          </div>

          {canWrite && (
            <div className="w-full md:w-48">
              <label htmlFor="detail-project-status" className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Project status
              </label>
              <Select
                id="detail-project-status"
                value={project.status}
                disabled={isPending}
                onChange={(e) => handleProjectStatusChange(e.target.value as ProjectStatus)}
              >
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="AT_RISK">At Risk</option>
                <option value="COMPLETED">Completed</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>
          )}
        </div>
      </div>

      {/* Projected project health summary */}
      <dl className="grid grid-cols-2 gap-px border border-[var(--border-hairline)] bg-[var(--border-hairline)] sm:grid-cols-4">
        <div className="bg-[var(--bg-surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Client</dt>
          <dd className="mt-1 text-sm font-semibold">{project.clientName ?? "Internal"}</dd>
        </div>
        <div className="bg-[var(--bg-surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Completion</dt>
          <dd className="mt-1 font-mono-tabular text-sm font-semibold">
            {project.completionPct}% ({project.doneTasks}/{project.totalTasks})
          </dd>
        </div>
        <div className="bg-[var(--bg-surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Target date</dt>
          <dd className="mt-1 font-mono-tabular text-sm font-semibold">
            {formatShortDate(project.dueDate)}
          </dd>
        </div>
        <div className="bg-[var(--bg-surface)] p-4">
          <dt className="text-xs text-[var(--text-secondary)]">Budget</dt>
          <dd className="mt-1 font-mono-tabular text-sm font-semibold">
            {formatCurrencyCents(project.budgetCents, project.currency)}
          </dd>
        </div>
      </dl>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {canWrite && (
            <Card>
              <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
                <CardTitle>Add deliverable</CardTitle>
                <CardDescription>
                  Tasks update project completion and workspace open-task metrics automatically.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <form onSubmit={handleCreateTask} className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label htmlFor="task-title" className="mb-1 block text-xs font-medium">
                      Deliverable title
                    </label>
                    <Input
                      id="task-title"
                      placeholder="e.g. Deliver staging sign-off checklist"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="task-priority" className="mb-1 block text-xs font-medium">
                      Priority
                    </label>
                    <Select
                      id="task-priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="task-assignee" className="mb-1 block text-xs font-medium">
                      Assignee
                    </label>
                    <Select
                      id="task-assignee"
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex items-end sm:col-span-2">
                    <Button type="submit" className="w-full" loading={isPending}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <CardTitle>Deliverables ({tasks.length})</CardTitle>
              <CardDescription>
                {project.overdueTasks > 0
                  ? `${project.overdueTasks} overdue item(s) need attention.`
                  : "Track every task from To Do through Done."}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {tasks.length === 0 ? (
                <div className="p-6">
                  <StatePanel
                    variant="empty"
                    title="No deliverables added yet"
                    description="Add tasks above to break this project scope into trackable milestones."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)]">
                  {tasks.map((task) => {
                    const taskMeta = TASK_STATUS_META[task.status];
                    const taskPriority = PRIORITY_META[task.priority];
                    return (
                      <li
                        key={task.id}
                        className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium ${
                              task.status === "DONE"
                                ? "line-through text-[var(--text-secondary)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                            <Badge variant={taskPriority.tone}>{taskPriority.label}</Badge>
                            <span>{task.assigneeName ?? "Unassigned"}</span>
                            {task.dueDate && (
                              <span className="font-mono-tabular">
                                Due {formatShortDate(task.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {canWrite ? (
                            <>
                              <label htmlFor={`status-${task.id}`} className="sr-only">
                                Status for {task.title}
                              </label>
                              <Select
                                id={`status-${task.id}`}
                                value={task.status}
                                disabled={isPending}
                                onChange={(e) =>
                                  handleTaskStatusChange(task.id, e.target.value as TaskStatus)
                                }
                                className="w-36"
                              >
                                <option value="TODO">To Do</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="REVIEW">Review</option>
                                <option value="DONE">Done</option>
                              </Select>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete task ${task.title}`}
                                onClick={() => handleDeleteTask(task.id)}
                              >
                                <Trash2
                                  className="h-4 w-4 text-[var(--status-danger)]"
                                  aria-hidden="true"
                                />
                              </Button>
                            </>
                          ) : (
                            <Badge variant={taskMeta.tone}>{taskMeta.label}</Badge>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card>
            <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
              <CardTitle>Project history</CardTitle>
              <CardDescription>Events linked to this project.</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              {events.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No recent events recorded for this project.
                </p>
              ) : (
                <ol className="space-y-3">
                  {events.map((ev) => (
                    <li
                      key={ev.id}
                      className="border-l-2 border-[var(--border-hairline)] pl-3"
                    >
                      <p className="text-sm text-[var(--text-primary)]">{ev.summary}</p>
                      <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {formatDateTime(ev.createdAt)}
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
