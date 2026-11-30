// Runs automatically before `vite build` (npm "prebuild").
// On Vercel it fails fast when the API connection was never configured, instead of publishing a website
// on which every API call silently fails. Local builds are never blocked.
import { readFileSync } from "node:fs";

if (!process.env.VERCEL) process.exit(0);

const base = (process.env.VITE_API_BASE_URL || "/api").trim();

// Mode B: the browser calls the backend directly (full URL in the env var).
if (/^https?:\/\//i.test(base)) {
  console.log(`[check-env] API mode: direct. The browser will call ${base}`);
  console.log("[check-env] Reminder: the backend needs CORS_ORIGIN=<this site's URL>, and Safari/iPhone block these cross-site cookies.");
  process.exit(0);
}

// Mode A (recommended): same-origin "/api", forwarded to the backend by the rewrite in vercel.json.
let destination = "";
try {
  const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  destination = (cfg.rewrites || []).find((r) => String(r.source).startsWith("/api"))?.destination || "";
} catch (e) {
  console.error("[check-env] Could not read vercel.json:", e.message);
  process.exit(1);
}

if (!/^https?:\/\//i.test(destination) || /YOUR-BACKEND/i.test(destination)) {
  console.error(`
[check-env] BUILD STOPPED: the frontend does not know where your backend is.

Choose ONE of these:

  A) (recommended) Open frontend/vercel.json and replace  YOUR-BACKEND.vercel.app
     with your real backend domain (no https://, no trailing slash), commit and redeploy.

  B) In Vercel > Project > Settings > Environment Variables add
        VITE_API_BASE_URL = https://<your-backend>.vercel.app/api
     and redeploy.  (Safari / iPhone block the login cookie in this mode unless both sites share a custom domain.)

Details: README.md > "Deploy the frontend to Vercel".
`);
  process.exit(1);
}

console.log(`[check-env] API mode: proxied. /api/* -> ${destination}`);
