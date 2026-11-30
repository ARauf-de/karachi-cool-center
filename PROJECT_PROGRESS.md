# PROJECT_PROGRESS (Karachi Cool Center, round 3)

Sandbox cannot run npm/vite, so checks are limited to `node --check` (backend), a TypeScript syntax-only pass over all frontend files, and a script that checks every t("...") key exists in both Urdu and Punjabi dictionaries. NOTHING has been run in a browser.

## Verified DONE (audited 2026-10-11)
- Backend: repair model/controller (qty x rate lines, payments log, claimFree, billNo counter, warranties endpoint), settings fields + migration, Product model/controller/routes (+ `/products/public`), request alerts (`utils/notify.js`, email + optional CallMeBot, `homeService`), customers API with appliances/due, dashboard API with warranty/product counts. All pass `node --check`.
- Frontend: pad-style editable bill (`pages/admin/RepairBill.jsx`), LineItemsEditor Qty|Description|Rate|Amount, RepairDetail payment log + free/charged warranty claim, Customers+Appliances merged (`components/admin/ApplianceForm.jsx`, Appliances page removed, route redirects), Repairs list (bill no., unpaid filter), Products admin page + productApi + image compression.
- i18n core (`src/i18n/*`, provider in main.jsx, Nastaliq font + RTL CSS). Public pages Home/About/Contact/NotFound/RequestService/ServicesPage + ServiceCards/ApplianceShowcase/ExtraServices/ApplianceRows use t(); dictionaries `dict/home.js, about.js, request.js`: 0 missing keys. Request form has home-service checkbox + "Also send on WhatsApp".

## Step update (after audit)
- DONE + checked (syntax pass 0 errors, dict coverage 0 missing): `pages/admin/Warranties.jsx`, `pages/public/UsedItems.jsx`, `i18n/dict/common.js`, PublicLayout (language switcher desktop+mobile, `dir`/`lang-rtl` wrapper, Used items link, translated nav/footer).

- DONE + checked: NotificationBell (AdminLayout), Dashboard warranty/products/new-request cards, Requests page (home service badge, time), Settings page fields (city, years, currency, bill line/footer, next bill no, alert email), data/shop.js defaults, README section. Static checks: syntax 0 errors, import/export consistency 0 problems (frontend+backend), no undefined names.

## NOT DONE / partial (items 1-4 below are now DONE)
1. `pages/admin/Warranties.jsx` and `pages/public/UsedItems.jsx` are imported in App.jsx but did not exist (build would fail) -> being created now.
2. PublicLayout: no language switcher, no translation, no `dir`/font wrapper, no "Used items" link.
3. Admin: notification bell (AdminLayout), Dashboard warranty cards/new-request list/products stats, Requests page (home-service badge, time).
4. Settings page fields (city, experienceYears, currency, billServicesLine, billFooterNote, nextBillNo, notifyEmail), `data/shop.js` defaults, Dashboard "appliances" link.
5. README update, final checks, zip.

## Next action
Update backend/tests if needed, build zip (no node_modules/.env), deliver to user.

## Update 2026-10-12
- DONE + checked (syntax 0 errors, imports 0 problems): Products simplified (For sale / Sold only), bill font fixed (`.bill-sheet` CSS), customer address on bill + bill text, Telegram phone alert in `utils/notify.js` (+ `.env.example`, README), bell polls every 15 s and shows (n) in the tab title, Requests page auto-refreshes every 20 s.
- Delivered to user as individual files (not zip).
- Known/unverified: nothing was run in a browser. User reported "requests not visible" - cause not confirmed; asked user to check backend terminal / Requests > All tab.
- Next action: wait for user feedback (Telegram keys, whether requests now appear).
- 2026-10-12: Customers table made clearer (name+phone, address, appliances, repairs, due). Full project zip delivered.

## 2026-10-17 — Round 4
- Product photos: `utils/cloudinary.js` now uses Cloudinary when configured and FALLS BACK to MongoDB (`Photo` model, served at `GET /api/photos/:id`) if Cloudinary is missing or fails, so photo upload never fails because of the image service. Real Cloudinary error is logged in the backend terminal.
- Products: backend simplified to For sale / Sold (no seller/buyer/buy price).
- Repairs: one job can have several appliances (fridge + AC + ...). `Repair.appliances[]` (main = `appliance`), each bill line has optional `appliance`. New-repair form has tick-boxes + a problem box per appliance; "Change appliances" on the repair page; bill shows a heading per appliance with its lines under it.
- Website request form: customer can pick several appliances; convert-to-repair creates one appliance record per item.
- Requests page opens on "All" and tabs show counts (backend returns `counts`).
- Frontend: `assetUrl()` for relative image URLs; helpers `jobAppliances`, `applianceTitle`, `applianceNames` in `lib/format.js`.
- Verified statically only (syntax 0, imports 0, undefined names 0). Not run in a browser.
- 2026-10-17: Two-step sign-in. Password -> emailed 6-digit code (`POST /auth/verify-login-otp`). `LOGIN_OTP=off` in backend/.env disables it. Existing 7-day refresh cookie still keeps a browser signed in until Logout.
- 2026-10-17: Home hero text is editable in Dashboard -> Settings ("Home page — top heading": badge, heading parts, coloured words, subtitle). `GET /settings` is no longer cached, so saved changes show on the next page load (the old 30s+120s cache made edits look like they did not save).

