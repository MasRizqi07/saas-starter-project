# LedgerOps

Multi-tenant B2B project, client, and workspace operations SaaS built with Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Prisma 7, PostgreSQL 16 with Row-Level Security, Supabase Auth, and Stripe Billing.

Designed with the **Swiss Editorial Crisp Paper** system (`ENERGY 2 / RHYTHM 2 / MOTION 2`), mathematically verified WCAG 2.2 AA/AAA contrast across Light and Dark themes, transactional CQRS read-model projections, and a self-contained local Docker development stack.

---

## Visual Tour

### Public Landing (Light & Dark Themes)

| Light Theme (Default) | Dark Theme (Single-Frame Toggle) |
| :---: | :---: |
| ![LedgerOps Landing Light](docs/screenshots/01-landing-light.png) | ![LedgerOps Landing Dark](docs/screenshots/02-landing-dark.png) |

### Authenticated Workspace Overview (Live CQRS Projections)

| Workspace Overview (Light) | Workspace Overview (Dark) |
| :---: | :---: |
| ![Workspace Overview Light](docs/screenshots/05-dashboard-overview-light.png) | ![Workspace Overview Dark](docs/screenshots/05b-dashboard-overview-dark.png) |

### Core B2B Operations Modules

| Projects Ledger & Quota Enforcement | Project Detail & Deliverables Health |
| :---: | :---: |
| ![Projects Ledger](docs/screenshots/06-projects-ledger.png) | ![Project Detail](docs/screenshots/08-project-detail.png) |

| Clients Directory & Scope Totals | Team Access & RBAC Invitations |
| :---: | :---: |
| ![Clients Directory](docs/screenshots/07-clients-directory.png) | ![Team and Roles](docs/screenshots/09-team-rbac.png) |

| CQRS Activity & Audit Ledger | Billing & Live Plan Quota Console |
| :---: | :---: |
| ![Activity Ledger](docs/screenshots/10-activity-ledger.png) | ![Billing and Plans](docs/screenshots/11-billing-plans.png) |

### Security, Authentication & Mobile Reflow (`375px`)

| Account Security & Live TOTP MFA | Split Editorial Sign-In |
| :---: | :---: |
| ![Settings and MFA](docs/screenshots/13-settings-security.png) | ![Sign In](docs/screenshots/04-auth-login.png) |

| Mobile Navigation Sheet (`375px`) | Mobile Dashboard Overview (`375px`) |
| :---: | :---: |
| ![Landing Mobile Drawer](docs/screenshots/03-landing-mobile.png) | ![Dashboard Mobile](docs/screenshots/12-dashboard-mobile.png) |

---

## Core Capabilities

- **Multi-Tenant Workspaces & RBAC:** Server-authoritative `OWNER`, `ADMIN`, `MEMBER`, and `VIEWER` roles backed by PostgreSQL Row-Level Security ([202612270001_rls_policies.sql](supabase/migrations/202612270001_rls_policies.sql)), last-owner protection, workspace switcher, and 7-day expiring invite links (`/invite/[token]`).
- **Clients, Projects & Deliverables:** Scoped client directory, sequential project codes (`PRJ-001`), server-enforced plan quotas, task workflows (`TODO -> IN_PROGRESS -> REVIEW -> DONE`), and CSV formula-injection-safe exports (`/api/workspaces/export/projects`).
- **Transactional CQRS Read-Model Projections:** Every write transaction appends an immutable `WorkspaceEvent` and synchronously recalculates `WorkspaceMetricsProjection` and `ProjectHealthProjection`, eliminating N+1 dashboard queries and fabricated metrics.
- **Stripe Billing & Idempotent Webhooks:** Lazy-initialized Stripe client (`src/lib/stripe.ts`), server-authoritative plan-to-price mapping, Checkout and Customer Portal routes, and `StripeWebhookEvent` deduplication.
- **Authentication & MFA:** Email/password, Google OAuth, password reset flow (`/forgot-password`, `/reset-password`), Next.js 16 `src/proxy.ts` session refresh, and TOTP authenticator app enrollment in Settings.
- **Local Docker Parity:** Full `docker-compose.yml` running PostgreSQL 16, Supabase GoTrue Auth, and an Nginx API gateway for zero-cloud local development and Playwright E2E testing.

---

## System Architecture

