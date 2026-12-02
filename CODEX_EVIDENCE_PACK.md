# KisanDirect Codex evidence pack

This engineering log draws on `index.html`, `README.md`, the local Git history, and the Codex session that implemented and verified the scheduled tracker. The stage-by-stage prompt examples and effort assignments provide a reproducible workflow. The observed checks are listed with their scope below. Exact historical model identifiers and effort settings were unavailable.

## Model and reasoning-effort discipline

Use a coding model supported by the active Codex session. Keep the model consistent across stages where practical and choose reasoning effort for the complexity of each task. Use **low** for scoped copy and formatting changes, **medium** for localization and responsive UI changes with several screens to review, and **high** for role routing, workflow invariants, and browser state synchronization. Split mixed prompts so high effort is focused on logic. For a live replay, capture the actual session model, effort, prompt, changed files, verification output, and any unresolved findings with each stage.

## Stage 1 — Problem Discovery & Product Spec

- **Goal.** Define a commission-free farm-to-mill demo that supports direct harvest pickup and access to seeds and fertilizers.
- **Prompt strategy.** Give Codex the README and entry point. Ask it to map the farmer and procurement tasks, identify required inputs and outcomes, and turn each flow into an acceptance test. Example: “Trace a harvest sale and a supply order from their first screen to their terminal states. Identify assumptions about rates, transport, identity, and payment.”
- **Model and effort.** Use medium for tracing multiple actor journeys and low for tightening copy after the journeys agree.
- **Implementation decisions.** One browser entry point supports a farmer account and a procurement portal. Browser simulations make the product demonstrable without external services. The app separately surfaces the farmer support number documented in the README.
- **Verification.** The documentation names both audiences, the commission-free proposition, and the storefront. In a replay, confirm a clean start reaches the gate and each role has a complete task with a visible outcome.

## Stage 2 — Multilingual Core & Farmer Harvest Marketplace

- **Goal.** Let farmers list harvest in their language and understand how quantity and the displayed rate determine estimated payout.
- **Prompt strategy.** Ask Codex to trace static and dynamic text separately. Example: “Extend the existing dictionary for all six locales. Keep crop IDs stable, reuse rate and currency helpers, and show the rate locked into the saved listing.”
- **Model and effort.** Use medium for language switching, localized numbers, and multiple render paths. Use low for isolated label refinements.
- **Implementation decisions.** `setKdLang` synchronizes selectors, sets the document locale, translates static content and attributes, and triggers dynamic rendering. `addOrder` creates a phone-linked listing with the day's crop rate, numeric quantity, and initial `open` status.
- **Verification.** Source inspection confirmed all six codes, locale-sensitive formatting, deterministic local rate generation, and a saved price. Replay the listing and tracker in all six languages with a fractional quantity, switch languages after submission, and verify quantity, price, and total remain consistent. Include SMS feedback in the language sweep because some messages are hardcoded in English.

## Stage 3 — Mandatory Full-Screen Language & OTP Role Gate

- **Goal.** Block entry until the user verifies a demo phone and confirms a role, then route them to the correct account.
- **Prompt strategy.** Give Codex a truth table for signed out, invalid phone, wrong OTP, successful verification, decline, sign-in, reload, and logout. Example: “Trace each path through the gate and storage listener. Ensure the app shell remains inert until a valid role and phone exist.”
- **Model and effort.** Use high for the gate, role lifecycle, and cross-tab session updates. Use low for prompt wording and medium for focus and layout refinements.
- **Implementation decisions.** The gate offers a language selector with an English default, validates a 10-digit phone, and checks a generated four-digit code shown in the UI. Role confirmation saves the session. A valid stored session resumes on reload. OTP values stay in memory.
- **Verification.** Source inspection confirmed the phone/code checks, hidden/inert shell, explicit role confirmation, and logout cleanup. Replay wrong code, changed phone after sending, both role routes, decline, refresh, and logout in two same-origin tabs.

## Stage 4 — Agri-Input Storefront & Multi-Mode Checkout

- **Goal.** Carry a farmer from catalog selection through validated checkout and into delivery tracking.
- **Prompt strategy.** Ask Codex to trace the submission path for each payment mode and check validation and retry behavior. Example: “Protect against repeat online submission, recheck the account and stored cart after the delay, and clear the cart only after persisting the order.”
- **Model and effort.** Use high for the asynchronous workflow, persistence ordering, and stale cart checks. Use medium for responsive forms and low for payment copy.
- **Implementation decisions.** Carts are scoped to phone or guest. Checkout validates an address and six-digit pincode. Cash on Delivery uses the cash branch. UPI, Net Banking, and Wallets validate their mode-specific selections and run a simulated payment. The saved record includes item snapshots, total, and delivery step.
- **Verification.** Source inspection confirmed all branches and the order write before cart removal. Replay all four modes, incomplete addresses, empty carts, repeated clicks, and a cart edit or logout during the online delay. Confirm a successful order appears under the correct phone and survives reload.

