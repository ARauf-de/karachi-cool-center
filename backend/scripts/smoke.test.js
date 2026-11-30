// End-to-end smoke test: boots the real server against a Mongo-compatible DB and walks the main flows.
// Usage: MONGODB_URI=mongodb://127.0.0.1:27017/smoke_test node scripts/smoke.test.js
import { spawn } from "node:child_process";

const PORT = 5055, BASE = `http://127.0.0.1:${PORT}/api`;
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/smoke_" + Date.now();
let otpSeen = {}, pass = 0, fail = 0;
const server = spawn("node", ["src/server.js"], {
  env: { ...process.env, PORT, MONGODB_URI: uri, NODE_ENV: "development", CORS_ORIGIN: "http://localhost:5173",
    ACCESS_TOKEN_SECRET: "a".repeat(40), REFRESH_TOKEN_SECRET: "b".repeat(40), ACCESS_TOKEN_EXPIRY: "15m", REFRESH_TOKEN_EXPIRY: "7d",
    EMAIL_USER: "", EMAIL_PASSWORD: "", CLOUDINARY_CLOUD_NAME: "" }
});
let log = "";
server.stdout.on("data", (d) => { const t = d.toString(); log += t; for (const m of t.matchAll(/OTP for (\S+): (\d{6})/g)) otpSeen[m[1].replace(/:$/, "")] = m[2]; });
server.stderr.on("data", (d) => (log += d.toString()));

