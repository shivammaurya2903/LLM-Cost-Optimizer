# TokenPilot — Phase 1 UI/UX Audit

Date: 2026-12-21
Scope: every frontend route and shared UI primitive in `client/src`
Method: full source inspection, rendered DOM/ARIA snapshots, computed-style and
overflow measurements at 1440px and 390px, landing-page visual screenshot, and
existing quality-gate runs.

## Baseline evidence

| Gate | Result |
|---|---|
| `npm run lint` | clean |
| `npm run typecheck` | clean |
| Shared tests | 27 passed |
| Server tests | 228 passed, 5 skipped |
| Client tests | 35 passed |
| `npm run build` | succeeded (main JS 462.95 kB / gzip 147.60 kB; report chunk 466.17 kB) |
| Rendered overflow check (documentElement) | No horizontal overflow on audited routes at 1440px or 390px |
| Tiny text measured in rendered DOM | 10px–11px text present on landing, workspace shell, forms, dialogs (11 elements on landing; 2–7 on workspace pages) |

Notes:
- One workspace screenshot capture timed out in the in-app browser tool after
  the landing render; findings for workspace routes therefore combine rendered
  DOM/ARIA snapshots, computed-style measurements (font sizes, widths,
  overflow), and direct source inspection.
- No authentication routes or pages exist in the application. Settings is a
  local browser-preferences/profile surface with no account system. No mock
  login page should be invented while backend auth does not exist.

## Design-skill sources used

- Installed `design` plugin `frontend-design` skill and its craft references
  (`typography`, `typography-hierarchy`, `color`, `state-coverage`,
  `accessibility-baseline`, `anti-ai-slop`).
- Installed CloudBase `ui-design` reference (design specification required
  before implementation; explicit aesthetic direction; avoid default AI
  aesthetics).
- `typography-audit` and `web-design-guidelines` were not found in this
  environment's installed skills; equivalent typography/accessibility rules
  from the installed craft references are applied directly.

---

## Global findings

| ID | Severity | Finding | Evidence | Recommended fix |
|---|---|---|---|---|
| G-01 | High | Typographic hierarchy is compressed and too small in critical places | 24 occurrences of `text-[10px]`/`text-[11px]`; `CardTitle` is `text-sm` everywhere; table headers are 11px uppercase; hints/disclaimers 11–12px; Inter is the only face and is used for headings, prose and labels alike | Adopt a formal 7-step type scale; 15px body minimum, 12px caption floor for non-decorative content; introduce a display face pairing; reserve mono for IDs/code only; use weight/space to establish hierarchy instead of mono uppercase |
| G-02 | High | Accent and semantic colors are overloaded and inconsistent between surfaces | Primary blue appears in eyebrows, links, icons, active nav, buttons, focus rings and chart series; teal and success green are both used for positive/savings concepts; Overview bars, SampleReportCard bars, ContributionChart donut and TopRecommendation icons assign different colors to the same lever | One accent token (cobalt), one semantic success token, teal only as an explicit data-series color; centralize a single lever-color map shared by charts, bars and icons; cap visible accent uses per screen |
| G-03 | High | Card saturation creates generic AI-dashboard texture | 26 `rounded-xl` usages, 13 `shadow-card` usages; nearly every section is a white bordered rounded card, often nested inside another card; landing alternates striped sections containing identical 3/4-card grids | Border-first surfaces, border radius 10px, no shadow on static cards, fewer containers, more typographic rhythm; restructure landing away from repeated card grids; use distinct layout archetypes per page |
| G-04 | Medium | Duplicated UI primitives and control systems | Separate `MetricCard`, `Overview KpiCard`, `Pricing StatCard`; native `<select>` in New Analysis vs Radix Select in Review/Pricing/Router/Settings; raw labels vs `Label`; duplicate table overflow wrappers; custom link buttons in FinalCta vs `Button` | Single `Metric`, `Stat`, table, field and button primitives; one select implementation/style contract; reusable page layouts; normalize icon sizing syntax |
| G-05 | Medium | State treatments are inconsistent and incomplete | Errors appear as `Alert`, inline red paragraphs, and `ErrorSummary`; success is a bare `<p>` in Settings; Pricing skeleton doesn't match table columns; Router has button-text-only loading and no result skeleton; no slow-request threshold guidance | Standardize Loading/Empty/Error/Success patterns; layout-matched skeletons; shared `Alert` for page/section errors; preserve input; add aria-live and slow-request fallback |
| G-06 | Medium | Accessibility details drift | Router form fields have no per-field `aria-invalid`/`aria-describedby`; custom checkboxes have no consistent focus treatment; repeated icon-only buttons are 32px; tiny 10–11px text; subtle text on tinted surfaces approaches low contrast; PageHeader eyebrow and bold labels are visual-only for structure in places | Enforce WCAG 2.2 AA contrast; 12px minimum for essential text; 36–44px touch targets; consistent label/description/error wiring; shared checkbox/radio primitives; keyboard/focus pass per route |
| G-07 | Medium | Responsive layouts hide critical data instead of reprioritizing it | Pricing hides provider/cached/batch/source/checked columns below md/lg/xl so provenance and verification disappear on tablets/phones; no card fallback for Pricing or Router tables; report comparison table has a 720px min width and double scroll wrappers | Priority-column table pattern + mobile summary cards; keep provenance/verification visible via compact meta; single overflow container |
| G-08 | Medium | Report/print styles are incomplete | Lead forms and some action containers are not `print-hidden` on report dashboard; print CSS only hides `.print-hidden`, sets body background and avoids breaks on `.print-block`; no `@page` margins, no card border/background normalization, chart print sizing not tuned | Print stylesheet pass: hide lead forms/actions/nav, flatten card shadows/backgrounds, control page breaks around KPI/chart/line sections, add page margins |
| G-09 | Low | Ad hoc spacing/radius/shadow choices | Mixed `h-4 w-4` vs `size-4`, `rounded-md/lg/xl`, `p-5` vs `CardHeader`/`CardContent`, arbitrary tracking values (`tracking-[0.08em]`, `[0.12em]`, `[0.14em]`, `[0.18em]`) | Tokenize spacing, radii, shadow and tracking; lint common patterns |

