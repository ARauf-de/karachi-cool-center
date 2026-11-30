# Repair Shop — Website + Staff Dashboard

A full-stack web app for an AC & refrigerator repair shop.

* **Public website** — animated home page with a 3D air-conditioner, live services & prices, contact/about pages and an online "Book a repair" form.
* **Staff dashboard** — customers, appliances, services & prices, repairs (payments, warranty, warranty claims), website booking inbox, team approval and editable shop settings (name, phones, logo…).
* **Security** — email OTP verification, httpOnly-cookie JWT sessions with refresh-token rotation, admin/staff roles, rate limiting, input sanitising.

```
shop/
├── backend/    Express 5 + MongoDB (Atlas) + Cloudinary + Nodemailer   -> deployed to Vercel as a serverless function
├── frontend/   React 18 + Vite + Tailwind + Framer Motion + Three.js   -> deployed to Vercel as a static site
├── README.md
└── .gitignore
```

---------------------------------------------------------------------------------------------------

## Karachi Cool Center — quick start

```bash
npm run install:all     # installs backend + frontend (run once, from this folder)
# create backend/.env from backend/.env.example (MONGODB_URI + two secrets), then:
npm run dev             # starts backend (5000) AND frontend (5173) together -> http://localhost:5173
```

* The shop details (name, address, phone / WhatsApp numbers, owner, services) are built into the website, so the
  public pages always show them — even if the backend or database is offline.
* The first time the backend connects to an **empty** database it fills in the shop settings and the service list
  automatically. It never overwrites anything you changed in the dashboard. `npm run seed` does the same on demand;
  `npm run seed -- --force` (inside `backend/`) resets settings and services to the defaults.
* **Rates are never fixed.** The service list only gives names to pick from. On every repair you type the work done and
  the amount you actually charged (rates differ per customer), tick which lines are under warranty, and set the warranty
  (months + days) and its conditions. The service date is today by default and can be changed. Warranty starts when the
  repair is marked *Completed* and expires by itself on the end date.
* **Bill:** open a repair -> "Bill / Invoice". It shows shop name, address, owner, phones, service date, items, totals,
  warranty (period, start, end, covered items, conditions). "Print / Save as PDF" (choose *Save as PDF*), "Send on
  WhatsApp" (sends the bill text to the customer's number), or "Copy as text". The public website shows no prices.
* In the backend `.env`, if `mongodb+srv://` times out (`queryTxt ETIMEOUT`, DNS problem), use the plain
  `mongodb://host1,host2,host3/...` connection string from Atlas instead.
* **"Request failed (500)" / "The server is not responding" in the browser** means the frontend cannot reach the
  backend. Check, in this order: (1) is the backend running? open http://localhost:5000/api/health — it must answer
  `"status":"ok"`; (2) `"database":"not connected"` there means `MONGODB_URI` in `backend/.env` is wrong or Atlas
  Network Access does not allow your IP (`0.0.0.0/0`); (3) a terminal message about missing environment variables
  means `backend/.env` is incomplete.
* The six 3D appliances live in `frontend/src/components/three/Appliance3D.jsx`; their texts are in
  `frontend/src/data/shop.js`.

---------------------------------------------------------------------------------------------------

## What's new in this version (bills, products, alerts, languages)

