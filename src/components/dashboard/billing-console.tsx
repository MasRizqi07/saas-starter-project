"use client";

import { useState } from "react";
import { AlertCircle, Check, ExternalLink } from "lucide-react";
import { PLAN_LIST, type PlanTierId } from "@/config/brand";
import { formatShortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast-provider";

interface BillingConsoleProps {
  currentPlan: PlanTierId;
  subscriptionStatus: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasStripeCustomer: boolean;
  stripeConfigured: boolean;
  canManageBilling: boolean;
  activeProjects: number;
  projectLimit: number;
  usedSeats: number;
  seatLimit: number;
  checkoutBanner?: "success" | "cancelled" | null;
}

export function BillingConsole({
  currentPlan,
  subscriptionStatus,
  currentPeriodEnd,
  cancelAtPeriodEnd,
  hasStripeCustomer,
  stripeConfigured,
  canManageBilling,
  activeProjects,
  projectLimit,
  usedSeats,
  seatLimit,
  checkoutBanner,
}: BillingConsoleProps) {
  const { notify } = useToast();
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);

  const projectPct = Math.min(100, Math.round((activeProjects / Math.max(1, projectLimit)) * 100));
  const seatPct = Math.min(100, Math.round((usedSeats / Math.max(1, seatLimit)) * 100));

  const handleCheckout = async (planTier: "PRO" | "SCALE") => {
    setBusyPlan(planTier);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        notify({
          title: "Checkout unavailable",
          description: json.error || "Could not start Stripe Checkout.",
          tone: "error",
        });
        setBusyPlan(null);
        return;
      }
      window.location.assign(json.url);
    } catch {
      notify({
        title: "Network error",
        description: "Unable to contact billing server.",
        tone: "error",
      });
      setBusyPlan(null);
    }
  };

  const handlePortal = async () => {
    setPortalBusy(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        notify({
          title: "Portal unavailable",
          description: json.error || "Could not open Stripe Customer Portal.",
          tone: "error",
        });
        setPortalBusy(false);
        return;
      }
      window.location.assign(json.url);
    } catch {
      notify({ title: "Network error", description: "Unable to open billing portal.", tone: "error" });
      setPortalBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-hairline)] pb-5">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
          Subscription & Quotas
        </p>
        <h1 className="page-title mt-1 font-semibold">Billing & Plans</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Monitor live workspace limits and manage Stripe subscriptions.
        </p>
      </div>

      {checkoutBanner === "success" && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--status-success)]/40 bg-[var(--status-success-bg)] px-4 py-3 text-sm text-[var(--status-success)]"
        >
          Checkout completed. Your workspace plan syncs automatically once Stripe delivers the webhook event.
        </div>
      )}

      {checkoutBanner === "cancelled" && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-secondary)]"
        >
          Checkout was cancelled. Your current workspace tier was not changed.
        </div>
      )}

      {!stripeConfigured && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] p-4 text-sm text-[var(--status-warning)]"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Stripe keys are not configured in this environment</p>
            <p className="mt-0.5 text-xs">
              Set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_PRO_MONTHLY, and
              STRIPE_PRICE_SCALE_MONTHLY to enable live Checkout and Customer Portal sessions.
            </p>
          </div>
        </div>
      )}

      {/* Current plan + real quota usage */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Active tier</CardTitle>
              <Badge variant={subscriptionStatus === "past_due" ? "danger" : "accent"}>
                {subscriptionStatus}
              </Badge>
            </div>
            <CardDescription>
              {currentPeriodEnd
                ? cancelAtPeriodEnd
                  ? `Cancels on ${formatShortDate(currentPeriodEnd)}`
                  : `Renews on ${formatShortDate(currentPeriodEnd)}`
                : "No paid billing cycle active"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <p className="font-display text-3xl font-semibold">
              {PLAN_LIST.find((p) => p.id === currentPlan)?.name ?? currentPlan}
            </p>
            {hasStripeCustomer && canManageBilling && stripeConfigured && (
              <Button variant="outline" loading={portalBusy} onClick={handlePortal}>
                <span>Open Stripe billing portal</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            {!canManageBilling && (
              <p className="text-xs text-[var(--text-secondary)]">
                Only workspace Owners and Admins can change plans or open the billing portal.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
            <CardTitle>Live quota usage</CardTitle>
            <CardDescription>
              Enforced server-side inside project creation and member invite transactions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Active projects</span>
                <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {activeProjects} / {projectLimit}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className="h-full bg-[var(--accent-primary)]"
                  style={{ width: `${projectPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Workspace seats (members + pending invites)</span>
                <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  {usedSeats} / {seatLimit}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className="h-full bg-[var(--accent-primary)]"
                  style={{ width: `${seatPct}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Plan comparison grid */}
      <div className="grid gap-6 md:grid-cols-3">
        {PLAN_LIST.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          return (
            <Card
              key={plan.id}
              className={isCurrent ? "border-[var(--accent-primary)]" : undefined}
            >
              <CardHeader className="border-b border-[var(--border-hairline)] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-display text-xl">{plan.name}</CardTitle>
                  {isCurrent && <Badge variant="accent">Current</Badge>}
                </div>
                <CardDescription>{plan.summary}</CardDescription>
                <p className="mt-3 flex items-baseline gap-1">
                  <span className="font-mono-tabular text-3xl font-semibold">
                    ${plan.monthlyPriceUsd}
                  </span>
                  <span className="text-sm text-[var(--text-secondary)]">/month</span>
                </p>
              </CardHeader>
              <CardContent className="flex flex-col justify-between gap-6 pt-5">
                <ul className="space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                {plan.id === "FREE" ? (
                  <Button variant="outline" disabled className="w-full">
                    {isCurrent ? "Current plan" : "Included baseline"}
                  </Button>
                ) : (
                  <Button
                    variant={isCurrent ? "outline" : "default"}
                    className="w-full"
                    disabled={isCurrent || !canManageBilling || !stripeConfigured}
                    loading={busyPlan === plan.id}
                    onClick={() => handleCheckout(plan.id as "PRO" | "SCALE")}
                  >
                    {isCurrent
                      ? "Current plan"
                      : !stripeConfigured
                        ? "Configure Stripe to upgrade"
                        : `Switch to ${plan.name}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
