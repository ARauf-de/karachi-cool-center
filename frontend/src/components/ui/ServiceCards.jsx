import { Wrench, Snowflake, Fan, Gauge, ThermometerSnowflake, Zap, Droplets, Cpu, ArrowRight, Truck, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import Tilt from "./Tilt";
import Reveal from "./Reveal";
import { useAsync } from "../../hooks/useAsync";
import { serviceApi } from "../../services/serviceApi";
import { Skeleton, EmptyState } from "./States";
import { FALLBACK_SERVICES } from "../../data/shop";
import { useSettings } from "../../context/SettingsContext";
import { telHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

// Icon is chosen from keywords in the service name (names themselves come from the backend).
const pickIcon = (name = "") => {
  const n = name.toLowerCase();
  if (/home|visit/.test(n)) return Truck;
  if (/gas|refrigerant|charg/.test(n)) return Gauge;
  if (/dispenser|cooler|water/.test(n) && !/leak|drain/.test(n)) return Droplets;
  if (/floor|fan|blower|motor/.test(n)) return Fan;
  if (/compressor|pcb|board|electr|wiring/.test(n)) return Cpu;
  if (/leak|drain/.test(n)) return Droplets;
  if (/cool|freez|fridge|refrig|ac\b/.test(n)) return ThermometerSnowflake;
  if (/install|fit/.test(n)) return Zap;
  if (/clean|service|maint/.test(n)) return Snowflake;
  return Wrench;
};

export function ServiceCard({ s, i = 0 }) {
  const t = useT();
  const Icon = pickIcon(s.serviceType);
  return (
    <Reveal delay={Math.min(i, 8) * 0.05} className="h-full">
      <Tilt className="rounded-2xl">
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-shadow hover:shadow-deep">
          <div className="absolute -end-10 -top-10 h-32 w-32 rounded-full bg-frost-400/10 blur-2xl transition group-hover:bg-frost-400/25" />
          <div className="relative mb-5 grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-frost-400 to-frost-600 text-white shadow-glow transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" style={{ transform: "translateZ(30px)" }}>
            <Icon className="h-6 w-6" />
          </div>
          <h3 className="relative text-lg font-bold text-ink-900">{t(s.serviceType)}</h3>
          {s.description && <p className="relative mt-2 flex-1 text-sm leading-relaxed text-slate-500">{t(s.description)}</p>}
          {!s.description && <div className="flex-1" />}
          <div className="relative mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <div><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t("Price")}</p><p className="font-display text-lg font-bold text-ink-900">{t("Quoted after checking")}</p></div>
            <Link to="/request-service" aria-label={t("Book {service}", { service: t(s.serviceType) })} className="grid h-10 w-10 place-items-center rounded-full bg-ink-900 text-white transition group-hover:bg-frost-500"><ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:rotate-180" /></Link>
          </div>
        </div>
      </Tilt>
    </Reveal>
  );
}

// Live services from the shop database. If the server cannot be reached the built-in list is shown instead,
// so the Services section is never an error box.
export function useServices() {
  const { data, loading, error, reload } = useAsync(() => serviceApi.listPublic(), []);
  const live = Array.isArray(data) && data.length > 0;
  return { list: live ? data : FALLBACK_SERVICES, loading, live, error, reload };
}

export default function ServiceGrid({ limit }) {
  const { list: all, loading } = useServices();
  const t = useT();
  const { settings: s } = useSettings();
  const list = all.slice(0, limit || undefined);
  if (loading) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: limit || 6 }).map((_, i) => <Skeleton key={i} className="h-56" />)}</div>;
  if (!list.length) return <EmptyState icon={Wrench} title={t("Services coming soon")} message={t("Please call us for details.")} />;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map((x, i) => <ServiceCard key={x._id} s={x} i={i} />)}</div>
      {s.primaryPhone && !limit && (
        <p className="mt-8 flex flex-wrap items-center justify-center gap-2 text-center text-sm text-slate-500">
          <Phone className="h-4 w-4 text-frost-600" /> {t("The price depends on the fault found — call {phone} for a quick quote.", { phone: "\u0000" }).split("\u0000").map((part, k, arr) => <span key={k}>{part}{k < arr.length - 1 && <a dir="ltr" className="num font-semibold text-ink-900 underline decoration-frost-400 underline-offset-2" href={telHref(s.primaryPhone)}>{s.primaryPhone}</a>}</span>)}
        </p>
      )}
    </>
  );
}
export const useServiceCount = () => { const { list } = useServices(); return { data: list }; };
