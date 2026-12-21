# TokenPilot Design System Proposal

Date: 2026-12-21. Status: proposal for approval before Phase 3 implementation.

## Aesthetic direction

**"Precision Ledger" — an editorial financial instrument for engineers.**

A serious B2B analytics product should feel like a carefully set financial
report crossed with a developer console: warm-neutral canvas, white surfaces,
crisp ink typography, one confident cobalt accent, tabular numerals, thin
rules, and generous but disciplined whitespace. It should not look like a
default Tailwind starter or an AI-generated landing-page template.

Principles:
- **Typography carries the hierarchy**, not colored cards or micro-labels.
- **One accent token, semantic colors only where semantics exist** (success,
  warning, danger, info).
- **Borders before shadows**; shadows only for floating layers.
- **Less decoration, more data**: remove decorative pills, repeated numbered
  eyebrows and card grids; let numbers, tables and real calculations lead.
- **Distinct page archetypes**: landing (editorial), workspace form (focus),
  analytics (dense scan), report (audit document), settings (compact list).
- Keep the light theme; no dark-mode requirement in this pass (tokens remain
  theme-ready).

## Typography

Proposed faces (local self-hosted via `@fontsource`, no third-party requests;
adding one font family + mono is a justified dependency):
- **UI / display:** IBM Plex Sans (or Geist if preferred) — technical,
  trustworthy, distinct from Inter/Roboto/system defaults.
- **Data / code:** IBM Plex Mono — used only for IDs, code, storage keys and
  compact technical metadata; **not** for decorative eyebrows or every label.

Fallback stack: `'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif`.
If the owner vetoes a new font dependency, keep Inter and apply the scale/weight
rules below; the rest of the system is unchanged.

| Role | Size / line-height | Weight | Tracking | Usage |
|---|---|---|---|---|
| Display | 48 / 52 px (mobile 36/40) | 600 | -0.02em | Landing H1 only |
| H1 | 30 / 36 px (report 32/38) | 600 | -0.02em | Page title |
| H2 | 22 / 28 px | 600 | -0.015em | Major section |
| H3 | 16 / 24 px | 600 | -0.01em | Card/section title |
| Body | 15 / 24 px | 400 | 0 | Prose, descriptions |
| Body small | 13 / 20 px | 400/500 | 0 | Hints, dense UI copy |
| Label | 13 / 18 px | 500 | 0.01em | Input labels, nav |
| Caption | 12 / 18 px | 450 | 0.01em | Metadata, footnotes |
| Overline | 11 / 16 px | 500 | 0.08em uppercase | Rare metadata only, never every section |

Rules:
- No rendered content below 12px. 11px is allowed only for overline metadata.
- Three weights: 400, 500, 600. Avoid 700+ and avoid `semibold` everywhere.
- All money/counts use `font-variant-numeric: tabular-nums`; numbers align right
  in tables and metric blocks.
- Body copy max-width 65–72ch; headings balanced (`text-balance`).

## Color tokens

Replace raw hex/Tailwind utility usage in components with semantic tokens
(defined in `client/src/index.css` `@theme`).

### Core neutrals
| Token | Value | Use |
|---|---|---|
| `--color-canvas` | `#F6F7F9` | App canvas (landing alternate sections, workspace bg) |
| `--color-surface` | `#FFFFFF` | Cards, tables, dialogs |
| `--color-surface-subtle` | `#F1F3F6` | Table headers, quiet panels, hover rows |
| `--color-surface-sunken` | `#EAEEF3` | Input disabled, wells |
| `--color-ink` | `#0F172A` | Primary text |
| `--color-ink-secondary` | `#475569` | Body secondary text |
| `--color-ink-muted` | `#64748B` | Captions, metadata |
| `--color-border` | `#E2E6EC` | Default rules/borders |
| `--color-border-strong` | `#C8D0DB` | Inputs, hover borders |

### Brand / action
| Token | Value | Use |
|---|---|---|
| `--color-accent` | `#1D4ED8` | Primary buttons, links (limited), active nav text, focus |
| `--color-accent-hover` | `#1E40AF` | Hover/active |
| `--color-accent-soft` | `#EEF4FF` | Active nav bg, selected rows, subtle chips |
| `--color-accent-border` | `#C3D4FA` | Accent chip border |

