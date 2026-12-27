<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Repository Operating Rules

- **Package Manager:** Use `pnpm` exclusively (`pnpm-lock.yaml`). Do not add `package-lock.json`.
- **Request Boundary (Next.js 16):** Use `src/proxy.ts` exporting `proxy(request)`. Do not recreate `src/middleware.ts`.
- **Database & ORM (Prisma 7):** `src/lib/prisma.ts` uses `@prisma/adapter-pg` with `pg.Pool`. Keep `prisma.config.ts` aligned with `POSTGRES_URL_NON_POOLING ?? DATABASE_URL`. Apply RLS policies in `supabase/migrations/` for every new table in `public`.
- **UI & Design Direction:** Read `DESIGN.md` before changing any interface. Follow Swiss Editorial Crisp Paper tokens (`ENERGY 2 / RHYTHM 2 / MOTION 2`) and Anti-Slop v4.1.0 rules.
- **Verification Gate:** Before claiming work complete, run:
  ```bash
  pnpm run db:validate
  pnpm run typecheck
  pnpm run lint
  pnpm run test
  pnpm run build
  ```
