# Contributing to LedgerOps

Thank you for contributing to LedgerOps. Follow this workflow to keep architecture, security, accessibility, and tests consistent across every change.

---

## 1. Local Development Setup

1. Ensure Node.js `22+`, `pnpm`, and Docker Desktop are installed.
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Boot the local PostgreSQL 16 + Supabase GoTrue Auth + Nginx stack:
   ```bash
   docker compose up -d
   ```
4. Configure `.env.local` (see `README.md` or `env.example`), then sync Prisma and RLS policies:
   ```bash
   pnpm exec prisma db push
   docker exec -i ledgerops-db psql -v ON_ERROR_STOP=1 -U postgres -d ledgerops < supabase/migrations/202612270001_rls_policies.sql
   ```
5. Start the development server:
   ```bash
   pnpm run dev
   ```

---

## 2. Engineering & Design Guardrails

- **Package Manager:** Use `pnpm` exclusively. Do not commit `package-lock.json`.
- **Next.js 16 Boundary:** Keep request session refreshing in `src/proxy.ts` (`export async function proxy`). Do not recreate `src/middleware.ts`.
- **Multi-Tenant Safety:** Every Server Action and Route Handler must call `requireWorkspaceContext(minRole)` (or validate workspace membership server-side) and scope queries by `workspaceId`.
- **Transactional Projections:** Any write affecting projects, deliverables, or clients must append a `WorkspaceEvent` and update projections inside `prisma.$transaction(...)`.
- **RLS Parity:** Every new model in `prisma/schema.prisma` must use lowercase snake_case `@@map` / `@map` names and include matching RLS policies in `supabase/migrations/`.
- **UI & Accessibility:** Follow `DESIGN.md` tokens, verify new color combinations with `contrast-check.py`, provide empty/loading/error states (`StatePanel`), keep interactive targets `>= 44x44px`, and avoid em dashes (`U+2014`) in UI copy.

---

## 3. Rebranding / White-Labeling

All brand name, tagline, support email, and plan quota definitions live in `src/config/brand.ts`. Edit that single file to rename the product across navigation, metadata, legal templates, and pricing pages.

---

## 4. Required Pull Request Verification Gate

Run every check below and confirm exit code `0` before opening a pull request:

```bash
pnpm run db:validate
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
```

When modifying end-to-end user flows or layouts, also start the production server and run the Playwright E2E suite:

```bash
pnpm exec next start -p 3100 -H 127.0.0.1
pnpm run test:e2e
```
