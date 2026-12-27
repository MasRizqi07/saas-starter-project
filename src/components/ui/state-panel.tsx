import { AlertCircle, Inbox, Loader2, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StateVariant = "empty" | "filtered" | "loading" | "error";

interface StatePanelProps {
  variant: StateVariant;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

const ICONS = {
  empty: Inbox,
  filtered: SearchX,
  loading: Loader2,
  error: AlertCircle,
};

export function StatePanel({
  variant,
  title,
  description,
  action,
  className,
}: StatePanelProps) {
  const Icon = ICONS[variant];

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center",
        variant === "error" && "border-[var(--status-danger)]/40",
        className
      )}
    >
      <div
        className={cn(
          "mb-4 flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]",
          variant === "error" &&
            "border-[var(--status-danger)]/40 bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
        )}
      >
        <Icon
          className={cn("h-5 w-5", variant === "loading" && "animate-spin")}
          aria-hidden="true"
        />
      </div>
      <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