let cookies = {};
const jar = () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
const call = async (method, path, body, { auth = true } = {}) => {
  const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...(auth && jar() ? { cookie: jar() } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of res.headers.getSetCookie?.() || []) { const [kv] = c.split(";"); const i = kv.indexOf("="); const k = kv.slice(0, i), v = kv.slice(i + 1); v ? (cookies[k] = v) : delete cookies[k]; }
  let json = {}; try { json = await res.json(); } catch {}
  return { status: res.status, body: json, data: json.data };
};
const check = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  for (let i = 0; i < 40; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.ok) break; } catch {} await sleep(250); }

  let r = await call("GET", "/settings", null, { auth: false });
  check("public settings readable without login", r.status === 200 && r.data, JSON.stringify(r.body));
  r = await call("GET", "/customers", null, { auth: false });
  check("protected route rejects anonymous (401)", r.status === 401, r.status);

  const email = "owner@shop.test";
  r = await call("POST", "/auth/register", { username: "owner", fullname: "Shop Owner", email, password: "Passw0rd!x" }, { auth: false });
  check("register sends OTP", r.status === 201 && otpSeen[email], JSON.stringify(r.body));
  r = await call("POST", "/auth/login", { email, password: "Passw0rd!x" }, { auth: false });
  check("login blocked before verification (403)", r.status === 403, r.status);
  r = await call("POST", "/auth/verify-otp", { email, otp: otpSeen[email] === "000000" ? "111111" : "000000" }, { auth: false });
  check("wrong OTP rejected", r.status >= 400 && r.status < 500, r.status);
  r = await call("POST", "/auth/resend-otp", { email }, { auth: false });
  check("resend OTP inside cooldown is rate-limited (429)", r.status === 429, r.status);
  r = await call("POST", "/auth/verify-otp", { email, otp: otpSeen[email] }, { auth: false });
  check("correct OTP verifies account", r.status === 200, JSON.stringify(r.body));
  r = await call("GET", "/auth/me");
  check("verified user is signed in (/me)", r.status === 200 && r.data?.email === email, JSON.stringify(r.body));
  check("first user is admin", r.data?.role === "admin", r.data?.role);

  r = await call("POST", "/auth/refresh");
  check("refresh token rotates session", r.status === 200, JSON.stringify(r.body));

  r = await call("PATCH", "/settings", { shopName: "Cool Air Centre", phone: "0300-1112223", whatsapp: "923001112223", address: "Lahore" });
  check("admin updates shop settings", r.status === 200 && r.data?.shopName === "Cool Air Centre", JSON.stringify(r.body));
  r = await call("GET", "/settings", null, { auth: false });
  check("public site sees new shop name", r.data?.shopName === "Cool Air Centre", JSON.stringify(r.body));

  r = await call("POST", "/services", { serviceType: "Gas Charging", servicePayment: 3000 });
  const svc1 = r.data; check("create service", r.status === 201 && svc1?._id, JSON.stringify(r.body));
  r = await call("POST", "/services", { serviceType: "AC Cleaning", servicePayment: 1500 });
  const svc2 = r.data; check("create 2nd service", r.status === 201, JSON.stringify(r.body));
  r = await call("GET", "/services", null, { auth: false });
  const list = r.data?.items || r.data;
  check("public services list", r.status === 200 && Array.isArray(list) && list.length >= 2, JSON.stringify(r.body).slice(0, 200));

  r = await call("POST", "/customers", { customerName: "Ali Khan", customerPhone_no: "03001234567", customerAddress: "Model Town" });
  const cust = r.data; check("create customer", r.status === 201 && cust?._id, JSON.stringify(r.body));
  r = await call("GET", "/customers?q=ali");
  check("search customer", r.status === 200, JSON.stringify(r.body).slice(0, 200));
  r = await call("GET", "/customers?q=" + encodeURIComponent(".*("));
  check("regex input is escaped (no 500)", r.status < 500, r.status);

  r = await call("POST", "/appliances", { applianceName: "Split AC", applianceCompany: "Gree", applianceModel: "GS-18", applianceType: "AC", owner: cust._id });
  const app_ = r.data; check("create appliance for customer", r.status === 201 && app_?._id, JSON.stringify(r.body));

  r = await call("POST", "/repairs", { customer: cust._id, appliance: app_._id, complaint: "Not cooling", services: [svc1._id, svc2._id], warrantyMonths: 3 });
  const rep = r.data;
  check("create repair computes total 4500", r.status === 201 && rep?.totalPayment === 4500, JSON.stringify(r.body).slice(0, 300));

  r = await call("PATCH", `/services/${svc1._id}`, { servicePayment: 9999 });
  check("update service price", r.status === 200, JSON.stringify(r.body));
  r = await call("GET", `/repairs/${rep._id}`);
  check("old invoice unchanged after price change (snapshot)", r.data?.totalPayment === 4500, JSON.stringify(r.data?.totalPayment));

  r = await call("PATCH", `/repairs/${rep._id}`, { status: "completed" });
  check("complete repair sets warranty end date", r.status === 200 && r.data?.warrantyEndDate, JSON.stringify(r.body).slice(0, 300));

  r = await call("POST", "/repairs", { customer: cust._id, appliance: app_._id, complaint: "Again not cooling", services: [svc2._id], isWarrantyClaim: true, warrantyClaimReason: "Same fault", originalRepair: rep._id });
  check("warranty claim linked to original repair", r.status === 201 && r.data?.isWarrantyClaim === true, JSON.stringify(r.body).slice(0, 300));
  r = await call("POST", "/repairs", { customer: cust._id, appliance: app_._id, complaint: "x", services: [svc2._id], isWarrantyClaim: true, warrantyClaimReason: "bad", originalRepair: "507f1f77bcf86cd799439011" });
  check("warranty claim with bogus original rejected", r.status >= 400 && r.status < 500, r.status);

  r = await call("POST", "/service-requests", { name: "Walk In", phone: "03111234567", applianceType: "Refrigerator", problem: "Leaking water" }, { auth: false });
  check("public service request accepted", r.status === 201, JSON.stringify(r.body));
  r = await call("GET", "/service-requests");
  check("admin sees service requests", r.status === 200, JSON.stringify(r.body).slice(0, 200));

  r = await call("GET", "/dashboard");
  check("dashboard returns stats", r.status === 200 && r.data, JSON.stringify(r.body).slice(0, 300));

  r = await call("DELETE", `/customers/${cust._id}`);
  check("delete customer", r.status === 200 || r.status === 409, r.status + " " + JSON.stringify(r.body).slice(0, 200));

  r = await call("POST", "/auth/logout");
  r = await call("GET", "/auth/me");
  check("after logout /me is 401", r.status === 401, r.status);
} catch (e) { fail++; console.log("TEST CRASH", e); }
finally {
  server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) console.log("\n--- server log (tail) ---\n" + log.split("\n").slice(-25).join("\n"));
  process.exit(fail ? 1 : 0);
}