```mermaid
flowchart TB
    Browser["Browser Client\n(Next.js 16 RSC + Client Leaves)"]
    Proxy["src/proxy.ts (Node.js Runtime)\nSession Refresh + Coarse Route Gate"]
    DAL["Data Access Layer (src/lib/dal/*)\nAuthN (getUser) + RBAC + Zod Validation"]
    Actions["Server Actions & Route Handlers\nProjects, Tasks, Clients, Team, Billing, CSV"]
    Proj["CQRS Projection Sync\n(Atomic Prisma $transaction)"]
    PG["PostgreSQL 16 + Prisma 7 (@prisma/adapter-pg)\n12 Tenant-Isolated Tables + RLS Policies"]
    Auth["Supabase Auth (Cloud or Local Docker GoTrue)"]
    Stripe["Stripe API + Signed Webhooks"]

    Browser --> Proxy --> DAL --> Actions
    Actions --> PG
    Actions --> Proj --> PG
    Browser --> Auth
    Actions --> Stripe
    Stripe -->|"Idempotent Webhook"| Actions
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete database ERD, RLS matrix, projection rebuild mechanics, and security boundaries.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework & UI | Next.js `16.2.9` (App Router, Turbopack), React `19.2.4`, TypeScript `5` |
| Styling & Primitives | Tailwind CSS `4`, Radix UI (`dialog`, `dropdown-menu`, `select`, `tabs`, `tooltip`), Framer Motion `12` |
| Database & ORM | PostgreSQL `16`, Prisma `7.8.0` (`@prisma/adapter-pg` + `pg.Pool`), SQL RLS migrations |
| Auth & Billing | Supabase Auth (`@supabase/ssr`), Stripe `22.3.0`, Zod `3` |
| Testing & QA | Vitest `3`, React Testing Library, Playwright (`@playwright/test`) |
| Local Infrastructure | Docker Compose (`postgres:16-alpine`, `supabase/gotrue:v2.164.0`, `nginx:alpine`) |

---

## Quick Start

### Option A: Local Self-Contained Docker Stack (Recommended for Dev & QA)

Requires Node.js `22+`, `pnpm`, and Docker Desktop running.

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Start local PostgreSQL 16, Supabase GoTrue Auth, and Nginx gateway:
   ```bash
   docker compose up -d
   ```
3. Copy `env.example` to `.env.local` and point to the local Docker stack:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local-hs256-anon-jwt>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-hs256-anon-jwt>
   POSTGRES_PRISMA_URL=postgresql://postgres:postgres@127.0.0.1:54322/ledgerops?schema=public
   POSTGRES_URL_NON_POOLING=postgresql://postgres:postgres@127.0.0.1:54322/ledgerops?schema=public
   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/ledgerops?schema=public
   NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
   ```
   Sign `<local-hs256-anon-jwt>` with the JWT secret in `docker-compose.yml` (`{"role":"anon","iss":"supabase"}`).
4. Push the Prisma schema and apply Row-Level Security policies:
   ```bash
   pnpm exec prisma db push
   docker exec -i ledgerops-db psql -v ON_ERROR_STOP=1 -U postgres -d ledgerops < supabase/migrations/202612270001_rls_policies.sql
   ```
5. Start the app:
   ```bash
   pnpm run dev
   ```
   Open `http://localhost:3000`.

### Option B: Hosted Supabase & Stripe

1. Copy `env.example` to `.env.local` and populate your Supabase project URL, publishable key, pooled `POSTGRES_PRISMA_URL`, direct `POSTGRES_URL_NON_POOLING`, and optional Stripe keys (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_SCALE_MONTHLY`).
2. Run `pnpm exec prisma db push` and execute [supabase/migrations/202612270001_rls_policies.sql](supabase/migrations/202612270001_rls_policies.sql) in the Supabase SQL Editor.
3. Run `pnpm run dev` or deploy to Vercel (`vercel.json` is preconfigured for `pnpm`).

---

## Scripts & Verification Gate

| Command | Purpose |
| :--- | :--- |
| `pnpm run dev` | Start local Next.js development server |
| `pnpm run build` | Generate Prisma client and build production bundle |
| `pnpm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `pnpm run lint` | Run ESLint across the repository |
| `pnpm run test` | Run Vitest unit and component tests (15 assertions across 5 suites) |
| `pnpm run test:e2e` | Run Playwright full-stack E2E QA & screenshot verification suite |
| `pnpm run db:validate` | Validate `prisma/schema.prisma` |
| `pnpm run db:generate` | Generate Prisma 7 client |
| `pnpm run db:seed` | Populate sample development workspace records (`prisma/seed.ts`) |

---

## Documentation Index

- [DESIGN.md](DESIGN.md): Swiss Editorial Crisp Paper tokens, 20-pair WCAG 2.2 AA/AAA contrast ledger, typography, and motion caps.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): Multi-tenant schema ERD, RLS security model, CQRS projection lifecycle, and Stripe idempotency.
- [docs/QA_REPORT.md](docs/QA_REPORT.md): Live QA results, defects caught and resolved, Playwright E2E coverage, and Anti-Slop v4.1.0 Delivery Gate.
- [CONTRIBUTING.md](CONTRIBUTING.md): Local setup, branching, verification checklist, and white-label rebranding via `src/config/brand.ts`.
- [AGENTS.md](AGENTS.md): Repository guardrails for AI coding agents.

## License

MIT License.
