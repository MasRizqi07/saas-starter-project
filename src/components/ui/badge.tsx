import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium leading-tight",
  {
    variants: {
      variant: {
        neutral:
          "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]",
        accent:
          "border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] text-[var(--accent-primary)]",
        success:
          "border-[var(--status-success)]/30 bg-[var(--status-success-bg)] text-[var(--status-success)]",
        warning:
          "border-[var(--status-warning)]/30 bg-[var(--status-warning-bg)] text-[var(--status-warning)]",
        danger:
          "border-[var(--status-danger)]/30 bg-[var(--status-danger-bg)] text-[var(--status-danger)]",
        info:
          "border-[var(--status-info)]/30 bg-[var(--status-info-bg)] text-[var(--status-info)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