---

## Page-by-page findings

### 1. Landing (`/`)
Severity summary: 2 High, 2 Medium, 2 Low.

- **L-01 High — Template-shaped narrative.** Hero → problem (3 numbered cards)
  → how it works (3 numbered cards) → capabilities (4 cards) → levers (4 cards)
  → warning box → boundaries → FAQ → dark CTA. Repeated `01/02/03` numbering and
  four card grids read as generated boilerplate. Recommendation: rebuild as an
  editorial split narrative: strong hero with one authentic product visual,
  single "problem → mechanism" section with a calculation diagram, one lever
  table/rows instead of cards, compact boundaries + FAQ in a two-column trust
  section, restrained final CTA.
- **L-02 Medium — Repeated copy and disclaimers.** Meterline assumption appears
  in hero sample footnote, levers warning, boundaries, FAQ and footer; primary
  CTA appears 4+ times. Recommendation: one clear methodology note in the lever
  area plus a short footer line; keep CTA to header + hero + final band.
- **L-03 Medium — Tiny decorative typography.** Hero pill is 10–11px mono;
  section eyebrows 11px mono; capability body is 12px. Recommendation: remove
  pill/eyebrow repetition; use 12px caption only where metadata; increase
  supporting copy to 14–15px.
- **L-04 Low — Hero trust list wraps 3+1** at desktop width; awkward last row.
  Recommendation: 2×2 grid or compact single row with separators.
- **L-05 Low — "Pricing" nav jumps directly into the workspace** without
  explaining the public/workspace distinction; numbers on sample card use
  different lever colors than report charts. Recommendation: unified lever
  palette; nav hierarchy separates product pages from workspace.
- **Strength to preserve:** sample report is clearly labeled "Illustrative
  example / Sample data — not your results"; no gradient/blob decoration;
  copy is honest about estimates; skip link and mobile menu are present.

### 2. Workspace shell (all `/app/*`)
- **W-01 Medium — Sidebar footer competes with navigation.** The "Estimates,
  not guarantees" box repeats on every page and uses 11px body copy;
  Settings is separated from the main list, which makes it easy to miss.
  Recommendation: move the disclaimer into a single compact info item or
  tooltip; group Settings with utility nav; reduce visual weight.
