import Link from "next/link";
import { Check } from "lucide-react";
import { BRAND, PLAN_LIST } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { PublicNavbar } from "@/components/marketing/public-navbar";
import { InteractiveLedgerPreview } from "@/components/marketing/interactive-ledger-preview";
import { Reveal } from "@/components/motion/reveal";

const CAPABILITIES = [
  {
    index: "01",
    title: "Multi-tenant workspaces with role enforcement",
    body: "Separate client operations by workspace with server-verified Owner, Admin, Member, and Viewer permissions plus PostgreSQL Row-Level Security.",
  },
  {
    index: "02",
    title: "Projects linked directly to clients and deliverables",
    body: "Track scope codes, budgets in tabular currency, due dates, priority tiers, and task completion ratios without switching between spreadsheets.",
  },
  {
    index: "03",
    title: "Transactional metrics and append-only audit trail",
    body: "Every workspace write appends an event record and updates projected health counters in the same database transaction so dashboards report real state.",
  },
  {
    index: "04",
    title: "Plan quotas and Stripe subscription lifecycle",
    body: "Enforce project and seat limits server-side, route upgrades through Stripe Checkout, and keep subscription status synced via idempotent webhooks.",
  },
] as const;

const WORKFLOW_STAGES = [
  {
    step: "01",
    label: "Capture client",
    detail: "Register client account contacts, domains, and delivery notes inside your workspace directory.",
  },
  {
    step: "02",
    label: "Scope project",
    detail: "Assign a structured project code, budget, owner, and target date backed by plan quota checks.",
  },
  {
    step: "03",
    label: "Track deliverables",
    detail: "Break scope into ordered tasks from To Do through Review to Done with live completion percentages.",
  },
  {
    step: "04",
    label: "Review & export",
    detail: "Inspect at-risk items from projected metrics, audit every change, and export sanitized CSV ledgers.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicNavbar />

      <main id="main-content" className="flex-1">
        {/* Asymmetric editorial hero */}
        <section className="border-b border-[var(--border-hairline)]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:items-start lg:gap-12 lg:px-8">
            <Reveal className="lg:col-span-6">
              <h1 className="hero-display font-semibold text-[var(--text-primary)]">
                Run client projects, deliverables, and workspace billing from one operational ledger.
              </h1>
              <p className="mt-5 max-w-[60ch] text-base text-[var(--text-secondary)] sm:text-lg">
                {BRAND.name} gives service studios and B2B operations teams a single place to scope
                client work, monitor at-risk tasks, manage member roles, and enforce subscription limits.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button size="lg" asChild>
                  <Link href="/signup">Create free workspace</Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href="#workflow">See the four-stage workflow</a>
                </Button>
              </div>

              <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-[var(--border-hairline)] pt-6 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-[var(--text-secondary)]">
                    Access model
                  </dt>
                  <dd className="mt-1 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                    4 RBAC roles + RLS
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[var(--text-secondary)]">
                    Starter tier
                  </dt>
                  <dd className="mt-1 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                    3 projects / 2 seats
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[var(--text-secondary)]">
                    Audit ledger
                  </dt>
                  <dd className="mt-1 font-mono-tabular text-sm font-medium text-[var(--text-primary)]">
                    Every mutation logged
                  </dd>
                </div>
              </dl>
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-6">
              <InteractiveLedgerPreview />
            </Reveal>
          </div>
        </section>

        {/* Capabilities index: sticky editorial left column + hairline numbered list */}
        <section
          id="capabilities"
          className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
              <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
                Core architecture
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Built for operational accountability, not vanity charts.
              </h2>
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                Every workspace metric is computed from real database transactions. Nothing is
                stubbed or estimated on the client.
              </p>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] lg:col-span-8 lg:border-t-0">
              {CAPABILITIES.map((cap) => (
                <article
                  key={cap.index}
                  className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6"
                >
                  <span className="font-mono-tabular text-sm font-medium text-[var(--accent-primary)] sm:col-span-2">
                    {cap.index}
                  </span>
                  <div className="sm:col-span-10">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                      {cap.title}
                    </h3>
                    <p className="mt-1.5 max-w-[62ch] text-sm text-[var(--text-secondary)]">
                      {cap.body}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Four-stage real product loop */}
        <section id="workflow" className="border-b border-[var(--border-hairline)]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
            <div className="max-w-2xl">
              <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
                Operating loop
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Four steps from client intake to audited delivery
              </h2>
            </div>

            <ol className="mt-10 grid gap-px border border-[var(--border-hairline)] bg-[var(--border-hairline)] sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STAGES.map((stage) => (
                <li
                  key={stage.step}
                  className="flex flex-col bg-[var(--bg-surface)] p-6"
                >
                  <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
                    STEP {stage.step}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                    {stage.label}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    {stage.detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Structured plans directly bound to brand.ts entitlements */}
        <section id="pricing" className="bg-[var(--bg-surface)]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 md:flex-row md:items-end">
              <div>
                <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
                  Workspace plans
                </p>
                <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                  Explicit limits per workspace
                </h2>
              </div>
              <p className="max-w-md text-sm text-[var(--text-secondary)]">
                Start on Starter with no payment method required. Upgrade or manage invoices inside
                workspace billing whenever your active project count grows.
              </p>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {PLAN_LIST.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                        {plan.name}
                      </h3>
                      <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {plan.projectLimit} projects · {plan.seatLimit} seats
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--text-secondary)]">
                      {plan.summary}
                    </p>
                    <p className="mt-5 flex items-baseline gap-1">
                      <span className="font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
                        ${plan.monthlyPriceUsd}
                      </span>
                      <span className="text-sm text-[var(--text-secondary)]">/month</span>
                    </p>

                    <ul className="mt-6 space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm text-[var(--text-primary)]"
                        >
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Button
                      variant={plan.id === "PRO" ? "default" : "outline"}
                      className="w-full"
                      asChild
                    >
                      <Link href={`/signup?plan=${plan.id.toLowerCase()}`}>
                        {plan.id === "FREE"
                          ? "Start on Starter"
                          : `Choose ${plan.name}`}
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="font-display text-base font-semibold text-[var(--text-primary)]">
              {BRAND.name}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {BRAND.tagline}
            </p>
          </div>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--text-secondary)]"
          >
            <a href="#capabilities" className="hover:text-[var(--text-primary)]">
              Capabilities
            </a>
            <a href="#pricing" className="hover:text-[var(--text-primary)]">
              Plans
            </a>
            <Link href="/login" className="hover:text-[var(--text-primary)]">
              Sign in
            </Link>
            <Link href="/terms" className="hover:text-[var(--text-primary)]">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[var(--text-primary)]">
              Privacy
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
