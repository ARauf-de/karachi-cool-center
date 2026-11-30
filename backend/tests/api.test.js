import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/repair_shop_test";
process.env.ACCESS_TOKEN_SECRET = "test-access-secret-0123456789";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-0123456789";
process.env.CORS_ORIGIN = "http://localhost:5173";
process.env.RATE_LIMIT_OFF = "1";

const { default: app } = await import("../src/app.js");
const { default: connectDB } = await import("../src/db/index.js");
const { default: mongoose } = await import("mongoose");
const { default: User } = await import("../src/models/user.model.js");

let server, base;
const otps = {};
const realLog = console.log;
console.log = (...a) => {
    const m = /\[DEV EMAIL\] OTP for (\S+): (\d{6})/.exec(String(a[0]));
    if (m) otps[m[1]] = m[2]; else realLog(...a);
};

// tiny cookie-jar fetch helper
const jar = () => ({ cookies: {} });
const call = async (method, path, { body, j, headers = {} } = {}) => {
    const h = { ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    if (j && Object.keys(j.cookies).length) h.Cookie = Object.entries(j.cookies).map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(base + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
    if (j) for (const c of res.headers.getSetCookie?.() ?? []) {
        const [pair] = c.split(";"); const i = pair.indexOf("="); const k = pair.slice(0, i), v = pair.slice(i + 1);
        if (/Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c) || v === "") delete j.cookies[k]; else j.cookies[k] = v;
    }
    let json = null; try { json = await res.json(); } catch {}
    return { status: res.status, json, headers: res.headers };
};

before(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
    await new Promise((r) => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); server.close(); });

const admin = jar(), staff = jar();
const S = {}; // shared ids

test("health + public shop settings are created with defaults", async () => {
    assert.equal((await call("GET", "/api/health")).status, 200);
    const r = await call("GET", "/api/settings");
    assert.equal(r.status, 200);
    assert.ok(r.json.data.shopName);
    assert.equal(r.json.data.logoPublicId, undefined, "logoPublicId must not leak publicly");
});

test("protected routes reject anonymous users", async () => {
    for (const p of ["/api/customers", "/api/repairs", "/api/appliances", "/api/dashboard", "/api/team", "/api/services/manage"])
        assert.equal((await call("GET", p)).status, 401, p);
});

test("register validates input and never returns the password/OTP", async () => {
    assert.equal((await call("POST", "/api/auth/register", { body: { username: "a" } })).status, 400);
    assert.equal((await call("POST", "/api/auth/register", { body: { username: "owner", fullname: "Shop Owner", email: "bad", password: "password123" } })).status, 400);
    assert.equal((await call("POST", "/api/auth/register", { body: { username: "owner", fullname: "Shop Owner", email: "owner@shop.test", password: "short" } })).status, 400);
    const r = await call("POST", "/api/auth/register", { body: { username: "owner", fullname: "Shop Owner", email: "owner@shop.test", password: "password123" } });
    assert.equal(r.status, 201);
    assert.ok(!JSON.stringify(r.json).match(/\b\d{6}\b/), "response must not contain the OTP");
    assert.match(otps["owner@shop.test"], /^\d{6}$/);
});

test("OTP is stored hashed, login blocked until verified", async () => {
    const u = await User.findOne({ email: "owner@shop.test" }).select("+otpHash +password");
    assert.match(u.otpHash, /^[a-f0-9]{64}$/);
    assert.notEqual(u.otpHash, otps["owner@shop.test"]);
    assert.notEqual(u.password, "password123");
    const l = await call("POST", "/api/auth/login", { body: { identifier: "owner@shop.test", password: "password123" } });
    assert.equal(l.status, 403); assert.equal(l.json.data.needsVerification, true);
});

test("resend is rate-limited by cooldown and invalidates the old code", async () => {
    const first = otps["owner@shop.test"];
    assert.equal((await call("POST", "/api/auth/resend-otp", { body: { email: "owner@shop.test" } })).status, 429);
    await User.updateOne({ email: "owner@shop.test" }, { otpLastSentAt: new Date(Date.now() - 61_000) });
    const r = await call("POST", "/api/auth/resend-otp", { body: { email: "owner@shop.test" } });
    assert.equal(r.status, 200);
    const second = otps["owner@shop.test"];
    if (first !== second) {
        const old = await call("POST", "/api/auth/verify-otp", { body: { email: "owner@shop.test", otp: first } });
        assert.equal(old.status, 400, "old code must be invalid");
    }
});