- **W-02 Medium — Fixed content width and table pressure.** 240px sidebar +
  `max-w-6xl` main constrains dense pricing/table views; at tablet/laptop widths
  many columns collapse. Recommendation: fluid workspace main with
  `max-w-[1280px]`, 232px sidebar, and responsive data patterns.
- **W-03 Low — Duplicate action context.** Top bar always shows "New analysis"
  even on `/app/new`; page label duplicates the PageHeader eyebrow/title.
  Recommendation: hide the top-bar CTA on the analysis route or render a
  breadcrumb/page context instead of a duplicate label.

### 3. Overview (`/app`)
- **O-01 High — Weak hierarchy / dashboard card grid.** Empty state puts
  onboarding steps beside the pricing snapshot under a separate empty banner;
  populated state is a uniform KPI grid + card grid, with all four numbers the
  same visual weight and labels in 11px uppercase. Recommendation: establish
  one primary savings number, secondary supporting numbers; use a single
  content column + rail; make empty state an onboarding flow rather than cards.
- **O-02 Medium — Divergent KPI component and cryptic table rows.** Overview
  `KpiCard` differs from report `MetricCard`; recent analyses lead with an
  opaque 8-char public id, hide the saved date on mobile, and have two links to
  the same report. Recommendation: shared Metric primitive; show model/task
  summary as primary row label with short id as secondary meta; one row action.
- **O-03 Low — Inline pricing error styling and mixed type sizes.** Pricing
  snapshot error is plain red text; the "17 models from 6 providers" line mixes
  24px and 14px inline. Recommendation: shared Alert and a compact stat block.
- **O-04 Low — "Start another analysis" cards** look like cards but are
  wrapped links with hover state only. Recommendation: style as list actions
  with visible button affordance or convert to two outline buttons.

### 4. New Analysis (`/app/new`)
- **N-01 High — Card overload and long vertical journey.** Each workload line
  is a heavy rounded card; then an optional scenario card; then a submit card;
  plus three sidebar cards. The primary action sits at the bottom of a long
  form. Recommendation: flatten each workload line into a bordered section with
  a compact header; move scenario options into a slim inline disclosure; keep
  the submit action in a sticky summary bar on desktop and a bottom sticky
  action on mobile.
- **N-02 Medium — Mixed control language.** Manual form uses a custom styled
  native select while Review, Pricing, Router and Settings use Radix Select;
  language/spacing/chevron behavior differs. Recommendation: unify select
  styling and behavior (either one Radix component or identical native styles).
- **N-03 Medium — Scenario options affordance is weak.** `<details>` summary
  has no chevron and sits in its own card; checkboxes are native controls with
  no shared style. Recommendation: disclosure with chevron/rotating icon; use
  shared checkbox primitive and compact helper.
- **N-04 Low — Sidebar assumption hardcodes 20%** from the shared constant even
  if the deployment/API reports a different default. Recommendation: read
  effective default from `usePricing().meterlineDiscountPercent`.
- **N-05 Low — Remove-line disabled state** has no explanation when only one
  line exists; autosave status is tiny and always in the footer. Recommendation:
  tooltip/helper "At least one line is required"; move autosave status near the
  section title or make it a quiet inline status.
- **Strength to preserve:** validation summary + focus first invalid field,
  ARIA wiring on fields, draft autosave/flush, honest helper text, disabled
  states during submission.

### 5. Plain-English intake (`/app/new/describe`)
- **I-01 Medium — Card stack and sidebar repetition.** Form card + three
  separate sidebar cards; "What happens next" and "No invented usage figures"
  could be one concise guidance panel. Recommendation: single guidance rail,
  two blocks max.
- **I-02 Medium — Loading/error state lacks progress cues.** Submit only swaps
  button text to "Extracting…"; no slow-request notice or step context.
  Recommendation: keep button loading plus inline status line with timeout
  guidance ("Taking longer than expected…").
- **I-03 Low — Helper/count/example row is visually busy** (count top-right,
  helper bottom-left, ghost example button bottom-right). Recommendation:
  put counter under textarea right-aligned and pair helper text with "Use
  example" as a subtle inline action.
- **Strength to preserve:** clear character limit feedback, example fill,
  no-invented-usage explanation, manual fallback and review handoff.