* **Bill like the paper pad** — Repair → *Bill*. Qty / Description / Rate / Amount, bill number, party name, signature line. Press **Edit bill** to change anything, then Print / Save as PDF or Send on WhatsApp. To continue your paper book, set **Next bill number** in *Shop settings* (e.g. 308).
* **Payments** — on the repair page use *Add payment* any time later (date + note). Every payment is listed on the bill.
* **Warranty** — *Warranties* page shows running / ending in 14 days / expired. For a warranty claim choose **Free of charge** or **Charged**; free jobs print "FREE REPAIR UNDER WARRANTY" on the bill.
* **Customers + appliances** are one page; add appliances from the customer row or customer page.
* **Products** — items to buy from customers or to sell (photos, model, inverter / non-inverter, prices). Tick *Show on the website* to list it on the public *Used items* page.
* **Request alerts** — every website request appears in *Requests*, in the bell at the top of the dashboard (who / when / why, refreshes every 30 s, optional sound + pop-up) and is e-mailed to *Alert email* (Shop settings). **WhatsApp alert to the owner** is automatic only if you add `CALLMEBOT_PHONE` + `CALLMEBOT_APIKEY` to `backend/.env` (free service: message "I allow callmebot to send me messages" to +34 644 51 95 23 on WhatsApp to get the key, see callmebot.com). Without it, the customer sees an "Also send on WhatsApp" button after submitting. (A fully official automatic WhatsApp message needs the paid Meta WhatsApp Cloud API.)
* **Phone push alert (Telegram, free, recommended)** — 1) In Telegram search **@BotFather**, send `/newbot`, copy the token. 2) Open your new bot and press Start / send "hi". 3) Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and copy the number after `"chat":{"id":`. 4) Put `TELEGRAM_BOT_TOKEN=` and `TELEGRAM_CHAT_ID=` in `backend/.env`, restart the backend. Every new website request then arrives as a Telegram notification on the phone. On Vercel add the same two variables.
* **Languages** — selector in the website menu: English / اردو / پنجابی (Shahmukhi). Only the public website is translated; dashboard, bills and payments stay English. Translations live in `frontend/src/i18n/dict/*.js` — have a native speaker review them; edit/add lines there.
* **Selling this system to another shop** — everything is in *Dashboard → Shop settings*: shop name, owner, city, years of experience, phones, WhatsApp, address, logo, bill header line, bill footer, currency, bill number. No code change needed.

## 1. What you need (all free tiers are enough)

