import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ACTIVE_WORKSPACE_COOKIE,
  ensureUserAndDefaultWorkspace,
  getCurrentAuthUser,
} from "@/lib/dal/auth";
import { canManageBilling } from "@/lib/dal/rbac";
import { getAppUrl, isStripeConfigured } from "@/lib/env";
import {
  getOrCreateStripeCustomer,
  getStripe,
  resolveStripePriceId,
} from "@/lib/stripe";

const checkoutSchema = z.object({
  planTier: z.enum(["PRO", "SCALE"]),
});

export async function POST(request: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe billing is not configured in this environment." },
      { status: 503 }
    );
  }

  const authUser = await getCurrentAuthUser();
  if (!authUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription plan." }, { status: 400 });
  }

  const priceId = resolveStripePriceId(parsed.data.planTier);
  if (!priceId) {
    return NextResponse.json(
      {
        error: `Stripe price ID is missing for ${parsed.data.planTier}. Set the server environment variable first.`,
      },
      { status: 503 }
    );
  }

  const { user, memberships } = await ensureUserAndDefaultWorkspace(authUser);
  const cookieStore = await cookies();
  const requestedSlug = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const active =
    memberships.find((m) => m.workspace.slug === requestedSlug) ?? memberships[0];

  if (!active || !canManageBilling(active.role)) {
    return NextResponse.json(
      { error: "Only workspace owners or admins can modify billing." },
      { status: 403 }
    );
  }

  const existingSub = await prisma.subscription.findUnique({
    where: { workspaceId: active.workspace.id },
  });

  const customerId = await getOrCreateStripeCustomer({
    workspaceId: active.workspace.id,
    workspaceName: active.workspace.name,
    email: active.workspace.billingEmail || user.email,
    existingCustomerId: existingSub?.stripeCustomerId,
  });

  await prisma.subscription.upsert({
    where: { workspaceId: active.workspace.id },
    create: {
      workspaceId: active.workspace.id,
      stripeCustomerId: customerId,
      planTier: active.workspace.planTier,
      status: existingSub?.status ?? "free",
    },
    update: { stripeCustomerId: customerId },
  });

  const appUrl = getAppUrl(new URL(request.url).origin);
  const stripe = getStripe();

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}/dashboard/billing?checkout=success`,
    cancel_url: `${appUrl}/dashboard/billing?checkout=cancelled`,
    metadata: {
      workspaceId: active.workspace.id,
      planTier: parsed.data.planTier,
    },
    subscription_data: {
      metadata: {
        workspaceId: active.workspace.id,
        planTier: parsed.data.planTier,
      },
    },
  });

  return NextResponse.json({ url: session.url });
}