### Semantic
| Token | Value | Soft | Border |
|---|---|---|---|
| `--color-success` | `#047857` | `#ECFDF5` | `#A7F3D0` |
| `--color-warning` | `#B45309` | `#FFFBEB` | `#FDE68A` |
| `--color-danger` | `#B91C1C` | `#FEF2F2` | `#FECACA` |

### Data series (single shared map for all charts/bars/icons)
| Lever | Token | Value |
|---|---|---|
| routing | `--color-series-routing` | `#1D4ED8` |
| downgrade | `--color-series-downgrade` | `#60A5FA` |
| caching | `--color-series-caching` | `#0F766E` |
| batch | `--color-series-batch` | `#64748B` |
| meterline | `--color-series-meterline` | `#94A3B8` |

Use the same map in `ContributionChart`, `OverviewPage` bars,
`SampleReportCard` and top-recommendation icon chips. Do not tint whole KPI
cards; apply semantic color to the number/badge only.

Accessibility: body text tokens ≥7:1 on canvas/surface; muted text ≥4.9:1;
never place 12px muted text on tinted `*-soft` surfaces without checking.

## Spacing, layout, radius, elevation

- **Spacing scale:** 4px base — `1=4, 2=8, 3=12, 4=16, 5=20, 6=24, 8=32, 10=40,
  12=48, 16=64`. Use 24px page gutters on mobile, 32px on desktop.
- **Containers:** Landing `max-w-[1180px]`; workspace main fluid with
  `max-w-[1280px]`; reading/prose blocks `max-w-[68ch]`; public report
  `max-w-5xl`.
- **Workspace shell:** 232px sidebar; 56px topbar; content padding 24/32px.
- **Page rhythm:** header margin-bottom 24px; section gap 24px (analytics) or
  16px (dense forms); card internal padding 20px mobile / 24px desktop.
- **Radius tokens:** `--radius-xs 4px` (badges), `--radius-sm 6px` (inputs),
  `--radius-md 8px` (buttons/selects), `--radius-lg 10px` (cards/panels),
  `--radius-xl 12px` (dialogs/popovers).
- **Elevation:** static cards have **no shadow** (border only); popovers/select
  content/`shadow-md`; dialogs `shadow-lg`; no `shadow-card` on every surface.
- **Borders:** 1px default; use rules/dividers inside cards instead of nested
  boxes; nested panels use `surface-subtle` with no border where possible.
- **Motion:** 120–160ms color/transform only; existing reduced-motion guard
  stays; no page-load choreography.

## Component contracts

### Button
- Heights: `sm 32px`, `md 36px`, `lg 40px`; horizontal padding 12/16/20px;
  radius `md` (8px); gap 8px; icon 16px.
- Variants: `primary` (accent), `secondary` (surface-subtle + border),
  `outline`, `ghost`, `destructive`, `link`.
- Focus: 2px accent ring + 2px offset. Never create button-like `<Link>` with
  custom classes; use `Button asChild`.
- Destructive actions use `destructive` or an explicit danger outline inside
  menus/dialogs; not ghost text alone unless in a compact row toolbar.

### Inputs, selects, fields
- Shared `Field` component: label (13px/500), control, hint (12px muted),
  error (12px danger with icon), `aria-describedby`/`aria-invalid` wiring.
- Controls: height 36px, radius 6px, border `border-strong` on hover, 2px accent
  focus ring; consistent placeholder color.
- One select implementation: Radix Select (styled matching 36px/6px) everywhere
  including New Analysis; keep native select only if identical styling and
  keyboard behavior are verified.
- Checkbox/radio: shared 16px custom-styled control with visible focus ring and
  8px label gap; no raw browser checkbox in branded panels.

### Card / panel
- Radius 10px, 1px border, white surface, no shadow.
- `CardHeader` padding 20/24px 20/24px 12px; `CardContent` 24px; `CardFooter`
  border-top, 16/24px.
- Never put a Card inside a Card unless it is a distinct interactive item;
  prefer divider-separated sections.

### Tables
- One overflow wrapper (fix double wrappers).
- Header: 12px, weight 500, sentence case or 11px uppercase with 0.06em
  tracking; `surface-subtle` background; 40px height.
- Rows: 44–52px min height; horizontal padding 16px; numeric columns right
  aligned tabular; hover row `surface-subtle`.
