import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  ACTIVE_WORKSPACE_COOKIE,
  ensureUserAndDefaultWorkspace,
  getCurrentAuthUser,
} from "@/lib/dal/auth";
import { canManageBilling } from "@/lib/dal/rbac";
import { getAppUrl, isStripeConfigured } from "@/lib/env";
import { getStripe } from "@/lib/stripe";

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

  const { memberships } = await ensureUserAndDefaultWorkspace(authUser);
  const cookieStore = await cookies();
  const requestedSlug = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const active =
    memberships.find((m) => m.workspace.slug === requestedSlug) ?? memberships[0];

  if (!active || !canManageBilling(active.role)) {
    return NextResponse.json(
      { error: "Only workspace owners or admins can open the billing portal." },
      { status: 403 }
    );
  }

  const sub = await prisma.subscription.findUnique({
    where: { workspaceId: active.workspace.id },
  });

  if (!sub?.stripeCustomerId) {
    return NextResponse.json(
      { error: "No active Stripe customer exists for this workspace yet." },
      { status: 400 }
    );
  }

  const appUrl = getAppUrl(new URL(request.url).origin);
  const stripe = getStripe();

  const portal = await stripe.billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    return_url: `${appUrl}/dashboard/billing`,
  });

  return NextResponse.json({ url: portal.url });
}
