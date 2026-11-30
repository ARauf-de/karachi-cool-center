import { Link } from "react-router-dom";
import { CheckCircle2, MessageCircle, Phone, CalendarCheck } from "lucide-react";
import Button from "./Button";
import Reveal from "./Reveal";
import { ApplianceStage } from "./ApplianceShowcase";
import { APPLIANCES } from "../../data/shop";
import { useSettings } from "../../context/SettingsContext";
import { telHref, waHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

// Services page: every appliance gets its own animated 3D picture next to what the shop repairs on it.
export default function ApplianceRows() {
  const { settings: s } = useSettings();
  const t = useT();
  return (
    <div className="space-y-8 sm:space-y-12">
      {APPLIANCES.map((a, i) => (
        <Reveal key={a.id}>
          <article className="grid items-center gap-6 overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-3 shadow-card lg:grid-cols-2 lg:gap-10">
            <div className={`relative overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-ink-950 via-ink-900 to-ink-700 ${i % 2 ? "lg:order-2" : ""}`}>
              <div className="grid-lines absolute inset-0 opacity-60" />
              <ApplianceStage kind={a.id} className="h-[320px] sm:h-[400px]" />
            </div>
            <div className="p-4 sm:p-8 lg:px-4">
              <span className="eyebrow"><span dir="ltr" className="num">{String(i + 1).padStart(2, "0")}</span> · {t("Repair")}</span>
              <h3 className="mt-3 text-2xl font-extrabold text-ink-900 sm:text-3xl">{t("{name} repair", { name: t(a.name) })}</h3>
              <p className="mt-2 leading-relaxed text-slate-500">{t(a.blurb)}</p>
              <ul className="mt-5 grid gap-2.5 text-sm text-slate-700 sm:grid-cols-2">
                {a.fixes.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-frost-600" />{t(f)}</li>)}
              </ul>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Button as={Link} to="/request-service" icon={CalendarCheck}>{t("Book repair")}</Button>
                {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, `Hello, I need ${a.name} repair.`)} target="_blank" rel="noreferrer" variant="ghost" icon={MessageCircle}>{t("WhatsApp")}</Button>}
                {s.primaryPhone && <Button as="a" href={telHref(s.primaryPhone)} variant="ghost" icon={Phone}>{t("Call")}</Button>}
              </div>
            </div>
          </article>
        </Reveal>
      ))}
    </div>
  );
}