test("wrong OTP counts attempts; correct OTP verifies and makes the first user admin", async () => {
    const good = otps["owner@shop.test"];
    const bad = good === "000000" ? "111111" : "000000";
    const w = await call("POST", "/api/auth/verify-otp", { body: { email: "owner@shop.test", otp: bad } });
    assert.equal(w.status, 400); assert.match(w.json.message, /attempt/);
    const ok = await call("POST", "/api/auth/verify-otp", { j: admin, body: { email: "owner@shop.test", otp: good } });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.user.role, "admin");
    assert.equal(ok.json.data.pendingApproval, false);
    assert.ok(admin.cookies.accessToken && admin.cookies.refreshToken, "session cookies set");
    const again = await call("POST", "/api/auth/verify-otp", { body: { email: "owner@shop.test", otp: good } });
    assert.equal(again.status, 400, "OTP cannot be reused");
});

test("5 wrong guesses burn the OTP; expired OTP is rejected", async () => {
    await call("POST", "/api/auth/register", { body: { username: "burner", fullname: "B", email: "burn@shop.test", password: "password123" } });
    const good = otps["burn@shop.test"]; const bad = good === "123456" ? "654321" : "123456";
    let last;
    for (let i = 0; i < 5; i++) last = await call("POST", "/api/auth/verify-otp", { body: { email: "burn@shop.test", otp: bad } });
    assert.match(last.json.message, /Too many/);
    const afterBurn = await call("POST", "/api/auth/verify-otp", { body: { email: "burn@shop.test", otp: good } });
    assert.equal(afterBurn.status, 400, "even the correct code fails after burn");

    await User.updateOne({ email: "burn@shop.test" }, { otpLastSentAt: new Date(Date.now() - 61_000) });
    await call("POST", "/api/auth/resend-otp", { body: { email: "burn@shop.test" } });
    await User.updateOne({ email: "burn@shop.test" }, { otpExpiresAt: new Date(Date.now() - 1000) });
    const exp = await call("POST", "/api/auth/verify-otp", { body: { email: "burn@shop.test", otp: otps["burn@shop.test"] } });
    assert.equal(exp.status, 400); assert.match(exp.json.message, /expired/);
});

test("login: wrong password and operator-injection are rejected, /me works", async () => {
    assert.equal((await call("POST", "/api/auth/login", { body: { identifier: "owner@shop.test", password: "nope-nope" } })).status, 401);
    const inj = await call("POST", "/api/auth/login", { body: { identifier: { $ne: null }, password: { $ne: null } } });
    assert.ok([400, 401].includes(inj.status), `injection got ${inj.status}`);
    const l = await call("POST", "/api/auth/login", { j: admin, body: { identifier: "owner", password: "password123" } });
    assert.equal(l.status, 200);
    const me = await call("GET", "/api/auth/me", { j: admin });
    assert.equal(me.json.data.email, "owner@shop.test");
    assert.equal(me.json.data.password, undefined);
});

test("second signup becomes staff and needs admin approval; staff cannot do admin things", async () => {
    await call("POST", "/api/auth/register", { body: { username: "tech", fullname: "Tech Ali", email: "tech@shop.test", password: "password123" } });
    const v = await call("POST", "/api/auth/verify-otp", { body: { email: "tech@shop.test", otp: otps["tech@shop.test"] } });
    assert.equal(v.json.data.pendingApproval, true);
    assert.equal((await call("POST", "/api/auth/login", { body: { identifier: "tech", password: "password123" } })).status, 403);

    const team = await call("GET", "/api/team", { j: admin });
    const tech = team.json.data.find((u) => u.email === "tech@shop.test");
    assert.ok(tech && tech.password === undefined);
    assert.equal((await call("PATCH", `/api/team/${tech._id}`, { j: admin, body: { isApproved: true } })).status, 200);

    assert.equal((await call("POST", "/api/auth/login", { j: staff, body: { identifier: "tech", password: "password123" } })).status, 200);
    assert.equal((await call("PUT", "/api/settings", { j: staff, body: { shopName: "Hacked" } })).status, 403);
    assert.equal((await call("POST", "/api/services", { j: staff, body: { serviceType: "x", servicePayment: 1 } })).status, 403);
    assert.equal((await call("GET", "/api/team", { j: staff })).status, 403);
});

