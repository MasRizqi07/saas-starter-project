# LedgerOps Architecture Guide

This document details the technical architecture, multi-tenant data model, Row-Level Security (RLS) design, CQRS projection pipeline, and billing invariants powering LedgerOps.

---

## 1. Request Lifecycle & Security Boundaries

LedgerOps separates coarse network gating from strict tenant authorization:

1. **Network Proxy (`src/proxy.ts`):** Uses the Next.js 16 `proxy(request)` convention on the Node.js runtime to refresh Supabase Auth cookies (`@supabase/ssr`) and redirect unauthenticated requests on `/dashboard/:path*` to `/login?next=...` (returning `401` JSON on `/api/workspaces/*`). Public routes (`/`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/terms`, `/privacy`, `/invite/[token]`) remain directly reachable, and `/api/stripe/webhook` bypasses cookie auth in favor of cryptographic Stripe signature verification.
2. **Data Access Layer (`src/lib/dal/auth.ts`, `src/lib/dal/rbac.ts`):** Every protected Server Component, Server Action, and Route Handler verifies user identity via `supabase.auth.getUser()`, resolves the active workspace from `workspace_memberships` in PostgreSQL, and enforces minimum role thresholds (`VIEWER < MEMBER < ADMIN < OWNER`). Client-supplied workspace IDs, roles, prices, and mutable `user_metadata` claims are never trusted for authorization.
3. **Database Defense in Depth (`supabase/migrations/202612270001_rls_policies.sql`):** All 12 tables in `public` enable PostgreSQL Row-Level Security. Policies target `TO authenticated`, cache `(select auth.uid())` in a subselect for query-plan efficiency, and pair `USING` with `WITH CHECK` on every `UPDATE` policy.

---

## 2. Multi-Tenant Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ workspace_memberships : "belongs to"
    workspaces ||--o{ workspace_memberships : "has members"
    workspaces ||--o{ workspace_invitations : "issues"
    workspaces ||--o{ clients : "owns"
    workspaces ||--o{ projects : "scopes"
    clients ||--o{ projects : "linked to"
    projects ||--o{ tasks : "contains"
    workspaces ||--|| subscriptions : "billed via"
    workspaces ||--o{ workspace_events : "appends"
    workspaces ||--|| workspace_metrics_projections : "materializes"
    projects ||--|| project_health_projections : "materializes"
    users ||--o{ projects : "owns"
    users ||--o{ tasks : "assigned"
    users ||--o{ workspace_events : "triggers"
```

All tables follow lowercase `snake_case` SQL naming via Prisma `@@map` / `@map`, with composite indexes on hot read predicates:
- `projects(workspace_id, status, updated_at)` and `projects(workspace_id, client_id)`
- `tasks(project_id, status, position)` and `tasks(workspace_id, status)`
- `clients(workspace_id, status)`
- `workspace_events(workspace_id, created_at)` and `workspace_events(workspace_id, entity_type, entity_id)`

---

## 3. RBAC Permission Matrix

| Capability | VIEWER | MEMBER | ADMIN | OWNER |
| :--- | :---: | :---: | :---: | :---: |
| View overview, projects, clients, team, billing, activity | Yes | Yes | Yes | Yes |
| Export workspace projects CSV (formula-sanitized) | Yes | Yes | Yes | Yes |
| Create / edit clients, projects, and deliverables | No | Yes | Yes | Yes |
| Delete projects or clients | No | No | Yes | Yes |
| Invite members, revoke invites, change non-owner roles | No | No | Yes | Yes |
| Manage workspace settings and Stripe billing | No | No | Yes | Yes |
| Promote/demote owners or delete workspace | No | No | No | Yes |

Invariant enforced in `canRemoveOrDemoteMember()`: a workspace must always retain at least one `OWNER`.

---

## 4. CQRS Event Stream & Read-Model Projections

Rather than computing dashboard totals with N+1 counts on every page load or falling back to mock values, LedgerOps maintains explicit read models in `src/lib/projections/workspace-metrics.ts`:

```mermaid
sequenceDiagram
    participant UI as Client / Server Action
    participant TX as Prisma $transaction
    participant Write as Write Tables (projects, tasks, clients)
    participant Stream as workspace_events
    participant Read as Read Models (metrics & project_health)

    UI->>TX: Mutate project / task / client
    TX->>Write: Validate quota & commit row write
    TX->>Stream: Append immutable WorkspaceEvent
    TX->>Read: Upsert ProjectHealthProjection
    TX->>Read: Upsert WorkspaceMetricsProjection (version + 1)
    TX-->>UI: Commit & revalidatePath('/dashboard')
```

- **Atomic Consistency:** Event appends and projection upserts execute inside the same database transaction as the domain write.
- **Deterministic Rebuild:** `rebuildWorkspaceProjection(workspaceId)` replays current write state into both `project_health_projections` and `workspace_metrics_projections` idempotently.
- **Zero Drift:** Pure calculation helpers (`computeProjectHealthStats`, `computeWorkspaceMetricsStats`) are unit-tested independently in `tests/projections.test.ts`.

---

## 5. Stripe Billing & Webhook Idempotency

- **Lazy Initialization (`src/lib/stripe.ts`):** `getStripe()` initializes only when `isStripeConfigured()` confirms `STRIPE_SECRET_KEY` is present. Local environments without Stripe keys stay operational and render an explicit configuration notice on `/dashboard/billing`.
- **Server-Authoritative Pricing:** Clients submit only `planTier` (`PRO` or `SCALE`). Price IDs resolve exclusively on the server via `STRIPE_PRICE_PRO_MONTHLY` and `STRIPE_PRICE_SCALE_MONTHLY`.
- **Webhook Deduplication (`/api/stripe/webhook`):**
  1. Verifies `stripe-signature` against raw `request.text()`.
  2. Checks `stripe_webhook_events.id` for duplicate Stripe retries.
  3. Inserts the event ID + SHA-256 payload hash, updates `subscriptions` and `workspaces.plan_tier`, and appends a `billing.*` `WorkspaceEvent` atomically inside one transaction.

---

## 6. Local Docker Parity

`docker-compose.yml` mirrors production Supabase semantics locally:
- `ledgerops-db` (`postgres:16-alpine` on port `54322`): boots `docker/postgres/init.sql` with `auth` schema, `anon`/`authenticated`/`service_role` roles, and `auth.uid()` so the exact production RLS SQL applies cleanly.
- `ledgerops-auth` (`supabase/gotrue:v2.164.0`): real Supabase GoTrue authentication server with email/password signup, JWT issuance, and TOTP MFA enrollment enabled.
- `ledgerops-gateway` (`nginx:alpine` on port `54321`): routes `/auth/v1/*` to GoTrue with deduplicated CORS headers (`proxy_hide_header`).
