import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../services/authApi";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const HINT_KEY = "shop:has-session";
const hasSessionHint = () => { try { return localStorage.getItem(HINT_KEY) === "1"; } catch { return false; } };
const setSessionHint = (on) => { try { on ? localStorage.setItem(HINT_KEY, "1") : localStorage.removeItem(HINT_KEY); } catch { /* storage blocked: fall back to always asking */ } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  // Session restore: /auth/me (the http client silently refreshes an expired access token once).
  // The real tokens live in httpOnly cookies that JS cannot see, so a harmless "had a session" flag decides whether
  // it is worth asking the server at all. Public visitors who never signed in therefore cause no /auth/me + /auth/refresh
  // 401s (no console errors, no wasted serverless invocations / DB connections).
  useEffect(() => {
    if (!hasSessionHint()) { setBooting(false); return; }
    let alive = true;
    authApi.me().then((u) => alive && setUser(u)).catch(() => alive && setUser(null)).finally(() => alive && setBooting(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!booting) setSessionHint(!!user);
  }, [user, booting]);

  useEffect(() => {
    const expired = () => setUser(null);
    window.addEventListener("auth:expired", expired);
    return () => window.removeEventListener("auth:expired", expired);
  }, []);

  const login = useCallback(async (identifier, password, captcha) => {
    const data = await authApi.login(identifier, password, captcha);
    if (data.otpRequired) return data; // password was right; the emailed code is still needed
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { setUser(null); }
  }, []);

  // Security: a dashboard left open and untouched signs itself out after 30 minutes.
  useEffect(() => {
    if (!user) return undefined;
    const IDLE_MS = 30 * 60 * 1000;
    let timer;
    let last = Date.now();
    const out = () => {
      try { sessionStorage.setItem("shop:idle-out", "1"); } catch { /* ignore */ }
      authApi.logout().catch(() => {}).finally(() => setUser(null));
    };
    const arm = () => { clearTimeout(timer); timer = setTimeout(out, IDLE_MS); };
    const touch = () => { const n = Date.now(); if (n - last > 5000) { last = n; arm(); } }; // re-arm at most every 5 s
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    arm();
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, touch)); };
  }, [user]);

  const value = useMemo(() => ({
    user, booting, setUser, login, logout,
    isAdmin: user?.role === "admin"
  }), [user, booting, login, logout]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
