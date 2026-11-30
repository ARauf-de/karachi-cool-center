import { Languages } from "lucide-react";
import { LANGS, useI18n } from "./I18nContext";

// Three-way language selector (English / Urdu / Punjabi). `variant="pills"` is used in the mobile menu.
export default function LanguageSwitcher({ variant = "select", className = "" }) {
  const { lang, setLang } = useI18n();
  if (variant === "pills") {
    return (
      <div className={`flex gap-2 ${className}`} role="group" aria-label="Language">
        {LANGS.map((l) => (
          <button key={l.code} type="button" onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
            className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition ${lang === l.code ? "border-frost-400 bg-frost-500/20 text-white" : "border-white/15 text-white/70 hover:bg-white/10"}`}>{l.label}</button>
        ))}
      </div>
    );
  }
  return (
    <label className={`relative inline-flex items-center ${className}`}>
      <span className="sr-only">Language</span>
      <Languages className="pointer-events-none absolute left-2.5 h-4 w-4 text-frost-300" aria-hidden />
      <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Select language"
        className="h-9 cursor-pointer appearance-none rounded-xl border border-white/20 bg-white/10 py-0 pl-8 pr-3 text-sm font-semibold text-white outline-none backdrop-blur hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-frost-400">
        {LANGS.map((l) => <option key={l.code} value={l.code} className="text-slate-900">{l.label}</option>)}
      </select>
    </label>
  );
}
