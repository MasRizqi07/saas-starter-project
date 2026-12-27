import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/config/brand";
import { ThemeToggle } from "@/components/theme-toggle";

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid-cols-12">
      <aside className="hidden flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-10 lg:col-span-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-primary)] font-mono-tabular text-xs font-semibold text-[var(--accent-foreground)]"
          >
            LO
          </span>
          <span className="font-display text-lg font-semibold">{BRAND.name}</span>
        </Link>

        <div className="max-w-md space-y-4">
          <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            Workspace Operations
          </p>
          <h2 className="font-display text-3xl font-semibold leading-tight">
            One structured ledger for clients, projects, tasks, and billing.
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Every workspace starts with multi-tenant isolation, RBAC member roles, and real-time
            projected metrics backed by PostgreSQL.
          </p>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Need terms or privacy details?{" "}
          <Link href="/terms" className="underline hover:text-[var(--text-primary)]">
            Terms
          </Link>{" "}
          ·{" "}
          <Link href="/privacy" className="underline hover:text-[var(--text-primary)]">
            Privacy
          </Link>
        </p>
      </aside>

      <main
        id="main-content"
        className="flex flex-col justify-between p-5 sm:p-8 lg:col-span-7 lg:p-12"
      >
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] lg:invisible"
          >
            <span className="font-display text-base font-semibold text-[var(--text-primary)]">
              {BRAND.name}
            </span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-8 w-full max-w-md">
          <h1 className="page-title font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{description}</p>
          <div className="mt-6 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            {children}
          </div>
          <div className="mt-5 text-center text-sm text-[var(--text-secondary)]">{footer}</div>
        </div>

        <div className="text-center text-xs text-[var(--text-secondary)] lg:hidden">
          <Link href="/terms" className="underline">
            Terms
          </Link>{" "}
          ·{" "}
          <Link href="/privacy" className="underline">
            Privacy
          </Link>
        </div>
      </main>
    </div>
  );
}
