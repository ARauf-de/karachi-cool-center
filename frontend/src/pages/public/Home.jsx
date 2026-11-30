import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Phone, MessageCircle, ArrowRight, Award, Truck, Tag, Wrench, ClipboardList, Search, CheckCircle2, Snowflake, CalendarCheck, MapPin } from "lucide-react";
import Button from "../../components/ui/Button";
import Reveal from "../../components/ui/Reveal";
import SectionHead from "../../components/ui/SectionHead";
import ServiceGrid, { useServiceCount } from "../../components/ui/ServiceCards";
import Counter from "../../components/ui/Counter";
import Tilt from "../../components/ui/Tilt";
import { useSettings } from "../../context/SettingsContext";
import ApplianceShowcase from "../../components/ui/ApplianceShowcase";
import ExtraServices from "../../components/ui/ExtraServices";
import { APPLIANCES } from "../../data/shop";
import { telHref, waHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

const ltr = (v) => `\u2066${v}\u2069`; // keeps numbers left-to-right inside translated sentences
const Num = ({ children }) => <span dir="ltr" className="num">{children}</span>;

const HeroScene = lazy(() => import("../../components/three/HeroScene"));

function Hero() {
  const { settings: s } = useSettings();
  const t = useT();
  const reduce = useReducedMotion();
  const years = Number(s.experienceYears) > 0 ? s.experienceYears : null;
  const city = s.city ? t(s.city) : "";
  const own = (v) => (typeof v === "string" ? v.trim() : "");
  const autoEyebrow = years && city ? t("{years} years of experience · {city}", { years: ltr(years), city }) : years ? t("{years} years of experience", { years: ltr(years) }) : city;
  const eyebrow = own(s.heroBadge) ? t(own(s.heroBadge)) : autoEyebrow;
  // Heading: the owner's own words from Dashboard -> Settings, or the built-in translated heading.
  const customH = own(s.heroLine1) || own(s.heroHighlight) || own(s.heroLine2);
  const [autoA, autoB = ""] = (city ? t("Fridge, AC & {hl} in {city}", { hl: "\u0001", city }) : t("Fridge, AC & {hl}", { hl: "\u0001" })).split("\u0001");
  const h1a = customH ? (own(s.heroLine1) ? `${t(own(s.heroLine1))} ` : "") : autoA;
  const h1hl = customH ? t(own(s.heroHighlight)) : t("Cooling Repair");
  const h1b = customH ? (own(s.heroLine2) ? ` ${t(own(s.heroLine2))}` : "") : autoB;
  const up = (d) => ({ initial: reduce ? false : { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: d, ease: [0.22, 1, 0.36, 1] } });
  return (
    <section className="relative isolate overflow-hidden bg-ink-950 text-white">
      <div className="grid-lines absolute inset-0 -z-10" />
      <div className="absolute -left-32 top-10 -z-10 h-[28rem] w-[28rem] rounded-full bg-frost-500/25 blur-[120px]" />
      <div className="absolute -right-24 bottom-0 -z-10 h-[24rem] w-[24rem] rounded-full bg-cyan-400/10 blur-[110px]" />
      <div className="container-x grid min-h-[100dvh] items-center gap-4 pb-12 pt-28 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div className="relative z-10">
          <motion.span {...up(0.05)} className="eyebrow eyebrow-dark"><Snowflake className="h-3.5 w-3.5" />{eyebrow}</motion.span>
          <motion.h1 {...up(0.15)} className="mt-6 text-[2.5rem] font-extrabold leading-[1.05] sm:text-6xl xl:text-7xl">
            {h1a}<span className="bg-gradient-to-r from-frost-300 via-frost-400 to-cyan-300 bg-clip-text text-transparent">{h1hl}</span>{h1b}
          </motion.h1>
          <motion.p {...up(0.28)} className="mt-6 max-w-xl text-lg leading-relaxed text-white/65">
            {own(s.heroSubtitle) ? t(own(s.heroSubtitle)) : <>{t("Fridge, split & floor-standing AC, deep freezer, water dispenser and water cooler — repaired, and used ACs bought & sold.")} <span className="text-white/90">— {t(s.shopName)}</span></>}
          </motion.p>
          <motion.div {...up(0.4)} className="mt-9 flex flex-wrap gap-3">
            <Button as={Link} to="/request-service" size="lg" icon={CalendarCheck}>{t("Book a Repair")}</Button>
            {s.primaryPhone && <Button as="a" href={telHref(s.primaryPhone)} size="lg" variant="glass" icon={Phone}>{t("Call Now")}</Button>}
            {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, "Hello, I need a repair.")} target="_blank" rel="noreferrer" size="lg" variant="glass" icon={MessageCircle}>{t("WhatsApp")}</Button>}
          </motion.div>
          <motion.dl {...up(0.55)} className="mt-12 grid max-w-xl grid-cols-1 gap-3 border-t border-white/10 pt-6 text-sm sm:grid-cols-3 sm:gap-4">
            {[years && [Award, t("{years} years’ experience", { years: ltr(years) })], [Truck, t("Home service available")], [Tag, t("Buy & sell used ACs")]].filter(Boolean).map(([I, label]) => (
              <div key={label} className="flex items-center gap-2 text-white/70"><I className="h-4 w-4 shrink-0 text-frost-400" />{label}</div>
            ))}
          </motion.dl>
          {s.address && <motion.p {...up(0.65)} className="mt-6 flex max-w-xl gap-2 text-sm text-white/50"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" />{t(s.address)}</motion.p>}
        </div>
        <div className="relative h-[340px] sm:h-[460px] lg:h-[640px]">
          <div className="absolute inset-x-8 top-1/2 h-40 -translate-y-1/2 rounded-full bg-frost-500/30 blur-[90px]" />
          <Suspense fallback={null}><HeroScene /></Suspense>
        </div>
      </div>
    </section>
  );
}

