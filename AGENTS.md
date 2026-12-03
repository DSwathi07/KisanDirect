# KisanDirect contributor rules

## Architecture and scope

- Keep the application in `index.html` using semantic HTML, inline CSS, and vanilla JavaScript with browser APIs. Require zero external runtime dependencies. Do not introduce packages, frameworks, CDNs, remote fonts, build tooling, or a backend.
- Keep the local utility styles and system fonts sufficient when external requests are blocked. Gun.js and REST are existing optional cross-device integrations. Verify core workflows on a static origin with external resources blocked.
- Keep catalog IDs, crop values, payment modes, and workflow states stable across languages. Reuse existing translation, validation, state, and rendering functions. Escape user-provided values before interpolating them into HTML.
- Read the newest stored record before mutating it. Check the active role, ownership where applicable, and expected state at the action handler. Keep transitions forward-only and re-render immediately after a local write. Reconcile cross-tab changes from storage events.
- Preserve existing records, carts, and active sessions during changes to storage. Treat phone numbers and postal codes as strings. Keep OTP codes, payment credentials, and transient form errors out of persistent state. Use synthetic details in demos and evidence.

## Farmer-first interface

- Use short, concrete labels and action verbs. Show quantity units, estimated payout, checkout total, order status, and the next available action where users make decisions. Avoid AI buzzwords in user-facing copy.
- Keep the unauthenticated language and OTP gate full-screen, with the application shell hidden and inert. Give each role only its relevant navigation and actions. Make switching accounts and finding farmer support straightforward.
- Support mobile layouts, sufficiently large tap targets, visible focus, keyboard navigation, and descriptive accessible names. Communicate status in text as well as color. Place validation feedback near the relevant control and retain entered data when retrying is safe.
- Describe OTP, estimated mandi rates, vehicle assignment, and payment as simulations wherever users could mistake them for external services.

## Strict five-color palette

| Color family | Approved CSS tokens |
| --- | --- |
| Light Green | `--canvas` `#F0FDF4`, `--green-tint` `#DCFCE7`, `--green` `#16A34A` |
| Light Blue | `--blue-tint` `#E0F2FE`, `--blue` `#0284C7` |
| Yellow | `--yellow-tint` `#FEF9C3`, `--yellow` `#CA8A04` |
| Black | `--ink` `#111827`, `--secondary` `#374151` |
| White | `--white` `#FFFFFF` |

Use these `:root` tokens for authored colors in surfaces, text, borders, statuses, icons, hover states, and focus indicators. Use `currentColor` for icons that inherit text color. Use opacity of an approved color for shadows and overlays. Metadata and generated manifest or icon markup that require literal colors must use approved values. Keep labels visible for every status and error and check text and focus contrast. New shades and color families require an explicit palette change.

## Six-language contract

| Language | Code |
| --- | --- |
| English | `en` |
| Telugu | `te` |
| Hindi | `hi` |
| Kannada | `kn` |
| Tamil | `ta` |
| Marathi | `mr` |

Every new or changed user-facing string must work in all six languages. The inline `kd-i18n` dictionary uses lowercase source keys and six-value rows ordered `en`, `te`, `hi`, `kn`, `ta`, `mr`. Use `setKdLang` for selector changes and `kdText` for dynamic copy. Cover both language selectors, OTP and role prompts, forms, placeholders, accessible names, statuses, filters, catalog labels, empty states, errors, payment steps, and runtime confirmations. Preserve interpolation tokens in every translation. Render localized numbers and INR via browser locale APIs and keep persisted values locale-neutral. Test language changes with populated screens and errors visible. English fallback is a recovery mechanism. Missing translations fail verification.

## Canonical localStorage schema

Use the following contract when changing persistence. The running page uses canonical order and rate keys, stores `kisandirect_session` in `sessionStorage`, and reads legacy order records during migration. Check `index.html` for the active readers and writers before changing this contract.