### 6. Review extraction (`/app/review`)
- **R-01 High — Dense repeated fieldset cards.** Each extracted workload is a
  rounded card-like `<fieldset>` with nine fields and 2–3 inline badges per
  label; multiple lines become a long stack with the confirmation action only
  at the bottom. Recommendation: section header with line summary (missing
  count) + compact 2-column field grid on mobile / 3-column desktop; sticky
  confirm bar showing validation status.
- **R-02 Medium — Inconsistent field chrome.** Review inputs use `ReviewField`
  with separate hint/error markup and Radix selects, while manual form uses
  `FieldShell` + native select; error text has no icon in Review. Recommendation:
  unify shared field shell + select primitive.
- **R-03 Low — Badges crowd labels** (Inferred + Needs your input). Recommendation:
  keep "Needs your input" as the primary marker and move inferred confidence to
  a compact trailing chip/icon with tooltip.
- **R-04 Low — Empty review state** is plain EmptyState without surrounding
  guidance; fine but could share the same page shell rhythm as populated state.

### 7. Saved reports (`/app/reports`)
- **P-01 Medium — Table density and hidden information.** Mobile card fallback
  exists (good), but desktop table uses 11px uppercase headers and rows carry
  stacked badges + icon actions; raw short id is the primary link label.
  Recommendation: use model/intake summary as primary cell, id as secondary
  mono meta; align numeric columns; reduce badge count per row.
- **P-02 Medium — Reports empty state** is a single EmptyState with no
  explanation of local-only storage until description; okay but could show
  "stored in this browser" as a quiet info strip above.
- **P-03 Low — Copy/delete icon buttons** are 32px targets; increase to at
  least 36px and add tooltip titles. Dialog copy is good.

### 8. Model Router (`/app/router`)
- **M-01 High — Form and results lack state parity.** Loading only disables the
  submit button; inputs stay editable while a request is in flight; idle state
  uses a custom centered card instead of EmptyState; no layout-matched skeleton
  for results; error appears only as a top form-level alert with no field
  association. Recommendation: disable fieldset while submitting, add result
  skeleton, use shared EmptyState, wire per-field validation with
  `aria-invalid`/`aria-describedby`.
- **M-02 Medium — Native checkbox fieldset and nested stat boxes.** Capability
  checkboxes are unstyled raw inputs; selected-model card contains two nested
  bordered boxes; explanation bullets are typed "•" characters. Recommendation:
  shared checkbox styling; flat definition list for cost/price stats; semantic
  list for reasons.
- **M-03 Medium — Mobile candidate table.** The six-column table has no mobile
  card fallback; horizontal scroll inside a card is required. Recommendation:
  responsive candidate cards below md, or prioritized columns (rank/model/cost)
  with expandable details.
- **M-04 Low — Assumption text is 12px** though it carries important limits;
  bump to 13–14px and/or place in a collapsible note panel.

### 9. Pricing (`/app/pricing`)
- **P-01 High — Provenance disappears on smaller viewports.** Checked date and
  freshness badge are `xl:table-cell`; source is `lg`, cached is `md`; on
  tablet/phone users lose the exact trust signals this page exists to provide.
  Recommendation: always keep verification/freshness in the model cell; move
  secondary columns into responsive detail rows/cards.
- **P-02 Medium — Row rhythm and repeated History button.** Each table row
  stacks name, id, two badges, and a text History button in a single cell,
  making uneven tall rows; summary `StatCard` duplicates the KPI primitive.
  Recommendation: horizontal model cell with inline badges + trailing icon
  button for history; shared stat primitive; keep one filter bar.
- **P-03 Medium — History dialog density.** Dialog is max-w-3xl with a dense
  table and tiny 12px change text; loading is plain text. Recommendation:
  dialog width variant, matched skeleton/loading, 13px change list, clear
  empty state.
- **P-04 Low — "How to read this" long card** at page end can be condensed into
  a short methodology disclosure or link to docs.

### 10. Settings (`/app/settings`)
- **S-01 Medium — Feedback and form consistency.** Success message is a bare
  `<p>` rather than Alert; default selects use raw labels rather than `Label`;
  storage keys render at 11px mono; "Saved automatically" footer is static and
  does not distinguish updated state. Recommendation: shared Alert/status,
  Label component, 12px mono only for keys, explicit saved-state feedback.
