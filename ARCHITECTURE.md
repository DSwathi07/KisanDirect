# KisanDirect architecture

KisanDirect is a static farm-to-mill marketplace and agri-input storefront. `index.html` contains the interface, translation dictionary, domain rules, and rendering code. It runs without a build step or backend. The current page uses Tailwind's CDN script and Google Fonts for presentation. Use a shared static HTTP origin for synchronization checks. The direct-file launch described in `README.md` is suitable for a quick preview, but browser behavior for file-URL storage can vary.

```text
Startup Language & OTP Gate
    |
    +-- Select language or use the displayed default
    +-- Validate 10-digit phone -> show demo OTP -> verify phone/code
    |
    +-- "Are you a farmer?" -> Yes -> Farmer Account
    |                                    |-- List and track own harvest
    |                                    +-- Shop, check out and track inputs
    |
    +-- No -> Confirm Buyer / Mill Account -> Buyer / Mill Portal
                  |                               |-- KPIs and listing filters
                  |                               |-- Verify pickup and release payment
                  |                               +-- Review input deliveries
                  +-- Decline -> Return to phone gate
```

`readSession` restores a valid stored role and phone. Otherwise, `showLogin` hides the application shell, makes it inert, and focuses the gate heading. The gate offers all six languages and defaults to English if needed. An explicit language change is optional. The generated four-digit demo OTP is shown in the page banner and held in memory for the current phone. Role confirmation persists the session and routes the account. Switch Number / Logout clears session keys and reopens the gate. Identity, role selection, and ownership checks run in the browser. A user with local storage access can change the demo data.

## Harvest sale and logistics

The farmer enters their name, village, crop, and quantity in quintals. Daily mandi estimates are derived from crop baselines and the Asia/Kolkata date. The form displays the estimated payout and stores the rate at listing time. The buyer view reads the shared listing collection and offers status, crop, and village filters. Farmer tracking uses the signed-in phone to scope records.

```text
Listed (open)
    | +1h 30m from listing -> assign a simulated truck and driver
    v
Assigned (truck)
    | +24h from assignment -> record pickup
    | Buyer can confirm pickup early
    v
Picked Up (pickup)
    | +30m from pickup -> record payment
    | Buyer can release payment early
    v
Paid (paid)
```

`advanceOrder` derives each deadline from the preceding milestone, then applies all deadlines that have elapsed. It uses a simulated fleet and a deterministic order-and-village match for vehicle and driver details. The tracker shows localized notes about truck search, scheduled farm pickup, and payment processing. It displays dates in Asia/Kolkata using the selected locale. Upcoming dates carry a Scheduled label. The persisted fields `createdAt`, `assignedAt`, `pickedUpAt`, and `paidAt` are epoch milliseconds. Scheduled transitions record the deadline even if a later check discovers it.

The buyer controls are **Confirm pickup** at Assigned and **Release payment** at Picked Up. The handler checks the persisted buyer session, reconciles the schedule, reloads the listing, and matches the clicked status to its latest status. A valid action stores the actual confirmation time, so early pickup shifts the payment deadline. The paid procurement KPI is recalculated from listings in Paid. Vehicle, pickup and settlement updates are simulated. The README refers to a truck scan and input dispatch controls. The current page uses buyer confirmation buttons for harvest and scheduled dispatch for inputs.

On the first schedule-version pass, recorded milestones less than ten minutes apart identify older accelerated demo orders. The app clears their outdated completion times, retains vehicle identity, rebuilds the timeline from creation where available, and evaluates the stage against the current time. An order can temporarily return to an earlier stage if its revised deadlines are still ahead. The version marker prevents valid early confirmations from being treated as legacy timings on later checks.

## Agri-input checkout and fulfillment

```text
Catalog and category filter -> Select quantity -> Cart
    |
    v
Verified farmer -> Delivery address and six-digit pincode
    |
    +-- Pay Online -> UPI app or ID / bank / wallet
    |                    +-- Simulate payment and recheck session/cart
    +-- Pay Cash -> Cash on Delivery
    |
    v
Persist order -> Clear cart -> Open farmer delivery tracker
    |
    v
Order Placed (0) -> Dispatched (1) -> Delivered (2) -> Paid (3)
                 +90m             +24h              +30m
```

The cart preserves item quantity and unit price. Checkout stores an order snapshot and total with the address, farmer phone, payment label, and delivery state. Online checkout guards against repeat submission and checks for a changed session or persisted cart after its simulated delay. Order persistence precedes cart removal. The same deadline engine uses a simulated van fleet for inputs. Input records use the same timestamp fields, with `pickedUpAt` corresponding to Delivered in the input UI. The final Paid state is a simulated workflow milestone. Checkout has no payment gateway.

## Persistence and cross-role synchronization

| Running key | Representation |
| --- | --- |
| `kd-orders` | JSON array of harvest records and seeded samples |
| `kd-input-order:<id>` | One JSON record per input order |
| `userRole`, `farmerPhone`, `userPhone` | Session role and role-specific phone strings. `kd-farmer-phone` is removed as legacy cleanup. |
| `kd-cart:<phone>`, `kd-cart:guest` | JSON arrays of cart items |
| `kd-lang` | Selected language code |
| Rates | In-memory estimates derived by India calendar date |

The canonical key contract for future work is specified in [AGENTS.md](AGENTS.md).

```text
Action or fulfillment tick in Tab A
    -> Read latest persisted records, validate and write
    -> Update local state and render Tab A
                        |
                        +-- Same-origin storage event in Tab B
                              -> Refresh affected state and render
                              -> Apply changed role/phone and reset account UI

Farmer lists -> Shared harvest records <- Deadline scheduler and buyer confirmations
Farmer tracks <- Reopen original farmer account <- Review order as buyer
```

`processFulfillment` checks immediately on startup, every two seconds while running, on `pageshow`, and when a tab becomes visible. Browsers may throttle background timers. The next check catches up from persisted timestamps, including after the page has been closed. Storage events refresh other tabs within the same origin and browser profile. Language change events re-render the current document. One profile shares one persisted session across tabs, so signing in as a buyer also updates a farmer tab to the buyer role. Verify the cross-role handoff by switching roles and returning to the original farmer phone. Separate profiles or devices have separate data. Read-before-write limits stale actions. Concurrent read-modify-write operations on the harvest array can still lose an update because storage events propagate writes without transactional locking.

## Localization boundary

`setKdLang` updates the document language, selectors, static text, placeholders, and accessible labels, then dispatches `kd-language` for dynamic rendering. `kdText` looks up dictionary entries and interpolates runtime values. Currency and quantity formatting use locale-aware browser APIs. Some SMS simulator feedback is hardcoded in English and requires translation to meet the six-language contract fully.
