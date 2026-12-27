import { prisma } from "@/lib/prisma";
import { requireWorkspaceContext } from "@/lib/dal/auth";
import { canManageBilling } from "@/lib/dal/rbac";
import { isStripeConfigured } from "@/lib/env";
import { PLANS } from "@/config/brand";
import { BillingConsole } from "@/components/dashboard/billing-console";

export const metadata = {
  title: "Billing & Plans",
};

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { checkout } = await searchParams;
  const ctx = await requireWorkspaceContext("VIEWER");

  const [subscription, activeProjects, memberCount, pendingInvites] = await Promise.all([
    prisma.subscription.findUnique({ where: { workspaceId: ctx.workspace.id } }),
    prisma.project.count({
      where: {
        workspaceId: ctx.workspace.id,
        status: { notIn: ["ARCHIVED", "COMPLETED"] },
      },
    }),
    prisma.workspaceMembership.count({ where: { workspaceId: ctx.workspace.id } }),
    prisma.workspaceInvitation.count({
      where: {
        workspaceId: ctx.workspace.id,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
    }),
  ]);

  const planDef = PLANS[ctx.workspace.planTier];

  return (
    <BillingConsole
      currentPlan={ctx.workspace.planTier}
      subscriptionStatus={subscription?.status ?? "free"}
      currentPeriodEnd={
        subscription?.currentPeriodEnd
          ? subscription.currentPeriodEnd.toISOString()
          : null
      }
      cancelAtPeriodEnd={subscription?.cancelAtPeriodEnd ?? false}
      hasStripeCustomer={Boolean(subscription?.stripeCustomerId)}
      stripeConfigured={isStripeConfigured()}
      canManageBilling={canManageBilling(ctx.role)}
      activeProjects={activeProjects}
      projectLimit={subscription?.projectLimit ?? planDef.projectLimit}
      usedSeats={memberCount + pendingInvites}
      seatLimit={subscription?.seatLimit ?? planDef.seatLimit}
      checkoutBanner={
        checkout === "success" || checkout === "cancelled" ? checkout : null
      }
    />
  );
}
