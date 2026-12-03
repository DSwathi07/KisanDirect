# KisanDirect

KisanDirect is a multilingual farm-to-mill marketplace and agri-input storefront for Indian farmers.

**[Open the live demo](https://dswathi07.github.io/KisanDirect/)**

## Problem and solution

Farmers can face unclear crop prices, multiple intermediaries, and separate trips to buy essential supplies. KisanDirect shows procurement rates and estimated payouts up front, connects farmers directly with mills, and gives farmers a single place to order supplies for doorstep delivery.

## Existing Solutions Comparison

| Solution | Established workflow | KisanDirect's demo focus |
| --- | --- | --- |
| e-NAM | Connects participating physical mandis through a national electronic trading network. [Official e-NAM FAQ](https://enam.gov.in/resources/faqs-of-enam) | Walks a farmer and a mill buyer through a direct listing and pickup workflow with estimated payout. |
| AGMARKNET | Collects and publishes mandi arrivals and price data. [Official AGMARKNET data-entry guide](https://www.agmarknet.gov.in/DailyDataEntry/Docs/SOP_DEO.pdf#page=7) | Shows daily estimates with optional same-day AGMARKNET quotes and locks the displayed rate into the demo order. |
| Traditional local mandis | Physical market yards facilitate local produce sales and trader participation. [Official e-NAM overview of APMC yards](https://enam.gov.in/stakeholders-Involved/Apmcs) | Brings harvest tracking and farm-input ordering into one six-language browser interface. |

KisanDirect demonstrates these two linked workflows using estimated rates by default and simulated logistics and payments. Farmer adoption, costs, and time savings remain unmeasured.

## Key features

1. **Direct harvest listings.** Farmers list crops in quintals, see daily mill procurement rates for 14 crops, and get an estimated payout before posting. The desktop grid shows two rows of seven, with Turmeric starting row two. Sunflower has a demo baseline of ₹6,850 per quintal. Buyers can update the day’s rates and filter listings by crop, village, and status.
2. **50-item agri-input storefront.** Search or browse five categories with ten products each: Seeds, Fertilizers, Crop Protection, Irrigation & Pipes, and Farm Tools. Product cards show pack sizes and prices. Checkout demonstrates UPI, net banking, wallets, and cash on delivery.
3. **Four-stage pickup and delivery tracking.** Farmer and buyer views share order milestones. The demo schedules assignment or dispatch after 90 minutes, pickup or delivery 24 hours later, and payment confirmation 30 minutes after that. Buyers can advance each active stage early.
4. **Six languages and farmer support.** The app supports English, Telugu (తెలుగు), Hindi (हिन्दी), Kannada (ಕನ್ನಡ), Tamil (தமிழ்), and Marathi (मराठी). The toll-free Kisan Call Centre number, **1800-180-1551**, is always visible in the Farmer Account. The call centre lists staffed hours of **6:00 a.m.–10:00 p.m. daily**. [Official Kisan Call Centre information](https://dackkms.gov.in/account/aboutus.aspx)

### Order workflows

| Workflow | Stages | Early actions |
| --- | --- | --- |
| Harvest pickup | Listed → Assigned → Picked Up → Paid | `Assign truck`, `Confirm pickup`, `Release payment` |
| Input delivery | Order Placed → Dispatched → Delivered → Paid | `Dispatch order`, `Confirm delivery`, `Confirm payment` |

The OTP appears on screen. The SMS form parses a sample message in the browser and creates a listing. The tracker assigns a demo vehicle and advances demo milestones. UPI, net banking, wallets, and cash on delivery record a payment choice and simulated confirmation. Use synthetic details in both roles.

### Daily mandi rates

The badge shows the active India market date. Each crop’s baseline and the Asia/Kolkata calendar date generate a repeatable estimate. Percentage changes compare the displayed rate with yesterday’s estimate. Buyer overrides apply to the chosen crop and date. Listings retain the rate at posting.

Live AGMARKNET rates are optional. To enable them for an origin, set the browser’s `localStorage` key `kd-agmarknet-url` to an HTTPS AGMARKNET JSON feed URL with browser CORS access. The URL can include `{date}` for the active `YYYY-MM-DD` date. Use a public feed or a browser-safe URL, since browser settings are visible to the user. The response must contain a `records` array with `commodity`, `arrival_date` (`DD/MM/YYYY` or `YYYY-MM-DD`), and `modal_price` (INR per quintal). The app takes the median of valid same-day quotes for each matched crop and labels those rates AGMARKNET. Buyer overrides take precedence. Estimates render immediately and cover unmatched crops, offline operation, and failed or timed-out requests. Remove the setting to disable the feed. [Official AGMARKNET mandi dataset](https://data.gov.in/catalog/current-daily-price-of-various-commodities-various-markets-mandi)

## Tech stack

- **Frontend** — Single-file HTML5, CSS3, and vanilla JavaScript. Open `index.html` directly for a quick preview. No package installation, build step, or application server is required.
- **Browser services** — Inline CSS and system fonts style the page without network requests. Browser `localStorage` preserves orders and rates, and `BroadcastChannel` shares changes across tabs. Optional cross-device demo sync uses Gun.js and REST when available.
- **Hosting** — The submitted demo link targets GitHub Pages. Serve the repository root over HTTP for local verification and same-origin tab sync.

## Try both roles

1. Open the live demo in two browser tabs.
2. Choose a language and use the on-screen demo OTP to sign in as a farmer in one tab and as a buyer or mill in the other.
3. List a crop or place an input order in the Farmer Account. Open the corresponding request in the Buyer Portal, advance its status, and check the Farmer tracker.

## Verify a checkout

- Run `node tests/smoke.test.js` to check markup, inline JavaScript, localization rows, catalog, OTP checks, and exact fulfillment deadlines.
- Run `node tests/browser.test.js` with Node.js 22 or later and `KD_BROWSER` set to a Chrome or Edge executable. It serves the checked-out page on loopback, creates a temporary browser profile, and blocks external page traffic. It exercises both roles, the four payment modes, order tracking across tabs, and the language selectors.
- See the evidence pack for observed results, the lifecycle matrix, and remaining judging gaps. [Evidence pack](CODEX_EVIDENCE_PACK.md) · [Architecture](ARCHITECTURE.md) · [Security review](docs/security-review.md)
