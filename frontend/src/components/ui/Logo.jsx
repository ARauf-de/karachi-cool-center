import { Snowflake } from "lucide-react";
import { useSettings } from "../../context/SettingsContext";
import { assetUrl } from "../../lib/http";

export default function Logo({ dark = true, className = "" }) {
  const { settings } = useSettings();
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {settings.logoUrl ? (
        <img src={assetUrl(settings.logoUrl)} alt={`${settings.shopName || "Shop"} logo`} className="h-9 w-9 rounded-xl bg-white object-contain p-0.5 ring-1 ring-white/20" />
      ) : (
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-frost-300 to-frost-600 text-white shadow-glow"><Snowflake className="h-5 w-5" /></span>
      )}
      <span className={`font-display text-lg font-bold leading-none tracking-tight ${dark ? "text-white" : "text-ink-900"}`}>{settings.shopName || "\u00A0"}</span>
    </span>
  );
}