## 2026-10-29 — Round 5 (security, new system, bill size, videos)
- Login is 3 steps, always: captcha picture (own SVG captcha, one-use, `GET /auth/captcha`) + password -> emailed 6-digit code (`/auth/verify-login-otp`) -> dashboard. Registration also needs the captcha. "Admin login" button in the navbar (desktop + mobile) and footer.
- Security: 5 wrong passwords lock the account 15 min; same error + same timing for unknown users; password must have a letter and a number; sessions last at most 24 h (default 12 h, `REFRESH_TOKEN_EXPIRY` is capped); dashboard auto-signs-out after 30 min idle; private API responses are `no-store`; HSTS/Permissions-Policy headers in `frontend/vercel.json`; captcha has its own rate limit. `LOGIN_OTP=off` no longer exists.
- Dashboard -> "New system / backup" (admin only): download full JSON backup; "Create new system" erases customers/appliances/repairs/products/pictures/requests and resets settings (bill no. back to 1). Needs password + emailed code + typing NEW SYSTEM. Option: remove all accounts (first new registrant becomes admin) or keep only my admin. `freshSystem` flag stops the sample Karachi Cool Center details/services from being seeded back.
- Bill printing: paper size from Settings -> Bill (A5 default, A4, A5 landscape, half-letter), also selectable on the bill page; `@page` is injected per choice and the sheet is zoomed to fit one page.
- Products: up to 2 videos per product (+6 photos). Big videos go browser -> Cloudinary with a signed upload (`GET /products/upload-signature`), small ones (<=12 MB) are stored in MongoDB if Cloudinary is off (`/api/photos/:id` supports Range). Website "Used items" shows a Video badge and plays videos.
- Still unverified in a browser; static checks only.

## Round 6 — more features
- **Reports** (admin): money received (from the payment log), expenses, profit, still-to-collect, 12-month bars, expenses by type, top customers, unpaid bills with WhatsApp reminder. API: `GET /api/reports/summary?from&to`.
- **Expenses** (admin): add/edit/delete, filter by type/date/search, CSV export. API: `/api/expenses`.
- **Track my repair** (public `/track`): bill number + last 4 phone digits -> status, total/paid/balance, warranty end. API: `POST /api/track` (rate-limited 30/hour, one generic "not found" message). Translated (ur/pa).
- **WhatsApp payment reminder** buttons on Repairs list and Reports (Roman-Urdu message, `lib/remind.js`).
- **CSV export** (Excel-ready) for Repairs, Customers, Expenses (`lib/csv.js`).
- Not run against a real database/browser yet: test Reports with some payments and expenses first.

## Round 7 — follow-ups
- **Follow-ups** page (`/dashboard/followups`, API `GET /api/repairs/followups?months=`): customers whose last completed job is 3/6/9/12+ months old and who have not come back; WhatsApp "service time" message (Roman Urdu) and call button.
- **Customer page**: "Statement" (CSV of all bills with total/paid/due) and "Remind" (WhatsApp) when the customer owes money.
- Not tested against a real database yet.

## Round 8
- `backend/scripts/make-admin.js` (`npm run make-admin -- <email>` / `-- --list`): approve an account and make it admin when nobody can approve it.
- `START_HERE.txt`: step-by-step run guide.

## Round 9 — Products back to full trading + quick payments
- Products: statuses To buy / For sale / Sold / Dropped; seller name+phone, buy price+date; buyer name+phone, sold price+date; automatic profit/loss; summary strip (stock asking value, money in stock, sold total, profit).
- Reports: "profit" now also subtracts used items bought in the period.
- Repairs list: "Receive" button (amount starts at the full balance, date, note) next to "Remind".

## Round 10 — technicians + spare parts
- Repairs can be **assigned to a technician** (RepairDetail > Status card). Repairs list: filter All / My jobs / Not assigned / per person, and the name shows on each row. API: `assignedTo` on create/update, `GET /repairs?assigned=me|none|<id>`, `GET /team/assignable` (any signed-in staff).
- **Spare parts** page (`/dashboard/parts`): stock quantity, cost/price, low-stock warning level, "Stock in / Stock out" with history (atomic, never below 0), category and low-stock filters, stock value. API `/api/parts`.

## Round 11 — activity log + attention panel
- **Activity log** (admin, `/dashboard/activity`, API `GET /api/activity`): who did what (repairs created/edited/status/payments/deleted, products, expenses, spare-part stock, settings, team), kept 180 days (TTL). Written by `utils/activity.js` (never blocks a request).
- **Dashboard "Today" + "Needs your attention"** (API `GET /api/alerts`): new repairs today, money received today (admin), new online requests, total unpaid, low spare parts, jobs stuck 3+ days, warranties ending within 14 days.

## Round 12 — one-window repair + one-page bill
- **New repair** is now a single window: type the customer (name, phone, address) and the appliance(s) right there; nothing has to be created first. Old customers can still be picked (with their appliances). A typed phone number that already exists is detected and the repair goes to that customer. API: `POST /repairs` accepts `newCustomer` and `newAppliances` (with a temporary `key`; bill lines may refer to `tmp:<key>`); if saving fails, the customer/appliances just created are removed again.
- **Bill**: whole bill now fits ONE page (the print zoom is measured from the real sheet height per paper size, so heading + lines + totals + warranty never split); "No." is now "Bill No."; "(W) = covered by warranty" legend under the lines; faint fridge + AC drawing in the background; A5 has 8 empty rows instead of 10.
- Warranty is optional: New repair has a "Give warranty on this job" switch (off by default). Off = months/days 0, no conditions, and the bill (print + WhatsApp text) shows nothing about warranty; the "No warranty is given" line was removed. On = period, conditions, (W) marks and the per-line "Under warranty" tick appear.
