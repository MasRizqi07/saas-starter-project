import Stripe from "stripe";
import { PLANS, type PlanTierId } from "@/config/brand";
import { isStripeConfigured } from "@/lib/env";

let cachedStripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!isStripeConfigured()) {
    throw new Error(
      "Stripe is not configured. Add STRIPE_SECRET_KEY to your environment variables."
    );
  }
  if (!cachedStripe) {
    cachedStripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  }
  return cachedStripe;
}

export function resolveStripePriceId(planTier: PlanTierId): string | null {
  const envKey = PLANS[planTier].stripePriceEnvKey;
  if (!envKey) return null;
  return process.env[envKey] ?? null;
}

export function resolvePlanTierFromPriceId(priceId: string | null | undefined): PlanTierId {
  if (!priceId) return "FREE";
  if (priceId === process.env.STRIPE_PRICE_SCALE_MONTHLY) return "SCALE";
  if (priceId === process.env.STRIPE_PRICE_PRO_MONTHLY) return "PRO";
  return "FREE";
}

export async function getOrCreateStripeCustomer(params: {
  workspaceId: string;
  workspaceName: string;
  email: string;
  existingCustomerId?: string | null;
}): Promise<string> {
  if (params.existingCustomerId) {
    return params.existingCustomerId;
  }

  const stripe = getStripe();
  const customer = await stripe.customers.create({
    email: params.email,
    name: params.workspaceName,
    metadata: { workspaceId: params.workspaceId },
  });

  return customer.id;
}