| Service | Used for |
|---|---|
| [MongoDB Atlas](https://www.mongodb.com/atlas) | database |
| [Cloudinary](https://cloudinary.com) | shop logo / profile pictures |
| A Gmail account (or any SMTP mail service) | sending OTP verification emails |
| [GitHub](https://github.com) | holds the code |
| [Vercel](https://vercel.com) | hosting (two projects: backend + frontend) |
| Node.js **22** | running things on your computer |

---------------------------------------------------------------------------------------------------

## 2. MongoDB Atlas setup

1. Create a free **M0** cluster.
2. **Database Access → Add New Database User** → choose a username + password (use letters/numbers; if you use symbols, URL-encode them). Role: *Read and write to any database*.
3. **Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`)**. This is required because Vercel's servers have changing IP addresses.
4. **Database → Connect → Drivers** → copy the connection string and put your database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/repair-shop?retryWrites=true&w=majority`
   This is your `MONGODB_URI`. Collections are created automatically.

## 3. Cloudinary setup

Dashboard → copy **Cloud name**, **API Key**, **API Secret** into `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
(Only needed for uploading the shop logo / profile pictures. Images are 4 MB max, JPG/PNG/WebP.)

## 4. Email / OTP setup (Gmail)

1. Turn on **2-Step Verification** for the Gmail account.
2. Google Account → Security → **App passwords** → create one → copy the 16 characters.
3. `EMAIL_USER=yourshop@gmail.com`, `EMAIL_PASSWORD=<the 16 characters, no spaces>`.

Other providers: also set `EMAIL_HOST` (e.g. `smtp.example.com`) and `EMAIL_PORT` (587 or 465).
In development, if `EMAIL_USER` is empty, OTP codes are **printed in the backend terminal** instead of emailed. In production, email must be configured.

## 5. Environment variables

### Backend (`backend/.env.example` → `backend/.env`, or Vercel → Settings → Environment Variables)

| Variable | Required | Meaning |
|---|---|---|
| `MONGODB_URI` | yes | Atlas connection string (section 2) |
| `ACCESS_TOKEN_SECRET` | yes | random secret, **at least 32 characters** |
| `REFRESH_TOKEN_SECRET` | yes | a *different* random secret, at least 32 characters |
| `CORS_ORIGIN` | yes | your frontend address(es), comma separated, **no trailing slash**, e.g. `https://my-shop.vercel.app` |
| `EMAIL_USER`, `EMAIL_PASSWORD` | yes in production | OTP emails (section 4) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for images | section 3 |
| `ACCESS_TOKEN_EXPIRY` / `REFRESH_TOKEN_EXPIRY` | no | default `15m` / `7d` |
| `OTP_SECRET`, `EMAIL_FROM`, `EMAIL_HOST`, `EMAIL_PORT`, `DNS_SERVERS` | no | optional extras |
| `PORT`, `NODE_ENV` | no | local only (`NODE_ENV` is set to `production` by Vercel automatically) |

Generate a secret (run it twice, one for each token secret):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

In production the backend **refuses to log anyone in** if a token secret is a placeholder or shorter than 32 characters.

### Frontend (`frontend/.env.example`)

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Leave as `/api` (recommended, see section 12). Or a full URL `https://your-backend.vercel.app/api`. |
| `VITE_CURRENCY` | optional, label before prices, default `PKR` |

**Never commit a real `.env` file.** `.gitignore` already blocks them; only the `.env.example` files are committed.

---------------------------------------------------------------------------------------------------

## 6. Run it on your computer

```bash
# Terminal 1 - backend
cd backend
cp .env.example .env        # then edit .env: MONGODB_URI + two secrets (email/cloudinary optional locally)
npm install
npm run dev                 # http://localhost:5000   (check http://localhost:5000/api/health)

# Terminal 2 - frontend
cd frontend
cp .env.example .env        # keep VITE_API_BASE_URL=/api
npm install
npm run dev                 # http://localhost:5173   (Vite forwards /api to the backend on port 5000)
```

Open http://localhost:5173 → **Staff login → Create an account**.
**The first account that completes OTP verification becomes the admin** (so register yourself first, right after deploying). Everyone who registers later is "staff" and must be approved by the admin under *Dashboard → Team*.

Different backend port? `DEV_API_TARGET=http://localhost:4000 npm run dev`.
Tests (need a MongoDB at `mongodb://127.0.0.1:27017`, or set `MONGODB_URI` / `TEST_MONGODB_URI`): `cd backend && npm test && npm run test:api`.

---------------------------------------------------------------------------------------------------

## 7. Put the code on GitHub

```bash
cd shop
git init
git add .
git status          # make sure NO .env file appears in the list (only .env.example)
git commit -m "Repair shop"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

One repository, two Vercel projects (next sections).

---------------------------------------------------------------------------------------------------

## 8. Deploy order (important)

The three steps depend on each other, so follow this order:

1. **Deploy the backend** (section 9) → you get `https://<backend>.vercel.app`.
2. **Put that backend address into `frontend/vercel.json`**, push, **deploy the frontend** (section 10) → you get `https://<frontend>.vercel.app`.
3. **Go back to the backend project**, set `CORS_ORIGIN=https://<frontend>.vercel.app`, and **Redeploy** the backend.

## 9. Deploy the backend to Vercel

1. Vercel → **Add New → Project** → import your GitHub repo.
2. **Root Directory:** `backend`. Framework preset: **Other**. Leave build/output settings empty.
3. **Environment Variables:** add everything from the backend table above (`MONGODB_URI`, both secrets, `CORS_ORIGIN`, email, Cloudinary). For the first deploy `CORS_ORIGIN` may be a placeholder; you fix it in step 3 of section 8.
4. **Deploy**. Open `https://<backend>.vercel.app/api/health` — you should see `{"success":true,"status":"ok",…}`.
5. Tip: Settings → Functions → set the **Function Region** close to your Atlas cluster's region.

How it works: `backend/api/index.js` exports the Express app and `backend/vercel.json` sends every request to it. The database connection is cached between requests, nothing is written to disk (uploads go straight to Cloudinary), and request bodies stay under Vercel's 4.5 MB limit.

## 10. Deploy the frontend to Vercel

1. Edit `frontend/vercel.json`: replace `YOUR-BACKEND.vercel.app` with your backend domain (e.g. `my-shop-api.vercel.app`; no `https://`, no trailing slash). Commit and push.
2. Vercel → **Add New → Project** → same repo.
3. **Root Directory:** `frontend`. Framework preset: **Vite** (auto-detected). Leave `VITE_API_BASE_URL` unset.
4. **Deploy**. React-Router pages like `/dashboard/customers` work on refresh thanks to the rewrite in `vercel.json`.

If you forget step 1, the build stops with a message explaining exactly what to change (it never publishes a site that cannot reach its backend).

## 11. Production API configuration — and why `/api`

The browser only ever talks to **your frontend domain** (`/api/...`); Vercel forwards those calls to the backend. This keeps the login cookie *first-party*, which is what makes login work on **Safari / iPhone** — they block cookies when a site on `a.vercel.app` talks to a different site on `b.vercel.app`.

**Alternative (environment-variable mode):** in the frontend Vercel project add `VITE_API_BASE_URL=https://<backend>.vercel.app/api` and redeploy. It works in Chrome/Edge/Firefox, but Safari/iPhone will not keep the login unless both sites sit on one custom domain (e.g. `www.myshop.com` + `api.myshop.com`). The backend already sends the right cross-site cookie flags (`SameSite=None; Secure`) for this.

## 12. CORS configuration

`CORS_ORIGIN` on the **backend** must contain the exact address people use to open the website: `https://<frontend>.vercel.app` (and your custom domain once you add one):

```
CORS_ORIGIN=https://my-shop.vercel.app,https://www.myshop.com
```

* no trailing slash, no spaces inside an address, comma between several;
* this is needed **even in the `/api` proxy mode** (browsers attach an `Origin` header to login/save requests);
* Vercel *preview* URLs differ from the production URL, so add them if you test previews;
* after changing an environment variable, **redeploy** the project.

---------------------------------------------------------------------------------------------------

## 13. Troubleshooting

| Symptom | Fix |
|---|---|
| "Origin not allowed by CORS" / login does nothing | `CORS_ORIGIN` on the backend is wrong or you did not redeploy (section 12). |
| "Cannot reach the server" / 404 on `/api/...` | `frontend/vercel.json` still has the placeholder / wrong backend domain. |
| "Database is unavailable" (503) | Atlas Network Access must allow `0.0.0.0/0`; check `MONGODB_URI` and the user's password. |
| Registration says email could not be sent | `EMAIL_USER` / `EMAIL_PASSWORD` (Gmail App password) are missing or wrong. |
| "Server auth configuration is insecure" | Token secrets are placeholders or < 32 chars. |
| Logo upload fails | Cloudinary variables missing; file must be JPG/PNG/WebP ≤ 4 MB. |
| Locked out of admin | Admin is whoever verified first. Fix in Atlas: set `role: "admin"`, `isApproved: true` on your user. |
| "Too many requests" for everybody | The rate limiter counts per IP; see "Known limitations". |

## 14. Known limitations (read once)

* Rate limiting is kept in memory **per serverless instance**, so it stops casual abuse but is not a hard global limit. In proxy mode all visitors may arrive from Vercel's own addresses, so limits (e.g. 10 booking requests per hour) can be shared between visitors. Raise the numbers in `backend/src/middleware/security.middleware.js` if your shop gets heavy traffic.
* There is no screen yet for a staff member to change their own password or profile picture (the backend endpoints `/api/auth/change-password`, `/api/auth/account`, `/api/auth/profile-picture` exist and work).
* No password-reset-by-email flow exists (an admin can remove and re-invite a staff member).
* If you ever put a real MongoDB password in a file that was shared or zipped (an earlier version of this project did), **rotate that password in Atlas**.

## 15. API map (frontend → backend)

`/api/auth/*` register · verify-otp · resend-otp · login · logout · refresh · me · account · change-password · profile-picture
`/api/settings` GET public, PUT/PATCH admin (multipart, field `logo`) · `/api/services` (+ `/manage`) · `/api/customers` (+ `/:id/appliances`) · `/api/appliances` · `/api/repairs` (+ `/warranty-candidates`) · `/api/service-requests` (POST public) · `/api/team` admin · `/api/dashboard` · `/api/health`


## Security, new system and media (latest)
- **Sign-in**: captcha picture + password, then a 6-digit code emailed to the account. 5 wrong passwords lock the account for 15 minutes. Sessions end after 12 hours (max 24) or 30 minutes without activity.
- **Dashboard -> New system / backup** (admin): download a full backup, or erase everything to hand the software to a new owner (password + emailed code + typing `NEW SYSTEM`).
- **Bill paper**: Dashboard -> Shop settings -> Bill paper size (A5 = normal bill book).
- **Videos**: Products can have 2 videos. Put the Cloudinary keys in `backend/.env` for big videos; without them videos up to 12 MB are kept in the database.

### New in Round 6
Dashboard -> **Reports**, **Expenses** (admin only); public page `/track`; "Remind" (WhatsApp) buttons for unpaid bills; "Export Excel (CSV)" on Repairs, Customers and Expenses.
