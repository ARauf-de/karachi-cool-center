// Single HTTP client. The backend answers { success, statuscode, message, data } and uses
// httpOnly cookies (accessToken 15m / refreshToken 7d), so every call sends credentials.
const BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

// Pictures saved by the backend itself come back as "/api/photos/<id>"; this makes them work when the API lives on another domain.
export const assetUrl = (u) => (typeof u === "string" && u.startsWith("/api/") ? BASE.replace(/\/api$/, "") + u : u || "");

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data; // e.g. { needsVerification, email } or { retryAfter }
  }
}

const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/verify-otp", "/auth/resend-otp", "/auth/refresh", "/auth/logout"];
let refreshing = null;

const buildUrl = (path, query) => {
  const qs = new URLSearchParams();
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const s = qs.toString();
  return `${BASE}${path}${s ? `?${s}` : ""}`;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One attempt. A 5xx with NO JSON body never comes from our API (it always answers JSON): it is the dev proxy / the
// gateway saying "backend unreachable" (backend not started, restarting, or a cold serverless start).
async function attempt(path, { method = "GET", body, query, signal } = {}) {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  let res;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      credentials: "include",
      signal,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
  }
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const unreachable = res.status >= 500 && !json;
    throw new ApiError(
      json?.message || (unreachable ? "The server is not responding right now. Please try again in a moment." : `Request failed (${res.status})`),
      res.status, json?.data
    );
  }
  return json?.data ?? json;
}

// Reads (GET) are safe to repeat, so transient failures are retried twice with a short back-off.
// Writes are never retried automatically (they could be applied twice).
async function send(path, opts = {}) {
  const isRead = !opts.method || opts.method === "GET";
  const tries = isRead ? 3 : 1;
  for (let i = 1; ; i++) {
    try {
      return await attempt(path, opts);
    } catch (e) {
      const transient = e instanceof ApiError && (e.status === 0 || e.status === 502 || e.status === 503 || e.status === 504 || (e.status === 500 && /not responding/.test(e.message)));
      if (!isRead || !transient || i >= tries || opts.signal?.aborted) throw e;
      await sleep(500 * i);
    }
  }
}

async function refreshSession() {
  if (!refreshing) {
    refreshing = send("/auth/refresh", { method: "POST" }).finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function http(path, opts) {
  try {
    return await send(path, opts);
  } catch (err) {
    const retryable = err instanceof ApiError && err.status === 401 && !NO_REFRESH.some((p) => path.startsWith(p));
    if (!retryable) throw err;

    // 401 on a normal endpoint usually means the 15-minute access token expired: refresh once, retry once.
    try {
      await refreshSession();
    } catch (refreshErr) {
      // Only a failed REFRESH means the session is really over.
      if (refreshErr instanceof ApiError && refreshErr.status === 401) window.dispatchEvent(new Event("auth:expired"));
      throw err;
    }
    // If the retry answers 401 as well, that is the endpoint's own answer (e.g. "Old password is incorrect"),
    // not an expired session - so it must NOT sign the user out.
    return send(path, opts);
  }
}

export const get = (p, query, signal) => http(p, { query, signal });
export const post = (p, body) => http(p, { method: "POST", body });
export const patch = (p, body) => http(p, { method: "PATCH", body });
export const del = (p) => http(p, { method: "DELETE" });