| Canonical key | JSON value | Legacy source |
| --- | --- | --- |
| `kisandirect_orders` | Array of harvest records with `id`, `name`, `village`, `crop`, numeric `quantity` in quintals, numeric `price` in INR per quintal, `farmerPhone`, `source`, `status`, and `createdAt`. Status values are `open`, `truck`, `pickup`, `paid`. Preserve vehicle assignment and reached milestone timestamps. | `kd-orders` |
| `kisandirect_input_orders` | Object keyed by order ID. Each order holds `id`, `farmerPhone`, `address`, item snapshots in `items`, numeric `totalAmount`, `paymentMethod`, `status`, `createdAt`, and integer `step` from 0 to 3. Preserve van assignment and reached milestone timestamps. | One JSON record per `kd-input-order:<id>` |
| `kisandirect_session` | Object with verified demo `role` (`farmer` or `buyer`) and 10-digit string `phone`. Absence means signed out. | `userRole` plus `farmerPhone` or `userPhone` |
| `kisandirect_rates` | Object keyed by `YYYY-MM-DD:Crop_ID`, holding buyer rate records with `id`, `day` in Asia/Kolkata, `crop`, numeric INR-per-quintal `rate`, and `updatedAt`. Daily estimates and optional live quotes stay in memory. Preserve the price locked into each listing. | Per-rate `kd-rate:<id>` records |

Store `createdAt`, `assignedAt`, `pickedUpAt`, and `paidAt` as epoch milliseconds. Persist milestone timestamps once reached. Derive future dates from the prior milestone and the 90-minute, 24-hour, and 30-minute intervals. Format dates for the chosen locale in Asia/Kolkata. Preserve `scheduleVersion` and early confirmation timestamps across reloads. The migration of older demo timings is a deliberate exception to forward-only status progression.

Keep language preferences and per-phone carts separate from these four records. Support legacy `created` values and older order shapes. A key migration must be repeatable, preserve IDs and normalized statuses, define precedence when both formats exist, and preserve per-order conflict behavior when grouping input orders. Update readers, writers, and storage listeners together. Keep recoverable legacy data until the new values have been validated and successfully persisted.

## Verification before handoff

- [ ] Read `README.md` and `ARCHITECTURE.md`. Review the diff and keep it within the task scope.
- [ ] Run `node tests/smoke.test.js` to check inline script syntax, both language selectors, 14 crops, date-based rates, 50 products, both workflows, the helpline, and palette tokens. Run `git diff --check` and review new files as well as tracked changes.
- [ ] Run `node tests/browser.test.js` with Node.js 22 or later and `KD_BROWSER` set to a Chromium executable. The suite starts a static loopback origin, uses two tabs in a temporary profile, and blocks external page resources.
- [ ] Verify the rate grid at all four breakpoints, date rollover in Asia/Kolkata, blocked-feed fallback, same-day AGMARKNET fixture quotes, and cross-tab buyer overrides.
- [ ] Parse every inline script and load the page from a static HTTP origin. Check the console, desktop and mobile layouts, keyboard flow, and offline styling for dependency changes.
- [ ] Test the gate with an invalid phone, incorrect demo OTP, both role routes, reload, and logout. Confirm the hidden shell cannot receive focus.
- [ ] Exercise all six languages on both roles, including dynamically rendered cards, validation errors, tab labels, payment modes, and large text at narrow widths.
- [ ] Use an isolated browser profile and a controlled clock to check the instant before and at each harvest deadline. Verify scheduled versus completed dates, localized ETA notes, assigned truck and driver, and the paid KPI. Reload an old demo record and verify the recalculated stage. Confirm pickup and payment early as a buyer, then verify the stored click times survive another scheduler pass. Check filters, ownership, duplicate clicks, and stale actions.
- [ ] Place input orders via UPI, Net Banking, Wallets, and Cash on Delivery. Check missing fields, empty cart, cart changes during payment, save failure, and dispatch through delivery.
- [ ] Verify immediate same-tab updates, same-origin order refreshes, per-tab role behavior, and behavior after reload. Check malformed records and legacy data when changing persistence.
- [ ] Record the actual command, observed result, and any unrun checks. Report model and effort settings only when supported by session evidence.

## CI and lifecycle evidence

- The GitHub Actions workflow runs smoke tests under Node.js 20 and browser tests under Node.js 22 with the Ubuntu runner's Chrome on pushes to `main` and pull requests targeting `main`. The smoke suite includes exact scheduler deadlines and legacy timestamp coverage. Record browser run results separately from the broader manual checklist.
- Record the observed repository revision, commands, outputs, and checks still pending in [the session record](docs/codex-session-logs.md). Link each lifecycle stage to evidence and treat the proposed Low, Medium, and High settings in [the evidence matrix](CODEX_EVIDENCE_PACK.md) as replay guidance. Report actual model, effort, hosted CI, or deployment results when session or run evidence establishes them.
