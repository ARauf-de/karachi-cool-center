import { Link } from "react-router-dom";
import { Award, MapPin, Clock, Truck, Tag, Wrench, CheckCircle2, Phone, MessageCircle, Search, BadgeCheck } from "lucide-react";
import PageHero from "../../components/ui/PageHero";
import Reveal from "../../components/ui/Reveal";
import Button from "../../components/ui/Button";
import SectionHead from "../../components/ui/SectionHead";
import Counter from "../../components/ui/Counter";
import { useSettings } from "../../context/SettingsContext";
import { APPLIANCES } from "../../data/shop";
import { telHref, waHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

// Generic, shop-neutral reasons (no claims about any particular business).
const WHY = [
  [Search, "Find the fault first", "We check the appliance and explain what is wrong before any repair work begins."],
  [Truck, "At your home or at the shop", "Bring it to the workshop, or book a home visit for items that are hard to move."],
  [BadgeCheck, "Clear communication", "You are told what needs to be done and the cost before the work starts."]
];

export default function About() {
  const { settings: s } = useSettings();
  const t = useT();
  const story = (s.description || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const years = Number(s.experienceYears) || 0;
  const owner = s.ownerName || s.shopName || "";
  const initials = owner.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <>
      <PageHero eyebrow={t("About us")} title={t("About {shop}", { shop: s.shopName })} sub={t(s.tagline)} />

      <section className="bg-white py-16 sm:py-24">
        <div className="container-x grid gap-12 lg:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <h2 className="text-3xl font-extrabold text-ink-900">{t("Who we are")}</h2>
            <div className="mt-5 space-y-4 text-lg leading-relaxed text-slate-600">{story.map((p, i) => <p key={i}>{t(p)}</p>)}</div>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {[[Wrench, "Expert repairs"], [Truck, "Home service"], [Tag, "Used AC buy & sell"]].map(([I, label]) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><I className="h-6 w-6 text-frost-600" /><p className="mt-3 font-semibold text-ink-900">{t(label)}</p></div>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button as={Link} to="/request-service" size="lg">{t("Book a Repair")}</Button>
              {s.primaryPhone && <Button as="a" href={telHref(s.primaryPhone)} size="lg" variant="ghost" icon={Phone}><span dir="ltr" className="num">{s.primaryPhone}</span></Button>}
            </div>
          </Reveal>

          <Reveal delay={0.1} className="space-y-5">
            <div className="rounded-3xl bg-ink-900 p-8 text-white shadow-deep">
              <div className="flex items-center gap-4">
                {initials && <div dir="ltr" className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-frost-400 to-frost-600 text-2xl font-extrabold shadow-glow">{initials}</div>}
                <div><p className="text-xl font-bold">{owner}</p><p className="text-sm text-white/60">{t("Owner")}{s.city ? <> · {s.city}</> : null}</p></div>
              </div>
              {years > 0 && (
                <>
                  <p dir="ltr" className="num mt-6 font-display text-5xl font-extrabold text-start rtl:text-end"><Counter value={years} /><span className="text-3xl text-frost-400">+</span></p>
                  <p className="text-sm text-white/60">{t("years of experience in cooling-appliance repair")}</p>
                </>
              )}
              <ul className="mt-6 space-y-4 border-t border-white/10 pt-6 text-sm text-white/75">
                {s.address && <li className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-frost-400" />{t(s.address)}</li>}
                {s.businessHours && <li className="flex gap-3"><Clock className="h-5 w-5 shrink-0 text-frost-400" /><span className="whitespace-pre-line">{t(s.businessHours)}</span></li>}
              </ul>
              <div className="mt-6 grid gap-2">
                {s.googleMapsUrl && <Button as="a" href={s.googleMapsUrl} target="_blank" rel="noreferrer" variant="glass" className="w-full">{t("Open in Google Maps")}</Button>}
                {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, "Hello")} target="_blank" rel="noreferrer" variant="glass" icon={MessageCircle} className="w-full">{t("WhatsApp")} <span dir="ltr" className="num">{s.whatsappNumber}</span></Button>}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-slate-50 py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t("How we work")} title={t("Why choose us")} sub={s.city ? t("Serving {city} and nearby areas.", { city: s.city }) : undefined} />
          <div className="grid gap-5 md:grid-cols-3">
            {WHY.map(([I, title, d], i) => (
              <Reveal key={title} delay={i * 0.08} className="h-full">
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-ink-900 text-frost-300"><I className="h-6 w-6" /></div>
                  <h3 className="mt-4 text-lg font-bold text-ink-900">{t(title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{t(d)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t("What we work on")} title={t("Appliances we repair")} sub={t("Plus used ACs — we sell them and we buy them.")} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {APPLIANCES.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 font-semibold text-ink-900"><CheckCircle2 className="h-5 w-5 text-frost-600" />{t(a.name)}</div>
            ))}
          </div>
          <div className="mt-10 text-center"><Button as={Link} to="/services" variant="dark" size="lg" icon={Award}>{t("See our services in 3D")}</Button></div>
        </div>
      </section>
    </>
  );
}
