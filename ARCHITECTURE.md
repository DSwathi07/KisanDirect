# KisanDirect architecture

`index.html` contains the HTML, CSS, dictionaries, catalog, controllers, and renderers. It runs on a static HTTP origin without a project build or application server. Local utility rules and system fonts cover layout, typography, spacing, breakpoints, and interaction states. Local workflows run with external page requests blocked. Gun.js and REST still support optional remote sync. The generated install manifest does not cache the page for offline navigation.

## Account state machine

The full-screen gate hides and makes the application shell inert. A ten-digit phone receives an in-page, in-memory demo OTP. A matching phone and code unlock role selection. The farmer route shows that account's harvest and input orders, the storefront, and support. The buyer route shows KPIs, filters, rates, and fulfillment actions. Logout clears the per-tab session and returns to the gate. Quick demo controls seed synthetic records and take a separate route into either role. OTP, rates, vehicle assignment, and payment are simulations.

## Two four-stage workflows

| Stage | Harvest status and timestamp | Input step and timestamp | Automatic milestone |
| --- | --- | --- | --- |
| 0 | Listed (`open`), `createdAt` | Order Placed (0), `createdAt` | Listing or checkout saves the order |
| 1 | Assigned (`truck`), `assignedAt` | Dispatched (1), `dispatchedAt` | 90 minutes after stage 0 |
| 2 | Picked Up (`pickup`), `pickedUpAt` | Delivered (2), `deliveredAt` | 24 hours after stage 1 |
| 3 | Paid (`paid`), `paidAt` | Paid (3), `paidAt` | 30 minutes after stage 2 |

Harvest listings lock the displayed rate per quintal. Input checkout snapshots the cart and total, validates the delivery form, and writes the order before clearing the cart. Simulated online payment rechecks the phone and persisted cart after its delay.

The harvest form and SMS simulator share a listing write boundary. It validates nonempty names and villages, ten-digit phone strings, known crops, and finite positive quantities. The SMS simulator requires a farmer session, retains the message on validation failure, and updates its inline feedback when the language changes.

`advanceOrder` computes each deadline from the preceding milestone. `processFulfillment` reconciles on startup, every two seconds, on page show, and when the tab becomes visible. It catches up after throttling and records elapsed deadlines as epoch milliseconds. Buyer actions re-read the session and current record after reconciliation and require the expected stage before advancing one step. Early actions record the actual click time. The simulator assigns a truck or van at stage 1. Dates use Asia/Kolkata and the selected locale. The legacy schedule migration can recalculate a stage once for older accelerated records. `scheduleVersion` prevents eventual reprocessing of valid early milestones.

## Persistence and synchronization

| Storage | Running keys and data |
| --- | --- |
| `localStorage` | `kisandirect_orders` holds a harvest array. `kisandirect_input_orders` holds an ID-keyed order map. |
| `localStorage` | `kisandirect_rates` holds published rate records keyed by day and crop. Daily estimates derive from crop baselines and the India calendar date. `kd-demo-rates` keeps demo overrides. |
| `sessionStorage` | `kisandirect_session` stores the role, phone, and demo flag for the tab. |
| `localStorage` | `kd-lang`, `kd-cart:<phone>`, and `kd-cart:guest` hold language and cart data separately. |
| `localStorage` | `kd-cloud-changes:…` stores pending public projections for cloud sync. |

Canonical order keys take precedence. When absent, startup can copy `kd-orders`, group `kd-input-order:<id>` entries, and group legacy `kd-rate:` entries. It leaves the legacy keys in place. Input normalization accepts older item and milestone shapes.

1. The writer saves locally and updates its own view. `BroadcastChannel('kisandirect_live')` announces changed shared keys. Other same-origin tabs re-read storage on that message or on the browser storage event. Cart storage events also refresh cart UI. Each tab uses its own role session.
2. Across devices, eligible records are projected through `publicRecord` and queued. The default setup subscribes and publishes through Gun.js peers and also reconciles through the KeyVal REST path. A configured Firebase JSON URL instead selects the Firebase REST path and skips Gun startup. Cloud reconciliation recurs on a timer and on focus or reconnect.
3. Record comparison favors later stages, then timestamps and a deterministic tie-break. Firebase uses ETags for conditional writes. Local arrays and maps still use read-modify-write, so overlapping tab writes can race. Cloud peer availability and public transport trust constrain the demo.

## Accessibility and localization

| Color family | Approved tokens |
| --- | --- |
| Light Green | `--canvas` `#F0FDF4`, `--green-tint` `#DCFCE7`, `--green` `#16A34A` |
| Light Blue | `--blue-tint` `#E0F2FE`, `--blue` `#0284C7` |
| Yellow | `--yellow-tint` `#FEF9C3`, `--yellow` `#CA8A04` |
| Black | `--ink` `#111827`, `--secondary` `#374151` |
| White | `--white` `#FFFFFF` |

The page uses text for stages and errors, inherited icon color, focus outlines, keyboard handlers for the gate and tabs, and responsive layouts. Palette assertions cover token values and literal hex usage. Visual contrast and keyboard flow require browser checks.

`setKdLang` updates both selectors, the document language, static text, placeholders, and accessible names. The `kd-language` event triggers dynamic rendering. `kdText` interpolates values, and browser locale APIs format INR and quantities. The dictionary rows cover English, Telugu, Hindi, Kannada, Tamil, and Marathi. SMS feedback renders as text across language switches. The simulator's sample message uses English.

## Performance and deployment

Inline dictionaries, catalog, and CSS avoid separate application requests and runtime CSS generation. Gun subscriptions and the three-second REST reconciliation duplicate some synchronization work. The two-second fulfillment timer rereads shared storage and walks orders. Large histories and multiple signed-in tabs can amplify those costs. There are no measured timing or throughput budgets for this revision.

Both CI jobs serve verification. GitHub Pages can serve the root `index.html` directly. Check the published revision, the console on the hosted origin, and cross-device sync independently of local browser results. The generated manifest supports install metadata. Offline navigation requires separate caching.
