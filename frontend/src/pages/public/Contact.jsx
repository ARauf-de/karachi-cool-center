import { Phone, MessageCircle, Mail, MapPin, Clock, ExternalLink, Truck, User } from "lucide-react";
import { Link } from "react-router-dom";
import PageHero from "../../components/ui/PageHero";
import Reveal from "../../components/ui/Reveal";
import Tilt from "../../components/ui/Tilt";
import Button from "../../components/ui/Button";
import { useSettings } from "../../context/SettingsContext";
import { useT } from "../../i18n/I18nContext";
import { digits, telHref, waHref } from "../../lib/format";

export default function Contact() {
  const { settings: s } = useSettings();
  const t = useT();
  const wa = [s.whatsappNumber, s.whatsappNumber2].filter(Boolean);
  const isWa = (n) => wa.some((w) => digits(w) === digits(n));
  const years = Number(s.experienceYears) || 0;
  const owner = s.ownerName;
  const cards = [
    s.primaryPhone && { I: Phone, label: "Call us", v: s.primaryPhone, ltr: true, href: telHref(s.primaryPhone) },
    // a second phone line is only listed separately when it is not already one of the WhatsApp numbers below
    s.secondaryPhone && !isWa(s.secondaryPhone) && { I: Phone, label: "Alternate line", v: s.secondaryPhone, ltr: true, href: telHref(s.secondaryPhone) },
    ...wa.map((n, i) => ({ I: MessageCircle, label: wa.length > 1 ? `WhatsApp ${i + 1}` : "WhatsApp", v: n, ltr: true, href: waHref(n, "Hello"), ext: true })),
    s.email && { I: Mail, label: "Email", v: s.email, ltr: true, href: `mailto:${s.email}` },
    s.address && { I: MapPin, label: "Workshop address", v: t(s.address), href: s.googleMapsUrl || undefined, ext: true },
    s.businessHours && { I: Clock, label: "Business hours", v: t(s.businessHours) },
    { I: Truck, label: "Home service", v: s.city ? t("Available in {city} — call or WhatsApp to book a visit.", { city: s.city }) : t("Available — call or WhatsApp to book a visit.") },
    owner && { I: User, label: "Owner", v: years > 0 ? `${owner} · ${t("{years} years’ experience", { years })}` : owner }
  ].filter(Boolean);
  return (
    <>
      <PageHero eyebrow={t("Contact")} title={t("Talk to a technician")} sub={t("Call, WhatsApp or book online — whichever is easiest. Home service available.")} />
      <section className="bg-slate-50 py-16 sm:py-20">
        <div className="container-x">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(({ I, label, v, ltr, href, ext }, i) => {
              const Wrap = href ? "a" : "div";
              return (
                <Reveal key={label} delay={i * 0.05} className="h-full">
                  <Tilt className="rounded-2xl">
                    <Wrap href={href} {...(ext ? { target: "_blank", rel: "noreferrer" } : {})} className="group flex h-full gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition hover:border-frost-300">
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink-900 text-frost-300"><I className="h-5 w-5" /></div>
                      <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label.startsWith("WhatsApp ") ? <>{t("WhatsApp")} <span dir="ltr" className="num">{label.slice(9)}</span></> : t(label)}</p><p className="mt-1 whitespace-pre-line break-words font-semibold text-ink-900">{ltr ? <span dir="ltr" className="num">{v}</span> : v}</p></div>
                      {href && <ExternalLink className="ms-auto h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-frost-500" />}
                    </Wrap>
                  </Tilt>
                </Reveal>
              );
            })}
          </div>
          <Reveal className="mt-10 text-center"><Button as={Link} to="/request-service" size="lg">{t("Book a Repair online")}</Button></Reveal>
        </div>
      </section>
    </>
  );
}
