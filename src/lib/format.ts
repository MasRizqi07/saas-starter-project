export function formatCurrencyCents(cents: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(cents / 100);
  } catch {
    return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
  }
}

export function formatShortDate(date: Date | string | null | undefined): string {
  if (!date) return "No date";
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function formatDateTime(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(parsed);
}

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export const PROJECT_STATUS_META: Record<
  "PLANNING" | "ACTIVE" | "AT_RISK" | "COMPLETED" | "ARCHIVED",
  { label: string; tone: BadgeTone }
> = {
  PLANNING: { label: "Planning", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "accent" },
  AT_RISK: { label: "At Risk", tone: "danger" },
  COMPLETED: { label: "Completed", tone: "success" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const TASK_STATUS_META: Record<
  "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE",
  { label: string; tone: BadgeTone }
> = {
  TODO: { label: "To Do", tone: "neutral" },
  IN_PROGRESS: { label: "In Progress", tone: "info" },
  REVIEW: { label: "Review", tone: "warning" },
  DONE: { label: "Done", tone: "success" },
};

export const PRIORITY_META: Record<
  "LOW" | "MEDIUM" | "HIGH" | "URGENT",
  { label: string; tone: BadgeTone }
> = {
  LOW: { label: "Low", tone: "neutral" },
  MEDIUM: { label: "Medium", tone: "info" },
  HIGH: { label: "High", tone: "warning" },
  URGENT: { label: "Urgent", tone: "danger" },
};

export const ROLE_META: Record<
  "OWNER" | "ADMIN" | "MEMBER" | "VIEWER",
  { label: string; tone: BadgeTone }
> = {
  OWNER: { label: "Owner", tone: "accent" },
  ADMIN: { label: "Admin", tone: "info" },
  MEMBER: { label: "Member", tone: "neutral" },
  VIEWER: { label: "Viewer", tone: "neutral" },
};