test("shop settings: admin saves, public site sees it, validation works", async () => {
    assert.equal((await call("PUT", "/api/settings", { j: admin, body: { primaryPhone: "abc" } })).status, 400);
    assert.equal((await call("PUT", "/api/settings", { j: admin, body: { facebookUrl: "javascript:alert(1)" } })).status, 400);
    const r = await call("PUT", "/api/settings", { j: admin, body: { shopName: "Cool Air Centre", primaryPhone: "0300-1234567", whatsappNumber: "923001234567", email: "hi@cool.test", businessHours: "Mon-Sat 9-8", googleMapsUrl: "https://maps.google.com/?q=shop" } });
    assert.equal(r.status, 200);
    const pub = await call("GET", "/api/settings");
    assert.equal(pub.json.data.shopName, "Cool Air Centre");
    assert.equal(pub.json.data.primaryPhone, "0300-1234567");
});

test("services: admin CRUD, public list shows only active", async () => {
    const a = await call("POST", "/api/services", { j: admin, body: { serviceType: "AC Repair", servicePayment: 1500, description: "Full diagnosis" } });
    const b = await call("POST", "/api/services", { j: admin, body: { serviceType: "Gas Charging", servicePayment: 3000 } });
    const c = await call("POST", "/api/services", { j: admin, body: { serviceType: "Hidden", servicePayment: 10, isActive: false } });
    assert.equal(a.status, 201);
    assert.equal((await call("POST", "/api/services", { j: admin, body: { serviceType: "Bad", servicePayment: -5 } })).status, 400);
    S.ac = a.json.data._id; S.gas = b.json.data._id; S.hidden = c.json.data._id;
    const pub = await call("GET", "/api/services");
    assert.deepEqual(pub.json.data.map((s) => s.serviceType).sort(), ["AC Repair", "Gas Charging"]);
    const all = await call("GET", "/api/services/manage", { j: staff });
    assert.equal(all.json.data.length, 3);
});

test("customers + appliances CRUD with search/pagination", async () => {
    assert.equal((await call("POST", "/api/customers", { j: admin, body: { customerName: "Ahmed" } })).status, 400);
    const c = await call("POST", "/api/customers", { j: admin, body: { customerName: "Ahmed Khan", customerPhone_no: "0300-1112223", customerAddress: "Model Town" } });
    assert.equal(c.status, 201); S.cust = c.json.data._id;
    const c2 = await call("POST", "/api/customers", { j: admin, body: { customerName: "Sara Malik", customerPhone_no: "0321-9998887" } });
    S.cust2 = c2.json.data._id;
    const s = await call("GET", "/api/customers?search=ahm", { j: admin });
    assert.equal(s.json.data.total, 1);
    assert.equal((await call("GET", "/api/customers?search=.*", { j: admin })).json.data.total, 0, "regex chars are escaped");
    const up = await call("PATCH", `/api/customers/${S.cust}`, { j: admin, body: { customerAddress: "" } });
    assert.equal(up.json.data.customerAddress, "", "address can be cleared");

    const ap = await call("POST", "/api/appliances", { j: admin, body: { owner: S.cust, applianceName: "Split AC", applianceCompany: "Gree", applianceModel: "GS-18", applianceType: "AC" } });
    assert.equal(ap.status, 201); S.app = ap.json.data._id;
    const ap2 = await call("POST", `/api/customers/${S.cust2}/appliances`, { j: admin, body: { applianceName: "Fridge", applianceCompany: "Dawlance", applianceModel: "D1", applianceType: "Refrigerator" } });
    assert.equal(ap2.status, 201); S.app2 = ap2.json.data._id;
    assert.equal((await call("POST", "/api/appliances", { j: admin, body: { owner: "not-an-id", applianceName: "x", applianceCompany: "x", applianceModel: "x", applianceType: "x" } })).status, 400);
    const list = await call("GET", `/api/appliances?owner=${S.cust}`, { j: admin });
    assert.equal(list.json.data.total, 1);
    assert.equal(list.json.data.items[0].owner.customerName, "Ahmed Khan");
});