- Responsive: below `md`, render a dedicated card/list row layout or priority
  columns; never hide provenance/verification/security metadata.
- Row actions: icon buttons 36px with 44px touch target via spacing; visible
  hover/focus; accessible names include row identifier.

### Dialogs / sheets
- Width variants: `sm 420px`, `md 560px`, `lg 760px`; radius 12px; padding 24px;
  overlay `slate-900/40`; title 18px/600; description 14px; footer buttons right
  aligned, stacked on mobile.
- Close button 36px target, does not overlap scrollable content; body scrolls
  inside dialog while header remains visible.

### Metric / stat
- One shared `Metric` component used by Overview, Report, Pricing summary and
  Router selected result.
- Structure: label (12px muted), value (28px/600 tabular), optional delta/hint
  (12–13px), optional icon chip; white card, optional semantic value color.
- Savings is the primary metric: larger (32px) and placed first or emphasized
  in report/overview; supporting metrics step down in scale.

### Navigation
- Marketing header: 64px, border-bottom, wordmark + 3 links + one primary CTA;
  remove duplicate "Open workspace" + "Analyze" pair on desktop or demote one.
- Workspace sidebar: 232px; section label 11px overline; nav items 36px/8px
  radius; active = accent-soft bg + accent text + 2px inset left indicator;
  Settings grouped under a utility divider; disclaimer reduced to a compact
  info row.
- Topbar: 56px; breadcrumb/page label left; context action right; do not show
  "New analysis" while already on `/app/new`.

### Loading / empty / error / success
- **Loading:** layout-matched skeletons (table rows match columns; report charts
  match 240px panels); text label with `aria-busy`; 15s "taking longer" note for
  long requests.
- **Empty:** reuse `EmptyState` (icon in quiet square, 16px title, 14px
  description max 60ch, primary + optional secondary action); no ad-hoc centered
  cards.
- **Error:** section/page errors use `Alert` with title, message, recovery
  button and request id if available; field errors inline with `aria-invalid`
  and focus management; never collapse error into empty state.
- **Success:** use Alert/status region for confirmations; preserve focus; no
  bare colored paragraphs.

### Charts
- Shared palette above; 240px height desktop, 200px mobile; axis labels 12px
  muted; grid `border` color; no animation by default (respect reduced motion);
  tooltip white surface with border; include accessible summary and optional
  visually available data table next to/hidden under chart.
- All money labels use `formatUsd`; compact axis labels use `formatUsdCompact`.

### Print / report
- Add `@page { margin: 16mm; }`; print body white, cards border `#D9DEE5`, no
  shadows/tinted backgrounds; hide navigation, share actions, lead forms and
  CTAs with `.print-hidden`; keep KPI, charts, comparison table, line detail,
  assumptions; `break-inside: avoid` on KPI/line cards; allow sections to break
  cleanly with headings kept with following content.

## Page archetypes

1. **Landing (editorial):** asymmetric hero with a compact, honest product
   preview; one "problem → calculation mechanism" split section with a static
   worked example; lever list as a typographic table (not cards); compact
   two-column "limits & FAQ"; dark final CTA band. Remove repeated numbered
   eyebrows and the 4-card grids.
2. **Workspace form (`/app/new`, intake, review):** single primary column
   max ~760px; optional 300px rail; sticky submit/summary bar; borders/rules
   instead of per-field cards; scenario options as a slim disclosure.
3. **Analytics (`/app`, reports, pricing, router):** full-width data area with
   a clear primary number/summary, then table/chart; filters in one toolbar;
   responsive cards below table where needed.
4. **Audit report (`/report/:id`, `/share/:id`):** document layout — summary
   band, two charts, decision blocks, dense audit details; one share action;
   print-ready.
5. **Settings:** compact list/definition rows with one danger zone; no card
   stack.

## Implementation constraints check

- No backend/schema/API changes; all business logic, routes, tests and labels
  preserved.
- No mock data; sample report remains explicitly labeled.
- New dependencies limited to local font packages if approved; otherwise keep
  Inter fallback and apply tokens.
- Reuse existing Radix, lucide, Recharts, class-variance-authority; no UI
  framework added.
- Keep JavaScript (JSDoc) style; no TypeScript migration.
