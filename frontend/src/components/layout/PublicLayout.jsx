import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck, Menu, X, Phone, MessageCircle, Mail, MapPin, Clock, Facebook, Instagram, ArrowUpRight } from "lucide-react";
import Logo from "../ui/Logo";
import Button from "../ui/Button";
import { useSettings } from "../../context/SettingsContext";
import { useAuth } from "../../context/AuthContext";
import { digits, telHref, waHref } from "../../lib/format";
import { useT, useI18n } from "../../i18n/I18nContext";
import LanguageSwitcher from "../../i18n/LanguageSwitcher";

const LINKS = [["/", "Home"], ["/services", "Services"], ["/used-items", "Used items"], ["/track", "Track repair"], ["/about", "About"], ["/contact", "Contact"]];

function Navbar() {
  const t = useT();
  const { settings } = useSettings();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const dark = loc.pathname === "/" && !scrolled;
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "text-frost-400" : dark ? "text-white/75 hover:text-white" : "text-slate-600 hover:text-ink-900"}`;

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled ? "border-b border-white/10 bg-ink-950/85 shadow-deep backdrop-blur-xl" : "bg-transparent"}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">{t("Skip to content")}</a>
      <div className="container-x flex h-16 items-center justify-between sm:h-[72px]">
        <Link to="/" aria-label="Home"><Logo dark={scrolled || loc.pathname === "/"} /></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{t(label)}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {settings.primaryPhone && <a href={telHref(settings.primaryPhone)} className="flex items-center gap-2 px-2 text-sm font-semibold text-white/90"><Phone className="h-4 w-4 text-frost-400" /><span dir="ltr" className="num">{settings.primaryPhone}</span></a>}
          <LanguageSwitcher />
          {user ? <Button as={Link} to="/dashboard" size="sm" variant="glass">{t("Dashboard")}</Button> : <Button as={Link} to="/login" size="sm" variant="glass" icon={ShieldCheck}>{t("Admin login")}</Button>}
          <Button as={Link} to="/request-service" size="sm">{t("Book a Repair")}</Button>
        </div>
        <button className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/10 text-white md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-white/10 bg-ink-950/95 backdrop-blur-xl md:hidden">
            <nav className="container-x flex flex-col gap-1 py-4" aria-label="Mobile">
              {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `rounded-xl px-4 py-3 text-base font-medium ${isActive ? "bg-white/10 text-frost-300" : "text-white/80"}`}>{t(label)}</NavLink>)}
              <LanguageSwitcher variant="pills" className="mt-2" />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {settings.primaryPhone && <Button as="a" href={telHref(settings.primaryPhone)} variant="glass" icon={Phone}>{t("Call")}</Button>}
                {settings.whatsappNumber && <Button as="a" href={waHref(settings.whatsappNumber)} target="_blank" rel="noreferrer" variant="glass" icon={MessageCircle}>WhatsApp</Button>}
              </div>
              <Button as={Link} to="/request-service" className="mt-2">{t("Book a Repair")}</Button>
              <Link to={user ? "/dashboard" : "/login"} className="mt-2 text-center text-sm text-white/60">{user ? t("Open dashboard") : t("Admin login")}</Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function Footer() {
  const t = useT();
  const { settings: s } = useSettings();
  return (
    <footer className="relative overflow-hidden bg-ink-950 text-white/70">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-frost-500/10 blur-3xl" />
      <div className="container-x relative grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          {s.tagline && <p className="mt-4 max-w-sm text-sm leading-relaxed">{t(s.tagline)}</p>}
          <div className="mt-5 flex gap-2">
            {s.facebookUrl && <a href={s.facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 transition hover:bg-white/15 hover:text-white"><Facebook className="h-4 w-4" /></a>}
            {s.instagramUrl && <a href={s.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 transition hover:bg-white/15 hover:text-white"><Instagram className="h-4 w-4" /></a>}
            {s.whatsappNumber && <a href={waHref(s.whatsappNumber)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 transition hover:bg-white/15 hover:text-white"><MessageCircle className="h-4 w-4" /></a>}
          </div>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">{t("Explore")}</h3>
          <ul className="space-y-2.5 text-sm">
            {LINKS.map(([to, l]) => <li key={to}><Link className="transition hover:text-white" to={to}>{t(l)}</Link></li>)}
            <li><Link className="transition hover:text-white" to="/request-service">{t("Book a repair")}</Link></li>
            <li><Link className="transition hover:text-white" to="/login">{t("Admin login")}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">{t("Contact")}</h3>
          <ul className="space-y-3 text-sm">
            {s.address && <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" />{t(s.address)}</li>}
            {s.primaryPhone && <li className="flex gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" /><a href={telHref(s.primaryPhone)} className="hover:text-white" dir="ltr"><span className="num">{s.primaryPhone}</span></a></li>}
            {s.secondaryPhone && digits(s.secondaryPhone) !== digits(s.primaryPhone) && digits(s.secondaryPhone) !== digits(s.whatsappNumber) && <li className="flex gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" /><a href={telHref(s.secondaryPhone)} className="hover:text-white" dir="ltr"><span className="num">{s.secondaryPhone}</span></a></li>}
            {[s.whatsappNumber, s.whatsappNumber2].filter(Boolean).map((n) => <li key={n} className="flex gap-2.5"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><a href={waHref(n)} target="_blank" rel="noreferrer" className="hover:text-white"><span dir="ltr" className="num">{n}</span> <span className="text-white/40">{t("(WhatsApp)")}</span></a></li>)}
            {s.email && <li className="flex gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" /><a href={`mailto:${s.email}`} className="break-all hover:text-white" dir="ltr">{s.email}</a></li>}
            {s.businessHours && <li className="flex gap-2.5"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-frost-400" /><span className="whitespace-pre-line">{t(s.businessHours)}</span></li>}
            {s.googleMapsUrl && <li><a href={s.googleMapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-frost-300 hover:text-white">{t("Open in Maps")} <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" /></a></li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/40">© <span dir="ltr" className="num">{new Date().getFullYear()}</span> {s.shopName}{s.city ? ` · ${t(s.city)}` : ""}. {t("All rights reserved.")}</div>
    </footer>
  );
}

function FloatingActions() {
  const { settings: s } = useSettings();
  if (!s.whatsappNumber && !s.primaryPhone) return null;
  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2 sm:bottom-6 sm:right-6">
      {s.whatsappNumber && <a href={waHref(s.whatsappNumber)} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" className="grid h-12 w-12 place-items-center rounded-full bg-emerald-500 text-white shadow-deep transition hover:scale-110"><MessageCircle className="h-5 w-5" /></a>}
      {s.primaryPhone && <a href={telHref(s.primaryPhone)} aria-label="Call now" className="grid h-12 w-12 place-items-center rounded-full bg-frost-500 text-white shadow-deep transition hover:scale-110 md:hidden"><Phone className="h-5 w-5" /></a>}
    </div>
  );
}

export default function PublicLayout() {
  const { pathname } = useLocation();
  const { lang, dir } = useI18n();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className={`flex min-h-dvh flex-col ${dir === "rtl" ? "lang-rtl" : ""}`} dir={dir} lang={lang}>
      <Navbar />
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
      <FloatingActions />
    </div>
  );
}
