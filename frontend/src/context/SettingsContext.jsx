import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { settingsApi } from "../services/settingsApi";
import { SHOP_DEFAULTS } from "../data/shop";
import { setCurrency } from "../lib/format";

const SettingsCtx = createContext(null);
export const useSettings = () => useContext(SettingsCtx);

// Only non-empty values from the server replace the built-in defaults, so an empty database field
// can never blank out the shop name / phone numbers on the public website.
const BLANK = Object.fromEntries(Object.keys(SHOP_DEFAULTS).map((k) => [k, typeof SHOP_DEFAULTS[k] === "number" ? 0 : ""]));
const merge = (server) => {
  // After "Create new system" the sample shop details must never reappear: only what the new owner saved is shown.
  if (server?.freshSystem) return { ...BLANK, ...server };
  const configured = server && server.shopName && server.shopName !== "My Repair Shop";
  // A database the owner has configured is authoritative (so they can clear a field on purpose);
  // keys it does not know yet (e.g. whatsappNumber2 on an older database) still come from the defaults.
  if (configured) return { ...SHOP_DEFAULTS, ...server };
  // Fresh / unconfigured database: its factory placeholders must not hide the real shop details.
  const out = { ...SHOP_DEFAULTS };
  Object.entries(server || {}).forEach(([k, v]) => {
    if (typeof v === "string" ? v.trim() !== "" : v !== undefined && v !== null) out[k] = v;
  });
  out.shopName = SHOP_DEFAULTS.shopName;
  return out;
};

export function SettingsProvider({ children }) {
  // `settings` always holds real shop data (the built-in defaults until the server answers), so public pages never
  // need to wait or show an error. `status` only tells the admin Settings form whether the SERVER copy has loaded.
  const [settings, setSettings] = useState(SHOP_DEFAULTS);
  const [status, setStatus] = useState("loading");
  const [online, setOnline] = useState(true);

  const load = useCallback(async () => {
    try {
      setSettings(merge(await settingsApi.get()));
      setStatus("ready");
      setOnline(true);
    } catch {
      setStatus("error");
      setOnline(false); // public pages keep showing the built-in details
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    document.title = settings.tagline ? `${settings.shopName} — ${settings.tagline}` : settings.shopName;
  }, [settings.shopName, settings.tagline]);

  // Admin page: setSettings((s) => ({ ...s, ...saved })) keeps working, but never lets empty values wipe defaults.
  const setMerged = useCallback((fn) => setSettings((s) => merge(typeof fn === "function" ? fn(s) : fn)), []);

  setCurrency(settings.currency); // runs before children render, so money() uses the shop's currency

  const value = useMemo(() => ({ settings, status, online, reload: load, setSettings: setMerged }), [settings, status, online, load, setMerged]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}