function TrustStats() {
  const t = useT();
  const { settings: s } = useSettings();
  const { data } = useServiceCount();
  const years = Number(s.experienceYears) > 0 ? Number(s.experienceYears) : null;
  const stats = [
    years && { label: t("Years of experience"), value: years, suffix: "+" },
    { label: t("Appliance types repaired"), value: APPLIANCES.length },
    { label: t("Repair services listed"), value: data?.length ?? 0 }
  ].filter(Boolean);
  return (
    <section className="relative -mt-px bg-ink-950 pb-16">
      <div className="container-x">
        <div className={`grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 ${stats.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
          {stats.map((st) => (
            <Reveal key={st.label} className="bg-ink-900 px-8 py-8 text-center">
              <p dir="ltr" className="num font-display text-4xl font-extrabold text-white"><Counter value={st.value} />{st.suffix && <span className="text-2xl text-frost-400">{st.suffix}</span>}</p>
              <p className="mt-1 text-sm text-white/55">{st.label}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Services() {
  const t = useT();
  return (
    <section className="bg-slate-50 py-20 sm:py-28">
      <div className="container-x">
        <SectionHead eyebrow={t("Our services")} title={t("Repair services, honestly quoted")} sub={t("The price depends on the fault, so we quote after checking. Call or WhatsApp for a quick estimate.")} />
        <ServiceGrid limit={6} />
        <Reveal className="mt-10 text-center"><Button as={Link} to="/services" variant="dark" size="lg">{t("View all services")} <ArrowRight className="h-4 w-4 rtl:rotate-180" /></Button></Reveal>
      </div>
    </section>
  );
}

function Why() {
  const t = useT();
  const { settings: s } = useSettings();
  const years = Number(s.experienceYears) > 0 ? s.experienceYears : null;
  const city = s.city ? t(s.city) : "";
  const name = s.ownerName ? t(s.ownerName) : "";
  const WHY = [
    years
      ? [Award, t("{years} years of hands-on experience", { years: ltr(years) }), name ? t("{name} has been repairing cooling appliances for {years} years.", { name, years: ltr(years) }) : t("Our team has been repairing cooling appliances for {years} years.", { years: ltr(years) })]
      : [Award, t("Hands-on experience"), t("Our technicians repair cooling appliances hands-on, every day.")],
    [Truck, t("Home service available"), city ? t("Don’t want to carry a fridge or freezer? Our technician comes to your home or shop in {city}.", { city }) : t("Don’t want to carry a fridge or freezer? Our technician comes to your home or shop.")],
    [Wrench, t("Six appliance types, one workshop"), t("Fridges, split & floor-standing ACs, deep freezers, water dispensers and water coolers.")],
    [Tag, t("We buy & sell used ACs"), t("Looking for a budget AC, or selling an old one? Ask us on WhatsApp for stock and prices.")]
  ];
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="container-x">
        <SectionHead eyebrow={t("Why choose us")} title={t("Craft you can trust, close to home")} />
        <div className="grid gap-5 sm:grid-cols-2">
          {WHY.map(([Icon, title, d], i) => (
            <Reveal key={i} delay={i * 0.07}>
              <Tilt className="rounded-2xl"><div className="flex h-full gap-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-frost-50/60 p-6 shadow-card">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink-900 text-frost-300"><Icon className="h-6 w-6" /></div>
                <div><h3 className="text-lg font-bold text-ink-900">{title}</h3><p className="mt-1.5 text-sm leading-relaxed text-slate-500">{d}</p></div>
              </div></Tilt>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [[ClipboardList, "Call or WhatsApp", "Tell us the appliance and the problem — by call, WhatsApp or the online form."], [Search, "Diagnosis", "We inspect the appliance at the shop or at your home and confirm the fault."], [Wrench, "Repair", "The fault is repaired and you are told the cost before work goes ahead."], [CheckCircle2, "Test & handover", "We test that it is cooling properly and hand it back working."]];
function Process() {
  const t = useT();
  return (
    <section className="relative overflow-hidden bg-ink-950 py-20 text-white sm:py-28">
      <div className="grid-lines absolute inset-0 opacity-60" />
      <div className="container-x relative">
        <SectionHead dark eyebrow={t("How it works")} title={t("From breakdown to cool in four steps")} />
        <ol className="relative grid gap-5 md:grid-cols-4">
          <div className="absolute start-[12%] end-[12%] top-8 hidden h-px bg-gradient-to-r from-transparent via-frost-400/50 to-transparent md:block" />
          {STEPS.map(([Icon, title, d], i) => (
            <Reveal as="li" key={title} delay={i * 0.1} className="relative">
              <div className="glass h-full rounded-2xl p-6">
                <div className="relative mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-frost-400 to-frost-600 shadow-glow"><Icon className="h-7 w-7" /><span className="num absolute -end-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-bold text-ink-900">{i + 1}</span></div>
                <h3 className="text-lg font-bold">{t(title)}</h3><p className="mt-1.5 text-sm leading-relaxed text-white/60">{t(d)}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function MoreFromUs() {
  const t = useT();
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="container-x">
        <SectionHead eyebrow={t("More from us")} title={t("Home service, used ACs & old-AC purchase")} />
        <ExtraServices />
      </div>
    </section>
  );
}

function CTA() {
  const t = useT();
  const { settings: s } = useSettings();
  return (
    <section className="bg-slate-50 py-20">
      <div className="container-x">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-frost-600 via-frost-500 to-cyan-500 p-10 text-center text-white shadow-deep sm:p-16">
            <div className="grid-lines absolute inset-0 opacity-40" />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl text-3xl font-extrabold sm:text-5xl">{t("Fridge or AC not cooling? Let’s fix it today.")}</h2>
              <p className="mx-auto mt-4 max-w-xl text-white/85">{s.primaryPhone ? t("Book online in a minute or call {phone} — home service available.", { phone: ltr(s.primaryPhone) }) : t("Book online in a minute — home service available.")}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button as={Link} to="/request-service" variant="light" size="lg">{t("Book a Repair")}</Button>
                {s.primaryPhone && <Button as="a" href={telHref(s.primaryPhone)} variant="glass" size="lg" icon={Phone}><Num>{s.primaryPhone}</Num></Button>}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  return (<><Hero /><TrustStats /><ApplianceShowcase /><Services /><Why /><Process /><MoreFromUs /><CTA /></>);
}