test("repair: server-side total + price snapshot survives later price changes", async () => {
    const wrong = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app2, complaint: "x", services: [] } });
    assert.equal(wrong.status, 400, "appliance of another customer is rejected");
    assert.equal((await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "" } })).status, 400);
    assert.equal((await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "x", services: ["64b000000000000000000000"] } })).status, 404);

    const r = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "Not cooling", services: [S.ac, S.gas, S.ac], warrantyMonths: 6 } });
    assert.equal(r.status, 201);
    assert.equal(r.json.data.totalPayment, 4500, "duplicates ignored, total = 1500 + 3000");
    assert.equal(r.json.data.serviceItems.length, 2);
    assert.equal(r.json.data.status, "pending");
    assert.equal(r.json.data.customer.customerName, "Ahmed Khan");
    S.rep = r.json.data._id;

    await call("PATCH", `/api/services/${S.ac}`, { j: admin, body: { servicePayment: 2000 } });
    const after = await call("GET", `/api/repairs/${S.rep}`, { j: admin });
    assert.equal(after.json.data.totalPayment, 4500, "old invoice unchanged after price change");
    assert.equal(after.json.data.serviceItems.find((i) => i.serviceType === "AC Repair").price, 1500);
    assert.equal(after.json.data.paymentStatus, "unpaid");
});

test("repair status flow, warranty dates, payments", async () => {
    assert.equal((await call("PATCH", `/api/repairs/${S.rep}`, { j: staff, body: { status: "weird" } })).status, 400);
    assert.equal((await call("PATCH", `/api/repairs/${S.rep}`, { j: staff, body: { status: "in-progress" } })).json.data.status, "in-progress");
    assert.equal((await call("PATCH", `/api/repairs/${S.rep}`, { j: staff, body: { amountPaid: 99999 } })).status, 400);
    const done = await call("PATCH", `/api/repairs/${S.rep}`, { j: staff, body: { status: "completed", amountPaid: 2000 } });
    assert.equal(done.status, 200);
    assert.ok(done.json.data.completedAt && done.json.data.warrantyEndDate);
    const months = (new Date(done.json.data.warrantyEndDate).getFullYear() - new Date(done.json.data.completedAt).getFullYear()) * 12 + new Date(done.json.data.warrantyEndDate).getMonth() - new Date(done.json.data.completedAt).getMonth();
    assert.equal(months, 6);
    assert.equal(done.json.data.paymentStatus, "partial");
    assert.equal(done.json.data.balanceDue, 2500);
    assert.equal(done.json.data.isUnderWarranty, true);
    assert.equal((await call("PATCH", `/api/repairs/${S.rep}`, { j: staff, body: { services: [S.gas] } })).status, 409, "completed invoice is locked");
    assert.equal((await call("PATCH", `/api/repairs/${S.rep}`, { j: staff, body: { amountPaid: 4500 } })).json.data.paymentStatus, "paid");
});

test("warranty claims need explicit confirmation + a valid original repair", async () => {
    const cand = await call("GET", `/api/repairs/warranty-candidates?appliance=${S.app}`, { j: staff });
    assert.equal(cand.json.data.length, 1);
    const plain = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "Again not cooling" } });
    assert.equal(plain.json.data.isWarrantyClaim, false, "repeat repairs are NOT auto-flagged");
    const noOrig = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "c", isWarrantyClaim: true, warrantyClaimReason: "r" } });
    assert.equal(noOrig.status, 400);
    const noReason = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "c", isWarrantyClaim: true, originalRepair: S.rep } });
    assert.equal(noReason.status, 400);
    const wrongApp = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust2, appliance: S.app2, complaint: "c", isWarrantyClaim: true, originalRepair: S.rep, warrantyClaimReason: "r" } });
    assert.equal(wrongApp.status, 400);
    const claim = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "Gas leaking again", isWarrantyClaim: true, originalRepair: S.rep, warrantyClaimReason: "Leak at same joint" } });
    assert.equal(claim.status, 201);
    assert.equal(claim.json.data.originalRepair._id, S.rep);
    S.claim = claim.json.data._id;
    const orig = await call("GET", `/api/repairs/${S.rep}`, { j: staff });
    assert.equal(orig.json.data.claims.length, 1, "original repair lists its claims");
    // expired warranty
    await mongoose.model("Repair").updateOne({ _id: S.rep }, { warrantyEndDate: new Date(Date.now() - 86400000) });
    const expired = await call("POST", "/api/repairs", { j: staff, body: { customer: S.cust, appliance: S.app, complaint: "c", isWarrantyClaim: true, originalRepair: S.rep, warrantyClaimReason: "r" } });
    assert.equal(expired.status, 400); assert.match(expired.json.message, /expired/);
});