## Stage 5 — Buyer/Mill Portal & Realistic Scheduled 4-Stage Pickup Tracker

- **Goal.** Give buyers an operational view and trace every harvest through Listed, Assigned after 90 minutes, Picked Up 24 hours later, and Paid 30 minutes after pickup.
- **Prompt strategy.** The user first requested a hands-off timed tracker, then specified realistic intervals, localized ETA copy, migration for earlier rapid demo records, and early buyer confirmations. A replay prompt should supply the exact boundary values and ask Codex to trace each writer and listener, keep test fixtures isolated, and verify one millisecond before and at each deadline.
- **Model and effort.** Use high for transition guards, delayed assignment, cross-role synchronization, and shared-session behavior. Use medium for KPI and filter layout.
- **Implementation decisions.** A shared timestamp engine handles harvest trucks and input vans. Scheduled milestones use their due times. Early confirmations use the actual click time after a role check and stale-state check. The one-time schedule migration recalculates records with sub-ten-minute milestones. The page runs the scheduler on startup, every two seconds, on page show and on tab return. Local writes render the acting tab. Storage events propagate the new data to same-origin tabs.
- **Verification.** Headless Chrome used an isolated profile, synthetic records and a controlled clock. It checked both order timelines at the boundaries, recent legacy orders resetting, old legacy orders catching up, scheduled date output, early confirmation timestamps and their persistence across scheduler checks, translated ETA and control copy, and the paid KPI. A full multi-tab role handoff, filter combinations, and simultaneous writes remain replay scenarios.

## Stage 6 — UX Polish, Documentation & Deployment Readiness

- **Goal.** Make the static demo easy to run and give judges reproducible evidence for UI quality, architecture, and Codex use.
- **Prompt strategy.** Ask Codex to inspect the actual source before writing contributor rules, architectural diagrams, and an engineering log. Example: “Reconcile the README and running source with the submission criteria. Record observed checks, distinguish future requirements from current behavior, and report readiness gaps.”
- **Model and effort.** Use low for copy, Markdown, and label edits. Use medium for responsive and accessibility review. Use high for any follow-up that changes persistence or synchronization.
- **Implementation decisions.** Document current and canonical storage contracts, browser-only limitations, role and checkout flows, and the six-language standard. Use static hosting on a single origin for sync checks. The strict zero-dependency and localization standards still require CDN removal and a translation sweep in the running app.
- **Verification.** Node's `vm.Script` parsed all three inline scripts. The focused browser harness served the app on localhost with CDN references omitted from the test response so the tracker assertions ran independently of the network. Mobile and desktop visual review, keyboard navigation, full checkout replay, and hosted deployment remain unverified.

## Judging evidence index

| Criterion | Where to verify |
| --- | --- |
| Lifecycle Coverage | The six stage entries trace discovery, farmer workflows, access, checkout, buyer operations, and readiness. The architecture diagrams cross-reference the running code. |
| Codex Capability Use | The session used repository inspection, source tracing, targeted edits, JavaScript syntax checks, and a controlled-clock browser harness. The browser run separated behavior validation from CDN loading and used synthetic persisted orders to exercise migration. |
| Model & Reasoning-Effort Discipline | The effort policy and each stage show where low and medium are appropriate for copy and UI and where high is appropriate for workflow logic and cross-role state. Historical model and effort settings are unverified. |

## Observed evidence and replay status

| Check | Result |
| --- | --- |
| `git log -6 --oneline` | The visible history contained the initial app commit and README commit. |
| Read `README.md` and inspect the relevant `index.html` handlers and storage keys | Confirmed the architecture and implementation decisions cited in this pack. Identified CDN dependencies, legacy storage names, demo integrations, and localization gaps. |
| Compile each inline script using Node `vm.Script` | Three scripts parsed successfully. The check covers JavaScript syntax. |
| Headless Chrome with a controlled clock on localhost | The browser harness reported PASS for exact timing, legacy migration, manual overrides, scheduled dates, translations, and KPI. Its assertions covered both order types and the six status, schedule, and action strings exercised by the harness. |
| Full gate and checkout replay, multi-tab role handoff, visual review and deployment | Pending. Use the stage-specific scenarios and the contributor checklist to record results. |

For the timing replay, seed one fresh harvest and one input order on a disposable localhost origin, along with both recent and overdue legacy records. Control `Date.now()` and dispatch `pageshow` to exercise the catch-up path. Check immediately before and at offsets of 90, 1,530, and 1,560 minutes from creation. Use a separate harvest fixture for early buyer clicks so the automatic schedule still has an independent test. Compare saved epoch times with the tracker's `time[datetime]` values, then switch through `en`, `te`, `hi`, `kn`, `ta`, and `mr`.

See [AGENTS.md](AGENTS.md) for the agent verification checklist and [ARCHITECTURE.md](ARCHITECTURE.md) for current behavior, state transitions, and sync limits.
