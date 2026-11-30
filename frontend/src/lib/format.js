let CURRENCY = import.meta.env.VITE_CURRENCY || "PKR";
// Called by SettingsContext so the currency printed everywhere follows Dashboard -> Settings.
export const setCurrency = (c) => { if (c && String(c).trim()) CURRENCY = String(c).trim(); };
export const money = (n) => `${CURRENCY} ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
export const digits = (s) => String(s || "").replace(/[^\d]/g, "");
export const telHref = (s) => (s ? `tel:${String(s).replace(/[^\d+]/g, "")}` : undefined);
// WhatsApp links need the country code and no leading 0: 0346 3230702 -> 923463230702 (Pakistan).
export const waNumber = (s) => {
  const d = digits(s);
  if (!d) return "";
  if (d.startsWith("0092")) return d.slice(2);
  if (d.startsWith("92")) return d;
  if (d.startsWith("0")) return `92${d.slice(1)}`;
  return d;
};
export const waHref = (s, text) => (waNumber(s) ? `https://wa.me/${waNumber(s)}${text ? `?text=${encodeURIComponent(text)}` : ""}` : undefined);
export const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

export const STATUS = {
  pending: { label: "Pending", tone: "amber" },
  "in-progress": { label: "In Progress", tone: "blue" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "red" }
};
export const STATUS_KEYS = Object.keys(STATUS);

export const warrantyState = (repair) => {
  if (!repair?.warrantyMonths && !repair?.warrantyDays) return { key: "none", label: "No warranty" };
  if (repair.status !== "completed" || !repair.warrantyEndDate) return { key: "pending", label: "Starts on completion" };
  return new Date(repair.warrantyEndDate).getTime() >= Date.now()
    ? { key: "active", label: "Warranty Active" }
    : { key: "expired", label: "Warranty Expired" };
};

export const warrantyLength = (r) => [r?.warrantyMonths ? `${r.warrantyMonths} month${r.warrantyMonths > 1 ? "s" : ""}` : "", r?.warrantyDays ? `${r.warrantyDays} day${r.warrantyDays > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ") || "None";
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const fmtDateLong = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—");
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "—");
export const timeAgo = (d) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const dd = Math.floor(h / 24); return `${dd} day${dd > 1 ? "s" : ""} ago`;
};

// A job (repair) can have several appliances (fridge + AC). Older repairs only have `appliance`.
export const jobAppliances = (r) => (r?.appliances?.length ? r.appliances : r?.appliance ? [r.appliance] : []).filter(Boolean);
const known = (v) => (v && v !== "Unknown" ? v : "");
export const applianceTitle = (a) => [a?.applianceName, known(a?.applianceCompany), known(a?.applianceModel)].filter(Boolean).join(" · ");
export const applianceNames = (r) => jobAppliances(r).map((a) => a.applianceName).filter(Boolean).join(" + ");
