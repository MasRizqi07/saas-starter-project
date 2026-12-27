import { afterEach, describe, expect, it } from "vitest";
import { isStripeConfigured } from "@/lib/env";
import {
  resolvePlanTierFromPriceId,
  resolveStripePriceId,
} from "@/lib/stripe";

describe("Stripe Configuration & Server-Authoritative Plan Mapping", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("detects unconfigured vs configured Stripe secret keys safely", () => {
    delete process.env.STRIPE_SECRET_KEY;
    expect(isStripeConfigured()).toBe(false);

    process.env.STRIPE_SECRET_KEY = "sk_test_12345";
    expect(isStripeConfigured()).toBe(true);
  });

  it("maps server price IDs to plan tiers without trusting arbitrary IDs", () => {
    process.env.STRIPE_PRICE_PRO_MONTHLY = "price_pro_live";
    process.env.STRIPE_PRICE_SCALE_MONTHLY = "price_scale_live";

    expect(resolveStripePriceId("FREE")).toBeNull();
    expect(resolveStripePriceId("PRO")).toBe("price_pro_live");
    expect(resolveStripePriceId("SCALE")).toBe("price_scale_live");

    expect(resolvePlanTierFromPriceId("price_pro_live")).toBe("PRO");
    expect(resolvePlanTierFromPriceId("price_scale_live")).toBe("SCALE");
    expect(resolvePlanTierFromPriceId("price_spoofed")).toBe("FREE");
  });
});
