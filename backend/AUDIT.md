# Backend Audit Report (shop.zip, original code)

## Blockers (app could not run at all)
1. `src/routes/` is empty and `app.js` mounts no routes -> every API call returned 404.
2. `src/index.js` connects to MongoDB but never calls `app.listen()`.
3. `auth.middleware.js` and `user.controller.js` import `../models/user.models.js`; the real file is `user.model.js`.
4. `user.controller.js` imports `uploadOnCloudinary`; `cloudinary.js` exports `uploadToCloudinary`.
5. `repair.model.js` (a CONTROLLER) lives in `controllers/` with a model-style name; the real repair model is in `models/`.
6. `service.controller.js` uses `mongoose.Types.ObjectId` but never imports `mongoose` -> ReferenceError.
7. `package.json` lists `cookie-parse` (wrong package); code imports `cookie-parser` -> crash on boot.
8. `sendEmail.js` exports a bare transporter; `generateOtp.js` uses `Math.random()` (not cryptographically secure); neither is wired to any route.

## Auth bugs
9. Schema field is `refreshToken`, controllers read/write `refreshtoken` -> refresh tokens never saved, refresh always failed, and logout did nothing.
10. `.env` has `ACCESS_TOKEN_SECRET_EXPIRY` but code reads `ACCESS_TOKEN_EXPIRY`; `REFRESH_TOKEN_SECRET` / `REFRESH_TOKEN_EXPIRY` do not exist -> `jwt.sign` throws on login.
11. `userSchema.pre("save", async function (next) {... next() })` - Mongoose 9 no longer passes `next` to async hooks -> "next is not a function" on every user save.
12. Register required a profile picture (bad for a staff signup), never sent OTP, and anyone could self-register straight into the admin panel (no roles).
13. `updateAccountDetails` used `validateBeforeSave:false` and no uniqueness check -> duplicate keys became 500s.
14. Refresh tokens stored in plain text in the DB.

## Business-logic bugs
15. `createRepair` stores `totalPayment: 0` and never calculates it.
16. `RepairById` aggregation: `$unwind: "appliance"` (missing `$`), and `$sum: "$service.servicePayment"` (typo, field is `services`) -> total always 0 / pipeline error.
17. Totals recalculated from LIVE service prices -> changing a price silently rewrites old invoices.
18. Warranty end date was never computed; warranty claims had no validation against the original repair.
19. `deleteCustomer` / `deleteAppliance` / `deleteService` leave orphaned appliances and repairs.
20. `updateX` uses truthiness checks, so you cannot clear an address or set a value to 0.
21. `searchCustomer` puts raw user input into `$regex` (ReDoS / regex injection).
22. No pagination on list endpoints.

## Security / production gaps
23. No Helmet, no rate limiting, no body sanitising (NoSQL operator injection), no role-based authorization.
24. Global error handler leaks `err.message` of unexpected errors; CORS rejections become 500s.
25. `db/index.js` forces `dns.setServers` for everyone and uses a module-level flag instead of a cached promise -> unsafe for serverless cold starts.
26. Multer limit of 5 MB exceeds Vercel's ~4.5 MB request-body limit; no mimetype filter; Cloudinary assets never deleted when replaced.
27. `.env` (with a real MongoDB URI) was inside the zip -> rotate that DB password.

## Preserved as-is (it was fine)
Model shapes for Customer / Appliance / Service / Repair, ApiError / ApiResponse / asyncHandler patterns, ObjectId validation style, memory-storage Multer, Cloudinary stream upload approach, the cookie-based JWT idea.
