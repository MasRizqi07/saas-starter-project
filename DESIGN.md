# LedgerOps Design System & Architecture

> **Visual Direction:** Swiss Editorial Crisp Paper
> **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 2`
> **Differentiation Anchor:** Warm paper-to-obsidian canvas, `1px` architectural hairline ledger rules, deep Pine (`#0F5E4D` / `#34D399`) single deliberate accent, Fraunces editorial display typography, and tabular IBM Plex Mono operational codes.

## 1. Verified Color Tokens (WCAG 2.2 AA/AAA)

All primary and secondary pairs were verified with `antislop-human/contrast-check.py`:

| Semantic Token | Light Mode (Default) | Dark Mode (`.dark`) | Verified Text Contrast | Role |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FAFAF8` | `#0D1012` | Base canvas | Page ground plane |
| `--bg-surface` | `#FFFFFF` | `#14191D` | Card/panel plane | Separated by `1px` hairline border |
| `--bg-subtle` | `#F2F2EE` | `#1C2329` | Secondary strip | Table headers, quiet wells |
| `--text-primary` | `#111315` | `#F2F4F3` | `17.82:1` (Light) / `17.28:1` (Dark) | Headlines, body, key values |
| `--text-secondary` | `#4B525A` | `#A3ABB2` | `7.57:1` (Light) / `8.21:1` (Dark) | Captions, metadata, labels |
| `--accent-primary` | `#0F5E4D` | `#34D399` | `7.36:1` (Light) / `9.93:1` (Dark) | Primary CTAs, active nav marker, focus ring |
| `--accent-foreground` | `#FFFFFF` | `#0D1012` | `7.70:1` (Light) / `9.93:1` (Dark) | Text on accent fill |
| `--status-danger` | `#B91C1C` | `#F87171` | `6.19:1` (Light) / `6.90:1` (Dark) | Destructive actions, form errors |
| `--border-hairline` | `#D8DDD9` | `#273138` | Structural rules | Card edges, table rows, section dividers |

## 2. Typography

- **Display (`--font-display`):** `Fraunces` (`500`, `600`, `700`) for marketing hero and page headers.
- **UI & Body (`--font-sans`):** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`), base `16px`, line-height `1.55`, max prose measure `65ch`.
- **Operational Data (`--font-mono`):** `IBM Plex Mono` (`400`, `500`) with `font-variant-numeric: tabular-nums` on project codes, KPIs, budgets, and dates.

## 3. Spacing, Radius & Motion Caps

- **Radius Hierarchy:** `4px` (`--radius-sm`) for inputs and status tags, `8px` (`--radius-md`) for buttons and cards, `12px` (`--radius-lg`) for modals and drawers. No blanket pill shapes.
- **Elevation:** `1px solid var(--border-hairline)` by default; soft shadow reserved strictly for floating overlays (dialogs, sheets, dropdowns, toasts).
- **Glassmorphism & Glow:** `0` glassmorphic layers and `0` decorative glows.
- **Motion (`MOTION 2`):** `150ms` state transitions, `250ms` staggered section reveal (`60ms` step) using `transform`/`opacity` only, fully disabled under `prefers-reduced-motion: reduce`.

## 4. Technical Architecture

- **Framework:** Next.js `16.2.9` App Router + React `19.2.4` + TypeScript `5`.
- **Request Boundary:** `src/proxy.ts` refreshes Supabase Auth cookies and guards `/dashboard/:path*` and `/api/workspaces/:path*`.
- **Data Access Layer (DAL):** `src/lib/dal/*` verifies user identity via `supabase.auth.getUser()`, resolves workspace membership & RBAC roles from PostgreSQL, and validates all mutations with Zod.
- **Database & Projections:** PostgreSQL (Supabase) via Prisma `7.8.0` + `@prisma/adapter-pg` + RLS SQL migrations (`supabase/migrations/`). Write operations emit `WorkspaceEvent` rows and update `WorkspaceMetricsProjection` and `ProjectHealthProjection` atomically in the same transaction.
- **Billing:** Lazy-initialized Stripe client (`src/lib/stripe.ts`), server-authoritative plan price mapping, and idempotent webhook processing via `StripeWebhookEvent`.
