import { createContext, useCallback, useContext, useMemo, useState } from "react";
import DICT from "./dictionary";

// Public website languages. Urdu and Punjabi are both written in the Arabic-based (Shahmukhi) script, right-to-left.
// Dashboard / bill / payment screens never call t(), so they always stay English.
export const LANGS = [
  { code: "en", label: "English", short: "EN", dir: "ltr" },
  { code: "ur", label: "اردو", short: "اردو", dir: "rtl" },
  { code: "pa", label: "پنجابی", short: "پنجابی", dir: "rtl" }
];
const KEY = "shop.lang";
const read = () => { try { const v = localStorage.getItem(KEY); return LANGS.some((l) => l.code === v) ? v : "en"; } catch { return "en"; } };

const Ctx = createContext({ lang: "en", dir: "ltr", setLang: () => {}, t: (s) => s });
export const useI18n = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;

// t("English text")  -> translation in the chosen language, or the English text itself when none exists
//                      (so text the shop typed itself in Settings is shown exactly as typed).
// t("Hello {name}", { name })  -> {placeholders} are filled in after translating.
export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(read);
  const setLang = useCallback((l) => { setLangState(l); try { localStorage.setItem(KEY, l); } catch { /* private mode */ } }, []);
  const value = useMemo(() => {
    const table = DICT[lang] || {};
    const t = (text, vars) => {
      if (text == null || text === "") return text;
      let out = lang === "en" ? text : table[text] ?? text;
      if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
      return out;
    };
    return { lang, dir: LANGS.find((l) => l.code === lang)?.dir || "ltr", setLang, t };
  }, [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
