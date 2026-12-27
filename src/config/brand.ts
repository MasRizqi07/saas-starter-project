export type PlanTierId = "FREE" | "PRO" | "SCALE";

export interface PlanDefinition {
  id: PlanTierId;
  name: string;
  monthlyPriceUsd: number;
  summary: string;
  projectLimit: number;
  seatLimit: number;
  features: readonly string[];
  stripePriceEnvKey: "STRIPE_PRICE_PRO_MONTHLY" | "STRIPE_PRICE_SCALE_MONTHLY" | null;
}

// Single source of truth for rebranding; update here to rename the product across UI and metadata.
export const BRAND = {
  name: "LedgerOps",
  wordmarkNote: "Replace with approved brand logomark before public launch",
  tagline: "Client project operations, deliverable tracking, and workspace billing in one ledger.",
  supportEmail: "support@ledgerops.example",
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
} as const;

export const PLANS: Record<PlanTierId, PlanDefinition> = {
  FREE: {
    id: "FREE",
    name: "Starter",
    monthlyPriceUsd: 0,
    summary: "For solo operators running active client engagements.",
    projectLimit: 3,
    seatLimit: 2,
    stripePriceEnvKey: null,
    features: [
      "Up to 3 active projects",
      "Up to 2 workspace seats",
      "Client directory and deliverable checklist",
      "Workspace activity ledger",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Studio",
    monthlyPriceUsd: 39,
    summary: "For agencies managing parallel client scopes and billing.",
    projectLimit: 25,
    seatLimit: 10,
    stripePriceEnvKey: "STRIPE_PRICE_PRO_MONTHLY",
    features: [
      "Up to 25 active projects",
      "Up to 10 workspace seats with RBAC",
      "CSV ledger exports and client tagging",
      "Stripe customer portal and invoice sync",
    ],
  },
  SCALE: {
    id: "SCALE",
    name: "Operations",
    monthlyPriceUsd: 119,
    summary: "For multi-team firms coordinating larger portfolios.",
    projectLimit: 250,
    seatLimit: 50,
    stripePriceEnvKey: "STRIPE_PRICE_SCALE_MONTHLY",
    features: [
      "Up to 250 active projects",
      "Up to 50 workspace seats with audit logs",
      "Dedicated project health projections",
      "Priority onboarding and billing controls",
    ],
  },
};

export const PLAN_LIST: readonly PlanDefinition[] = [
  PLANS.FREE,
  PLANS.PRO,
  PLANS.SCALE,
];
