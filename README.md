# LedgerOps

Multi-tenant B2B project, client, and workspace operations SaaS built with Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Prisma 7, Supabase Auth + PostgreSQL RLS, and Stripe Billing.

## Core Capabilities

- **Multi-Tenant Workspaces & RBAC:** Server-verified Owner, Admin, Member, and Viewer roles with PostgreSQL Row-Level Security (`supabase/migrations/202612270001_rls_policies.sql`), workspace switcher, and shareable team invitations (`/invite/[token]`).
- **Projects, Deliverables & Clients:** Full CRUD for clients, scoped projects with sequential codes (`PRJ-001`), task lists with live completion tracking, and sanitized CSV ledger exports (`/api/workspaces/export/projects`).
- **CQRS Event Stream & Read-Model Projections:** Every mutation records a `WorkspaceEvent` and updates `WorkspaceMetricsProjection` and `ProjectHealthProjection` atomically inside a Prisma transaction.
- **Stripe Billing & Plan Quotas:** Server-enforced active project and seat quotas, Checkout & Customer Portal API routes, and idempotent webhook processing via `StripeWebhookEvent`.
- **Authentication & Account Security:** Email/password, Google OAuth, password reset flow, and Supabase TOTP MFA enrollment in Settings.
- **Swiss Editorial Crisp Paper UI:** Light-first default with a working zero-FOUC dark theme toggle, WCAG 2.2 AA verified contrast tokens, keyboard navigation, and mobile drawer reflow.

## Quick Start

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Configure environment variables:
   ```bash
   cp env.example .env.local
   ```
   Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`), and `POSTGRES_PRISMA_URL` / `POSTGRES_URL_NON_POOLING` (or `DATABASE_URL`). Stripe variables are optional for local development; billing routes report a clear configuration status until set.
3. Generate Prisma client and push migrations:
   ```bash
   pnpm run db:generate
   pnpm exec prisma migrate dev
   ```
   Apply `supabase/migrations/202612270001_rls_policies.sql` in Supabase SQL Editor or via Supabase CLI to enable Row-Level Security on all `public` tables.
4. Run locally:
   ```bash
   pnpm run dev
   ```

## Scripts

- `pnpm run dev`: Start Next.js development server
- `pnpm run typecheck`: Run TypeScript strict check (`tsc --noEmit`)
- `pnpm run lint`: Run ESLint
- `pnpm run test`: Run Vitest unit and component tests
- `pnpm run build`: Generate Prisma client and build Next.js production bundle
- `pnpm run db:validate`: Validate `prisma/schema.prisma`
- `pnpm run db:seed`: Seed a sample development workspace (`prisma/seed.ts`)

## Rebranding

Update `src/config/brand.ts` to customize the product name, support email, and plan limits across navigation, metadata, and pricing pages.
