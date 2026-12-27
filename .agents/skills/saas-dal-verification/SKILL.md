---
name: saas-dal-verification
description: "Verify multi-tenant DAL authorization, Prisma 7 adapter usage, Supabase RLS SQL alignment, CQRS projection updates, and Stripe webhook idempotency in this repository."
---

# SaaS DAL & Projection Verification

Use this project-local skill whenever modifying `prisma/schema.prisma`, `src/lib/dal/*`, `src/actions/*`, `src/lib/projections/*`, or `src/app/api/stripe/*`.

## Required Invariants

1. **Tenant Scoping & RBAC:** Every Server Action and Route Handler calls `requireWorkspaceContext(minRole)` or verifies `workspaceId` ownership before reading or mutating `Client`, `Project`, `Task`, `WorkspaceInvitation`, or `Subscription` rows. Never trust client-supplied `workspaceId`, prices, or `user_metadata` roles.
2. **Transactional Projections:** Mutations that change projects, tasks, or clients must execute inside `prisma.$transaction(...)`, append a `WorkspaceEvent`, and sync `ProjectHealthProjection` / `WorkspaceMetricsProjection`.
3. **SQL Naming & RLS Parity:** Every new Prisma model must declare lowercase `@@map("...")` and snake_case `@map("...")` columns plus a matching `ENABLE ROW LEVEL SECURITY` policy in `supabase/migrations/` using `TO authenticated`, `(select auth.uid())`, and both `USING` and `WITH CHECK` on `UPDATE`.
4. **Stripe Idempotency:** Webhook handlers verify `stripe-signature` against raw `request.text()` and deduplicate by `StripeWebhookEvent.id` inside a transaction.

## Verification Sequence

```bash
pnpm run db:validate
pnpm run db:generate
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
```