- **S-02 Low — Duplicate heading context** "Settings" eyebrow + "Workspace
  settings" title. Keep eyebrow only when it adds a category, or drop eyebrows
  in workspace pages except where useful.
- **S-03 Low — Local data rows** are readable but four identical bordered rows
  with repeated Clear buttons could be a compact table or definition list with
  one danger zone at the bottom.

### 11. Report dashboard (`/report/:publicId`) and public report (`/share/:publicId`)
- **D-01 High — Color semantics differ across charts and KPIs.** Contribution
  chart uses `#2563EB/#3B82F6/#14B8A6/#2DD4BF/#94A3B8`; Overview bars use
  primary/primary-50/teal/success/subtle; TopRecommendations icons are all
  primary blue; KPI cards use tinted success/teal backgrounds in MetricCard
  while Overview only tints icons. Recommendation: single shared lever palette
  (tokens + JS constant), white KPI cards with semantic number color only, one
  icon tone mapping.
- **D-02 Medium — Duplicate sharing surfaces and page noise.** ShareDialog,
  ShareMathCard and page-header Share button repeat the same actions; raw
  public id is printed under the header; two link CTAs ("Open public report",
  "Interactive report") coexist. Recommendation: one share action opening the
  dialog; remove raw id from heading area; clarify one canonical public link
  (server-rendered vs interactive route).
- **D-03 Medium — Print output incomplete.** Lead form and some sections are
  not hidden when printing; static cards keep shadows/tinted backgrounds; no
  `@page` margin or intentional page-break rhythm. Recommendation: print CSS
  pass and mark lead/follow-up/CTA blocks `print-hidden`.
- **D-04 Medium — Dense vertical card stack.** KPI row + two charts + top
  recommendations + comparison table + per-line cards + threshold callout +
  share/assumptions + lead form. Recommendation: group into two clear zones
  ("Summary" and "Audit detail") with a section nav or sticky summary; reduce
  container borders inside zones.
- **D-05 Low — Model comparison table** wraps an already-scrollable Table in
  another `overflow-x-auto`, creating nested scroll containers. Recommendation:
  rely on Table's single wrapper.
- **D-06 Low — Public report header** uses custom markup rather than shared
  PageHeader; align its title/description/action spacing with the workspace
  report page while preserving PublicLayout's narrower max-w-5xl.

### 12. Not found (`*`)
- **NF-01 Low —** Clean and functional; eyebrow is 12px mono uppercase; align
  spacing and typography with the new heading scale.

### 13. Authentication pages
- **A-01 — Not present.** No `/login`, `/signup`, or account pages exist;
  Settings is local-only and explicitly says no account is required. Do not add
  mock auth screens; defer until backend auth/tenancy exists.

---

## Strengths to preserve

- Honest product copy and prominent "estimates, not guarantees" labeling.
- Skip links, focus-visible outline, reduced-motion handling, mobile sheet nav,
  labelled inputs and error summaries in the primary form flows.
- No decorative gradients, blobs or emoji; lucide icon system is consistent.
- Empty/loading/error states already exist in most data surfaces; the audit is
  about standardizing and refining them, not inventing them.
- Responsive layout does not overflow horizontally at 390px or 1440px on
  audited routes; tables have overflow containers; mobile nav and report card
  fallback exist.
- Route-level code splitting has been restored (main bundle ~463 kB).

## Proposed implementation order for Phase 3

1. **Design tokens & primitives** — palette/type/spacing/radius/shadow tokens,
   button/input/select/card/table/dialog/metric/state components, shared lever
   color map, field shell consolidation.
2. **Workspace shell & shared layouts** — sidebar/topbar refinement, page
   header scale, consistent page container, responsive table/card helpers.
3. **Landing page** — editorial restructure per direction, simplified trust
   copy, typography-led hierarchy.
4. **Primary flows** — New Analysis, Intake, Review, Overview.
5. **Data surfaces** — Pricing, Model Router, Reports, Settings.
6. **Report dashboard + public report + print pass**.
7. **Accessibility/responsive sweep**, screenshot verification at 1440 / 768 /
   390, lint/typecheck/tests/build.

See `docs/DESIGN_SYSTEM.md` for the proposed token and component specification.
