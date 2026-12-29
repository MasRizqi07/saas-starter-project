# LedgerOps Design System & Architecture

> **Visual Direction:** Swiss Editorial Crisp Paper
> **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 2`
> **Differentiation Anchor:** Warm paper-to-obsidian canvas, `1px` architectural hairline ledger rules, deep Pine (`#0F5E4D` / `#34D399`) single deliberate accent, Fraunces editorial display typography, and tabular IBM Plex Mono operational codes.

## 1. Visual Reference (Live Verified Renders)

| Light Theme | Dark Theme |
| :---: | :---: |
| ![Overview Light](docs/screenshots/05-dashboard-overview-light.png) | ![Overview Dark](docs/screenshots/05b-dashboard-overview-dark.png) |

---

## 2. Verified Color Tokens (20/20 WCAG 2.2 AA/AAA Pairs)

Every pairing below was verified mathematically via `antislop-human/contrast-check.py`:

### Core Surfaces, Ink & Accent

| Semantic Token | Light Mode (Default) | Dark Mode (`.dark`) | Verified Ratio | Role |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FAFAF8` | `#0D1012` | Base canvas | Page ground plane |
| `--bg-surface` | `#FFFFFF` | `#14191D` | Card/panel plane | Separated by `1px` hairline border |
| `--bg-subtle` | `#F2F2EE` | `#1C2329` | Secondary strip | Table headers, quiet wells |
| `--text-primary` | `#111315` | `#F2F4F3` | `17.82:1` (L) / `17.28:1` (D) | Headlines, body, key values |
| `--text-secondary` | `#4B525A` | `#A3ABB2` | `7.57:1` (L) / `8.21:1` (D) | Captions, metadata, labels |
| `--accent-primary` | `#0F5E4D` | `#34D399` | `7.36:1` (L) / `9.93:1` (D) | Primary CTAs, active nav marker, focus ring |
| `--accent-foreground` | `#FFFFFF` | `#0D1012` | `7.70:1` (L) / `9.93:1` (D) | Text on accent fill |
| `--status-danger` | `#B91C1C` | `#F87171` | `6.19:1` (L) / `6.90:1` (D) | Destructive actions, inline form errors |
| `--border-hairline` | `#D8DDD9` | `#273138` | Structural rules | Card edges, table rows, section dividers |

### Semantic Status Badges

| Status Pair | Light (`fg` on `bg`) | Verified Light Ratio | Dark (`fg` on `bg`) | Verified Dark Ratio |
| :--- | :--- | :--- | :--- | :--- |
| Accent (`Active`) | `#0F5E4D` on `#E6F2EF` | `6.71:1` PASS | `#34D399` on `#122922` | `8.00:1` PASS |
| Success (`Done`) | `#166534` on `#DCFCE7` | `6.49:1` PASS | `#4ADE80` on `#0F291C` | `8.90:1` PASS |
| Warning (`High / Review`) | `#9A3412` on `#FFEDD5` | `6.38:1` PASS | `#FBBF24` on `#2C200B` | `9.54:1` PASS |
| Danger (`At Risk / Urgent`) | `#B91C1C` on `#FEE2E2` | `5.30:1` PASS | `#F87171` on `#321316` | `6.12:1` PASS |
| Info (`In Progress / Admin`) | `#1D4ED8` on `#DBEAFE` | `5.49:1` PASS | `#60A5FA` on `#11233B` | `6.22:1` PASS |

---

## 3. Typography

- **Display (`--font-display`):** `Fraunces` (`500`, `600`, `700`) for marketing hero and page headers (`clamp(2.125rem, 4.4vw, 3.65rem)` hero, `clamp(1.5rem, 2.4vw, 2.125rem)` page titles).
- **UI & Body (`--font-sans`):** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`), base `16px`, line-height `1.55`, max prose measure `65ch`.
- **Operational Data (`--font-mono`):** `IBM Plex Mono` (`400`, `500`) with `font-variant-numeric: tabular-nums` on project codes, KPIs, budgets, and dates.

---

## 4. Spacing, Radius, Theme Switch & Motion Caps

- **Radius Hierarchy:** `4px` (`--radius-sm`) for inputs and status badges, `8px` (`--radius-md`) for buttons and cards, `12px` (`--radius-lg`) for dialogs and sheets. Zero blanket pill styling.
- **Elevation:** `1px solid var(--border-hairline)` by default; soft shadow reserved strictly for floating overlays (dialogs, sheets, dropdowns, toasts).
- **Glassmorphism & Glow:** `0` glassmorphic layers and `0` decorative glows.
- **Single-Frame Theme Switching:** `ThemeProvider` applies `.theme-switching` during class toggle to snap all Light/Dark tokens synchronously in one frame without desynchronized button fades.
- **Motion (`MOTION 2`):** `150ms` state transitions, `280ms` restrained reveal (`transform`/`opacity` only), fully disabled under `prefers-reduced-motion: reduce`.

---

## 5. Responsive Breakpoints

- **Mobile (`360px - 639px`):** Single column stack, compact header with labeled `Menu` Radix Sheet trigger, `min-h-11` (`44px`) touch targets, wrapped KPI `<dd>` values, horizontal scroll wrappers on dense data tables.
- **Tablet (`640px - 1023px`):** Two-column operational grids, collapsible desktop sidebar rail.
- **Desktop (`1024px - 1440px+`):** Persistent collapsible sidebar (`252px` expanded / `74px` icon rail) with `overflow-hidden`, `max-w-7xl` content frame.
