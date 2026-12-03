# KisanDirect · Build with Codex One-Month Challenge

KisanDirect is a multilingual farm-to-mill marketplace and agri-input storefront. The challenge submission includes the single-file application, the contributor contract, a dependency-free smoke test, and this evidence pack. The project uses a static hosting workflow and browser simulations for OTP, estimated rates, logistics, and payments.

## Codex capabilities and model evidence

| Capability or model | Evidence |
| --- | --- |
| Codex repository agent | This session inspected the entry point, README, architecture, and Git history, updated the contributor contract, wrote the smoke test, and ran verification commands through the workspace shell. |
| GPT-5-Codex / Codex CLI | These are the requested model and tooling references for the challenge. The available project history does not establish the exact model, reasoning effort, or CLI invocation for historical stages. This handoff was produced in a GPT-6-based Codex agent session. |
| Headless browser verification | This session served the unchanged entry point on loopback and loaded it in headless Chrome with external page resources blocked by Content Security Policy. The preceding evidence pack records a separate historical controlled-clock tracker run. |
| Automated syntax and diff checks | The smoke test compiles each inline script with Node's built-in VM API. Git's whitespace check and a scoped diff review cover the repository changes. |

The prompts below summarize known iterations or provide replay examples. The repository does not contain full session transcripts.

## 1. Understand

Farmers need to see their estimated payout before listing a harvest and need a way to purchase supplies without leaving the same account. Buyers and mills need to filter listings, see procurement totals, and identify the next action on each open order. The demo has two role routes and keeps the OTP gate, storefront, and trackers in one browser entry point.

**Replay prompt.** “Trace a farmer's harvest listing and supply purchase through the buyer handoff. Identify where the user sees the rate, quantity, total, status, and next action.”

**Evidence.** The README states the problem and names both roles. The source contains the OTP gate, farmer account, buyer portal, and farmer support link.

## 2. Plan

The acceptance contract covers six language codes in both selectors, 13 stable crop values, 50 active product IDs, two ordered four-stage workflows, a dialable helpline, and five approved color families. The implementation plan keeps UI, translations, and business logic in the entry point. It separates source checks from browser replay so timing, role guards, rendering, and accessibility can be tested at the right level.

**Replay prompt.** “Turn the repository requirements into acceptance checks against the current source. Pin product IDs and stage order, then list the interactions that need a browser.”

**Evidence.** The contributor checklist records the behavioral matrix. The smoke test encodes the source acceptance contract. The palette uses nine approved CSS tokens across Light Green, Light Blue, Yellow, Black, and White.

## 3. Build

The app uses an inline dictionary and locale-aware formatting, keeps crop and product identities stable, and stores the price when a listing is created. Farmers can check out with UPI, Net Banking, Wallets, or Cash on Delivery. The harvest tracker runs through Listed, Assigned, Picked Up, and Paid. Input orders run through Order Placed, Dispatched, Delivered, and Paid.

**Known prompt iteration.** The preceding evidence pack records an initial request for a hands-off tracker, followed by exact 90-minute, 24-hour, and 30-minute intervals, localized ETA text, migration of older accelerated demo records, and early buyer confirmations. A follow-on checkout replay should validate the active farmer and saved cart after the simulated online payment delay, then verify that a successful write precedes cart clearance.

**Evidence.** Commit `bc70b84` records the scheduled pickup tracker. Commits `5e47e55` and `bc62b5e` record catalog expansion and later buyer actions. This challenge handoff changes repository documentation and verification files only.

## 4. Test

The smoke test runs from any working directory because it resolves the entry point relative to the test file. It reads named literals and relevant HTML, checks exact inventories and ordering, and exits nonzero if an assertion fails. It parses every inline script without executing application startup in Node.

**Replay prompt.** “Test the instant before and at each scheduled milestone with a controlled clock and synthetic records. Verify early confirmation timestamps survive another scheduler pass.”

| Check | Observed result |
| --- | --- |
| `node --version` | `v26.13.1` |
| `node tests/smoke.test.js` | Exit 0. Seven groups passed: inline syntax, six languages in both selectors, 13 crops, 50 active products, both ordered workflows, helpline text and dial target, and palette tokens plus literal hex-value checks. |
| `node --check tests/smoke.test.js` | Exit 0. The test file parsed successfully. |
| `chrome.exe --headless --disable-gpu --no-first-run --no-proxy-server --user-data-dir=<temporary-profile> --dump-dom http://127.0.0.1:<ephemeral-port>/` | Exit 0 with the KisanDirect title and both demo role controls in the DOM. A temporary Node HTTP server supplied the original HTML with a policy blocking external page resources. An earlier attempt using a host resolver rule failed with `ERR_NAME_NOT_RESOLVED`. |
| Historical headless Chrome tracker harness | The preceding evidence pack reports passing boundary checks for both workflows, legacy timing migrations, early harvest confirmations, scheduled dates, localized ETA and action copy, and the paid KPI. The current session did not rerun that harness. |

The browser run covered initial DOM output. Desktop and mobile visual checks, keyboard focus, the full console, invalid phone and OTP flows, both signed-in role routes, checkout retries, all six locales on populated screens, multi-tab synchronization, controlled-clock behavior on the current revision, and live hosting remain unverified in this handoff.

## 5. Review

**Replay prompt.** “Review the patch against the three requested files. Compare claims about storage, runtime dependencies, and test execution against the source and actual output.”

The review found that the README and architecture contain historical descriptions. The current entry point uses canonical order keys and stores the active session in `sessionStorage`. It still loads Tailwind, Google Fonts, and Gun.js, so the contributor contract treats zero runtime dependencies as the target. The headless check confirms a basic DOM load with these page resources blocked. Offline styling and interactions still require browser verification.

`git diff --check` exited 0. Git reported its normal LF-to-CRLF conversion warning for edited files. The scoped diff includes the contributor rules, evidence pack, and smoke test.

## 6. Document

**Replay prompt.** “Write contributor guidance for the single-file architecture, palette, localization, persistence, accessibility, and verification. Preserve project-specific requirements and mark historical test results as historical.”

[AGENTS.md](AGENTS.md) contains the coding and verification contract. [README.md](README.md) contains the demo entry point and product overview. [ARCHITECTURE.md](ARCHITECTURE.md) explains the original role flows and scheduling design. Use the current source for storage and integration details that have evolved since those documents were written.

## 7. Ship

**Replay prompt.** “Prepare the three requested repository files, verify them locally, and record the release status without assuming the hosted site contains this revision.”

The repository deliverables are ready for submission review. The README points to an existing GitHub Pages demo. This handoff leaves deployment at its existing revision. Publication and verification of a new hosted revision were outside the requested workspace changes.

## 8. Automate

**Replay prompt.** “Make the fast regression checks a single Node command that needs no installation, reports the failed requirement, and exits nonzero on a regression.”

Run `node tests/smoke.test.js` before handoff and pair it with `git diff --check`. This is a repeatable local verification command. No CI workflow or scheduled automation was added. The same command can run in any existing CI job with Node available. Use the contributor checklist for browser behaviors that the source checks cannot exercise.

For a timing replay, use one fresh harvest order and one fresh input order on a disposable localhost origin. Check immediately before and at offsets of 90, 1,530, and 1,560 minutes from creation. Seed recent and overdue legacy records separately. Use a separate harvest fixture for early buyer clicks, then compare persisted epoch timestamps with displayed milestone dates through all six languages.
