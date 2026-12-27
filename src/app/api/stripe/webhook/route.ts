import crypto from "crypto";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { PLANS, type PlanTierId } from "@/config/brand";
import { isStripeConfigured } from "@/lib/env";
import { getStripe, resolvePlanTierFromPriceId } from "@/lib/stripe";
import { recordWorkspaceEvent } from "@/lib/projections/workspace-metrics";

function resolveTierFromSubscription(sub: Stripe.Subscription): PlanTierId {
  const metaTier = sub.metadata?.planTier;
  if (metaTier === "PRO" || metaTier === "SCALE" || metaTier === "FREE") {
    return metaTier;
  }
  const firstPriceId = sub.items.data[0]?.price?.id;
  return resolvePlanTierFromPriceId(firstPriceId);
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!isStripeConfigured() || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook secret is not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await request.text();
  const payloadHash = crypto.createHash("sha256").update(rawBody).digest("hex");

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? `Invalid webhook signature: ${err.message}` : "Invalid signature",
      },
      { status: 400 }
    );
  }

  // Stripe retries webhook deliveries for up to three days; deduplicate by event.id.
  const existing = await prisma.stripeWebhookEvent.findUnique({
    where: { id: event.id },
  });
  if (existing) {
    return NextResponse.json({ received: true, deduplicated: true });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.stripeWebhookEvent.create({
        data: {
          id: event.id,
          type: event.type,
          payloadHash,
        },
      });

      if (event.type === "checkout.session.completed") {
        const session = event.data.object as Stripe.Checkout.Session;
        const workspaceId = session.metadata?.workspaceId;
        const planTier = (session.metadata?.planTier as PlanTierId | undefined) ?? "PRO";
        const plan = PLANS[planTier] ?? PLANS.PRO;

        if (workspaceId && typeof session.subscription === "string") {
          await tx.subscription.upsert({
            where: { workspaceId },
            create: {
              workspaceId,
              stripeCustomerId:
                typeof session.customer === "string" ? session.customer : null,
              stripeSubscriptionId: session.subscription,
              planTier: plan.id,
              status: "active",
              seatLimit: plan.seatLimit,
              projectLimit: plan.projectLimit,
            },
            update: {
              stripeCustomerId:
                typeof session.customer === "string" ? session.customer : undefined,
              stripeSubscriptionId: session.subscription,
              planTier: plan.id,
              status: "active",
              seatLimit: plan.seatLimit,
              projectLimit: plan.projectLimit,
            },
          });

          await tx.workspace.update({
            where: { id: workspaceId },
            data: { planTier: plan.id },
          });

          await recordWorkspaceEvent(tx, {
            workspaceId,
            entityType: "billing",
            entityId: session.subscription,
            eventType: "billing.checkout_completed",
            summary: `Activated ${plan.name} plan subscription`,
          });
        }
      }

      if (
        event.type === "customer.subscription.updated" ||
        event.type === "customer.subscription.deleted"
      ) {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer.id;

        const record = await tx.subscription.findFirst({
          where: {
            OR: [{ stripeSubscriptionId: sub.id }, { stripeCustomerId: customerId }],
          },
        });

        if (record) {
          const isDeleted =
            event.type === "customer.subscription.deleted" || sub.status === "canceled";
          const nextTier: PlanTierId = isDeleted
            ? "FREE"
            : resolveTierFromSubscription(sub);
          const plan = PLANS[nextTier];
          const firstItem = sub.items.data[0];

          await tx.subscription.update({
            where: { id: record.id },
            data: {
              stripeSubscriptionId: sub.id,
              stripePriceId: firstItem?.price?.id ?? null,
              planTier: plan.id,
              status: isDeleted ? "canceled" : sub.status,
              seatLimit: plan.seatLimit,
              projectLimit: plan.projectLimit,
              cancelAtPeriodEnd: sub.cancel_at_period_end,
              currentPeriodStart: firstItem?.current_period_start
                ? new Date(firstItem.current_period_start * 1000)
                : null,
              currentPeriodEnd: firstItem?.current_period_end
                ? new Date(firstItem.current_period_end * 1000)
                : null,
            },
          });

          await tx.workspace.update({
            where: { id: record.workspaceId },
            data: { planTier: plan.id },
          });

          await recordWorkspaceEvent(tx, {
            workspaceId: record.workspaceId,
            entityType: "billing",
            entityId: sub.id,
            eventType: isDeleted ? "billing.canceled" : "billing.updated",
            summary: isDeleted
              ? "Subscription canceled; workspace reverted to Starter plan"
              : `Subscription synced to ${plan.name} (${sub.status})`,
          });
        }
      }

      if (event.type === "invoice.payment_failed") {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (customerId) {
          const record = await tx.subscription.findUnique({
            where: { stripeCustomerId: customerId },
          });
          if (record) {
            await tx.subscription.update({
              where: { id: record.id },
              data: { status: "past_due" },
            });
            await recordWorkspaceEvent(tx, {
              workspaceId: record.workspaceId,
              entityType: "billing",
              entityId: invoice.id,
              eventType: "billing.payment_failed",
              summary: "Invoice payment failed; update payment method in Stripe portal",
            });
          }
        }
      }
    });

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook processing error:", err);
    return NextResponse.json(
      { error: "Webhook handler failed." },
      { status: 500 }
    );
  }
}
