import { Truck, Tag, ShoppingCart, MessageCircle } from "lucide-react";
import Reveal from "./Reveal";
import Tilt from "./Tilt";
import Button from "./Button";
import { useSettings } from "../../context/SettingsContext";
import { waHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

// Home service + used-AC buy/sell: the two things customers most often ask about besides repairs.
export default function ExtraServices({ dark = false }) {
  const t = useT();
  const { settings: s } = useSettings();
  const city = s.city ? t(s.city) : "";
  const items = [
    { I: Truck, t: t("Home service available"), d: city ? t("Can’t carry the appliance? Our technician comes to your home or shop in {city} and repairs it on the spot where possible.", { city }) : t("Can’t carry the appliance? Our technician comes to your home or shop and repairs it on the spot where possible."), msg: "Hello, I need a home service visit." },
    { I: Tag, t: t("Used ACs for sale"), d: t("Looking for a budget-friendly AC? We sell used ACs in working condition. Ask us what is in stock today."), msg: "Hello, I want to buy a used AC. What do you have in stock?" },
    { I: ShoppingCart, t: t("We buy your old AC"), d: t("Upgrading or shifting? We buy old ACs — send us the brand, capacity and a photo on WhatsApp for a quick offer."), msg: "Hello, I want to sell my old AC." }
  ];
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {items.map(({ I, t: title, d, msg }, i) => (
        <Reveal key={msg} delay={i * 0.08} className="h-full">
          <Tilt className="rounded-2xl">
            <div className={`flex h-full flex-col rounded-2xl p-6 ${dark ? "glass" : "border border-slate-200 bg-white shadow-card"}`}>
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-frost-400 to-frost-600 text-white shadow-glow"><I className="h-6 w-6" /></div>
              <h3 className={`text-lg font-bold ${dark ? "text-white" : "text-ink-900"}`}>{title}</h3>
              <p className={`mt-2 flex-1 text-sm leading-relaxed ${dark ? "text-white/60" : "text-slate-500"}`}>{d}</p>
              {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, msg)} target="_blank" rel="noreferrer" size="sm" variant={dark ? "glass" : "ghost"} icon={MessageCircle} className="mt-5 self-start">{t("Ask on WhatsApp")}</Button>}
            </div>
          </Tilt>
        </Reveal>
      ))}
    </div>
  );
}
