import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, MessageCircle, Phone, CalendarCheck } from "lucide-react";
import Button from "./Button";
import SectionHead from "./SectionHead";
import { APPLIANCES } from "../../data/shop";
import { MODELS } from "../three/modelRegistry";
import { useSettings } from "../../context/SettingsContext";
import { telHref, waHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

const Appliance3D = lazy(() => import("../three/Appliance3D"));

export const ApplianceStage = ({ kind, className = "" }) => (
  <Suspense fallback={<div className={`relative ${className}`} />}>
    <Appliance3D kind={kind} className={className} />
  </Suspense>
);

// Home page: one big animated 3D stage + a picker for the six appliances the shop repairs.
export default function ApplianceShowcase() {
  const t = useT();
  const { settings: s } = useSettings();
  const [id, setId] = useState(APPLIANCES[0].id);
  const [picked, setPicked] = useState(false);
  const a = APPLIANCES.find((x) => x.id === id);

  // Gentle auto-tour until the visitor chooses an appliance themselves.
  useEffect(() => {
    if (picked) return undefined;
    const timer = setInterval(() => setId((cur) => APPLIANCES[(APPLIANCES.findIndex((x) => x.id === cur) + 1) % APPLIANCES.length].id), 9000);
    return () => clearInterval(timer);
  }, [picked]);

  return (
    <section className="relative overflow-hidden bg-ink-950 py-20 text-white sm:py-28">
      <div className="grid-lines absolute inset-0 opacity-60" />
      <div className="absolute -start-24 top-1/3 h-96 w-96 rounded-full bg-frost-500/20 blur-[120px]" />
      <div className="container-x relative">
        <SectionHead dark eyebrow={t("What we repair")} title={t("Six appliances. One expert workshop.")} sub={t("Tap an appliance to see it in 3D and what we fix on it. Drag the model to turn it.")} />
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_1fr]">
          <div className="glass relative rounded-[2rem] p-2">
            <ApplianceStage kind={id} className="h-[360px] rounded-[1.6rem] sm:h-[480px] lg:h-[560px]" />
            <span className="pointer-events-none absolute bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 rounded-full border border-white/15 bg-ink-950/70 px-4 py-1.5 text-xs font-semibold tracking-wide text-white/80 backdrop-blur">{t(a.name)}</span>
          </div>

          <div>
            <div className="grid grid-cols-3 gap-2.5" role="tablist" aria-label={t("Appliances")}>
              {APPLIANCES.map((x) => {
                const Icon = MODELS[x.id].icon;
                const on = x.id === id;
                return (
                  <button key={x.id} role="tab" aria-selected={on} onClick={() => { setId(x.id); setPicked(true); }}
                    className={`flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-center text-xs font-semibold transition sm:text-sm ${on ? "border-frost-400/60 bg-frost-400/15 text-white shadow-glow" : "border-white/10 bg-white/[.04] text-white/65 hover:bg-white/10 hover:text-white"}`}>
                    <Icon className={`h-6 w-6 ${on ? "text-frost-300" : "text-white/50"}`} />{t(x.short)}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={a.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="mt-6 rounded-3xl border border-white/10 bg-white/[.04] p-6">
                <h3 className="text-2xl font-bold">{t("{name} repair", { name: t(a.name) })}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/60">{t(a.blurb)}</p>
                <ul className="mt-4 grid gap-2 text-sm text-white/80 sm:grid-cols-2">
                  {a.fixes.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" />{t(f)}</li>)}
                </ul>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Button as={Link} to="/request-service" icon={CalendarCheck}>{t("Book repair")}</Button>
                  {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, `Hello, I need ${a.name} repair.`)} target="_blank" rel="noreferrer" variant="glass" icon={MessageCircle}>{t("WhatsApp")}</Button>}
                  {s.primaryPhone && <Button as="a" href={telHref(s.primaryPhone)} variant="glass" icon={Phone}>{t("Call")}</Button>}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