test("repair list: filters, search, pagination", async () => {
    const all = await call("GET", "/api/repairs", { j: admin });
    assert.equal(all.json.data.total, 3);
    assert.equal((await call("GET", "/api/repairs?status=completed", { j: admin })).json.data.total, 1);
    assert.equal((await call("GET", "/api/repairs?claims=true", { j: admin })).json.data.total, 1);
    assert.equal((await call("GET", "/api/repairs?q=ahmed", { j: admin })).json.data.total, 3);
    assert.equal((await call("GET", "/api/repairs?q=sara", { j: admin })).json.data.total, 0);
    assert.equal((await call("GET", "/api/repairs?limit=2&page=2", { j: admin })).json.data.items.length, 1);
    assert.equal((await call("GET", "/api/repairs?status=bogus", { j: admin })).status, 400);
});

test("referential integrity: cannot delete records that have repairs; services can be deleted safely", async () => {
    assert.equal((await call("DELETE", `/api/customers/${S.cust}`, { j: staff })).status, 403, "staff cannot delete");
    assert.equal((await call("DELETE", `/api/customers/${S.cust}`, { j: admin })).status, 409);
    assert.equal((await call("DELETE", `/api/appliances/${S.app}`, { j: admin })).status, 409);
    assert.equal((await call("DELETE", `/api/repairs/${S.rep}`, { j: admin })).status, 409, "has a claim pointing at it");
    assert.equal((await call("DELETE", `/api/services/${S.gas}`, { j: admin })).status, 200);
    const r = await call("GET", `/api/repairs/${S.rep}`, { j: admin });
    assert.equal(r.json.data.totalPayment, 4500); assert.equal(r.json.data.serviceItems.length, 2);
    assert.equal((await call("DELETE", `/api/repairs/${S.claim}`, { j: admin })).status, 200);
    assert.equal((await call("DELETE", `/api/customers/${S.cust2}`, { j: admin })).status, 200, "no repairs -> allowed, appliances cascade");
    assert.equal(await mongoose.model("Appliance").countDocuments({ owner: S.cust2 }), 0);
});

test("public service request: validation, honeypot, convert to repair", async () => {
    assert.equal((await call("POST", "/api/service-requests", { body: { name: "Bilal" } })).status, 400);
    const bot = await call("POST", "/api/service-requests", { body: { name: "Bot", phone: "0300000000", applianceType: "AC", problem: "spam", website: "http://spam" } });
    assert.equal(bot.status, 201);
    assert.equal(await mongoose.model("ServiceRequest").countDocuments(), 0, "honeypot submissions are dropped");
    const ok = await call("POST", "/api/service-requests", { body: { name: "Bilal Raza", phone: "0345-5556667", address: "Gulberg", applianceType: "AC", company: "Haier", model: "HSU-12", problem: "Water leaking" } });
    assert.equal(ok.status, 201);
    assert.equal((await call("GET", "/api/service-requests", { j: admin })).json.data.total, 1);
    assert.equal((await call("GET", "/api/service-requests")).status, 401);
    const id = ok.json.data._id;
    const conv = await call("POST", `/api/service-requests/${id}/convert`, { j: staff });
    assert.equal(conv.status, 201);
    assert.equal((await call("POST", `/api/service-requests/${id}/convert`, { j: staff })).status, 409);
    const rep = await call("GET", `/api/repairs/${conv.json.data.repairId}`, { j: staff });
    assert.equal(rep.json.data.customer.customerName, "Bilal Raza");
});

test("dashboard aggregates", async () => {
    const d = (await call("GET", "/api/dashboard", { j: admin })).json.data;
    assert.equal(d.totals.customers, 2);
    assert.equal(d.byStatus.completed, 1);
    assert.equal(d.revenue.total, 4500);
    assert.equal(d.revenue.collected, 4500);
    assert.equal(d.monthly.length, 6);
    assert.equal(d.monthly[5].revenue, 4500);
    assert.ok(Array.isArray(d.recentRepairs) && d.recentRepairs[0].customer.customerName);
});

