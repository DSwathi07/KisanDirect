# KisanDirect

KisanDirect is a multilingual farm-to-mill marketplace and agri-input storefront for Indian farmers.

**[Open the live demo](https://dswathi07.github.io/KisanDirect/)**

## Problem and solution

Farmers can face unclear crop prices, multiple intermediaries, and separate trips to buy essential supplies. KisanDirect shows procurement rates and estimated payouts up front, connects farmers directly with mills, and gives farmers a single place to order supplies for doorstep delivery.

## Key features

1. **Direct harvest listings.** Farmers list crops in quintals, see daily mill procurement rates for all 13 supported crops, and get an estimated payout before posting. Buyers can update the day’s rates and filter listings by crop, village, and status.
2. **50-item agri-input storefront.** Search or browse five categories with ten products each: Seeds, Fertilizers, Crop Protection, Irrigation & Pipes, and Farm Tools. Product cards show pack sizes and prices. Checkout demonstrates UPI, net banking, wallets, and cash on delivery.
3. **Four-stage pickup and delivery tracking.** Farmer and buyer views share order milestones. The demo schedules assignment or dispatch after 90 minutes, pickup or delivery 24 hours later, and payment confirmation 30 minutes after that. Buyers can advance each active stage early.
4. **Six languages and farmer support.** The app supports English, Telugu (తెలుగు), Hindi (हिन्दी), Kannada (ಕನ್ನಡ), Tamil (தமிழ்), and Marathi (मराठी). The toll-free Kisan Call Centre number, **1800-180-1551**, is always visible in the Farmer Account. The call centre lists staffed hours of **6:00 a.m.–10:00 p.m. daily**. [Official Kisan Call Centre information](https://dackkms.gov.in/account/aboutus.aspx)

### Order workflows

| Workflow | Stages | Early actions |
| --- | --- | --- |
| Harvest pickup | Listed → Assigned → Picked Up → Paid | `Assign truck`, `Confirm pickup`, `Release payment` |
| Input delivery | Order Placed → Dispatched → Delivered → Paid | `Dispatch order`, `Confirm delivery`, `Confirm payment` |

The demo uses simulated OTP, illustrative rates, and simulated logistics and payment confirmations. Use sample details when trying it.

## Tech stack

- **Frontend** — Single-file HTML5, CSS3, and vanilla JavaScript. Open `index.html` directly for a quick preview. No package installation, build step, or application server is required.
- **Browser services** — Tailwind CSS and Google Fonts load from CDNs. Gun.js provides real-time peer sync, with REST as a fallback. Browser `localStorage` preserves orders and rates offline, and `BroadcastChannel` shares changes across tabs.
- **Hosting** — GitHub Pages serves the static application.

## Try both roles

1. Open the live demo in two browser tabs.
2. Choose a language and use the on-screen demo OTP to sign in as a farmer in one tab and as a buyer or mill in the other.
3. List a crop or place an input order in the Farmer Account. Open the corresponding request in the Buyer Portal, advance its status, and check the Farmer tracker.