test("refresh token rotates; reuse of the old one fails; logout revokes", async () => {
    const j = jar();
    await call("POST", "/api/auth/login", { j, body: { identifier: "owner", password: "password123" } });
    const oldRefresh = j.cookies.refreshToken;
    const r1 = await call("POST", "/api/auth/refresh", { j });
    assert.equal(r1.status, 200);
    assert.notEqual(j.cookies.refreshToken, oldRefresh);
    const replay = jar(); replay.cookies.refreshToken = oldRefresh;
    assert.equal((await call("POST", "/api/auth/refresh", { j: replay })).status, 401, "old refresh token is dead");
    assert.equal((await call("POST", "/api/auth/logout", { j })).status, 200);
    assert.equal((await call("GET", "/api/auth/me", { j })).status, 401);
    const dead = jar(); dead.cookies.refreshToken = r1.headers.getSetCookie().find((c) => c.startsWith("refreshToken=")).split(";")[0].split("=")[1];
    assert.equal((await call("POST", "/api/auth/refresh", { j: dead })).status, 401, "logout revoked the refresh token");
});

test("change password signs in with the new one; old one stops working", async () => {
    const j = jar();
    await call("POST", "/api/auth/login", { j, body: { identifier: "owner", password: "password123" } });
    assert.equal((await call("POST", "/api/auth/change-password", { j, body: { oldPassword: "wrong-wrong", newPassword: "newpassword9" } })).status, 401);
    assert.equal((await call("POST", "/api/auth/change-password", { j, body: { oldPassword: "password123", newPassword: "newpassword9" } })).status, 200);
    assert.equal((await call("POST", "/api/auth/login", { body: { identifier: "owner", password: "password123" } })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { body: { identifier: "owner", password: "newpassword9" } })).status, 200);
});

test("security: CORS blocks unknown origins, bad JSON/ids handled, errors don't leak internals, rate limiter works", async () => {
    const bad = await call("GET", "/api/settings", { headers: { Origin: "https://evil.example" } });
    assert.equal(bad.status, 403);
    const good = await call("GET", "/api/settings", { headers: { Origin: "http://localhost:5173" } });
    assert.equal(good.headers.get("access-control-allow-origin"), "http://localhost:5173");
    assert.ok(good.headers.get("x-content-type-options"), "helmet headers present");
    assert.equal(good.headers.get("x-powered-by"), null);
    assert.equal((await call("GET", "/api/customers/123", { j: admin })).status, 400);
    const badJson = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
    assert.equal(badJson.status, 400);
    assert.equal((await call("GET", "/api/nope")).status, 404);

    delete process.env.RATE_LIMIT_OFF;
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await call("POST", "/api/service-requests", { body: { name: "n", phone: "0300111222", applianceType: "AC", problem: "p" } })).status;
    assert.equal(last, 429, "public form limiter kicks in after 10/hour");
    process.env.RATE_LIMIT_OFF = "1";
});

test("uploads: bad file type rejected before Cloudinary; missing Cloudinary config fails cleanly", async () => {
    const cookie = Object.entries(admin.cookies).map(([k, v]) => `${k}=${v}`).join("; ");
    const fd = new FormData(); fd.append("logo", new Blob(["hello"], { type: "text/plain" }), "x.txt");
    const r1 = await fetch(base + "/api/settings", { method: "PUT", headers: { Cookie: cookie }, body: fd });
    assert.equal(r1.status, 400);
    const fd2 = new FormData(); fd2.append("logo", new Blob([Buffer.alloc(10)], { type: "image/png" }), "x.png");
    const r2 = await fetch(base + "/api/settings", { method: "PUT", headers: { Cookie: cookie }, body: fd2 });
    assert.equal(r2.status, 500, "no CLOUDINARY_* env -> clear 500, nothing saved locally");
    const fd3 = new FormData(); fd3.append("logo", new Blob([Buffer.alloc(4.5 * 1024 * 1024)], { type: "image/png" }), "big.png");
    const r3 = await fetch(base + "/api/settings", { method: "PUT", headers: { Cookie: cookie }, body: fd3 });
    assert.equal(r3.status, 413);
    const fd4 = new FormData(); fd4.append("shopName", "Via Multipart Co");
    const r4 = await fetch(base + "/api/settings", { method: "PUT", headers: { Cookie: cookie }, body: fd4 });
    assert.equal(r4.status, 200, "text fields work through multipart too");
    assert.equal((await call("GET", "/api/settings")).json.data.shopName, "Via Multipart Co");
});
