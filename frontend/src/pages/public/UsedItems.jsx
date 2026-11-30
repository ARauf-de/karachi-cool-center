import { useState } from "react";
import { MessageCircle, Package, X, Play } from "lucide-react";
import PageHero from "../../components/ui/PageHero";
import Reveal from "../../components/ui/Reveal";
import { Skeleton, ErrorState } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { productApi } from "../../services/productApi";
import { useSettings } from "../../context/SettingsContext";
import { useT } from "../../i18n/I18nContext";
import { money, waHref } from "../../lib/format";
import { assetUrl } from "../../lib/http";

const TECH = { inverter: "Inverter", "non-inverter": "Non-inverter" };

export default function UsedItems() {
  const t = useT();
  const { settings: s } = useSettings();
  const { data, loading, error, reload } = useAsync(() => productApi.publicList(), []);
  const [view, setView] = useState(null);

  return (
    <>
      <PageHero eyebrow={t("Buy & sell")} title={t("Used ACs and appliances for sale")} sub={t("We buy and sell used ACs, fridges and more. Message us on WhatsApp for the latest stock and price.")} />
      <section className="container-x py-14">
        {loading && !data ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
          : error ? <ErrorState message={error} onRetry={reload} />
          : !data || data.length === 0 ? (
            <div className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <Package className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 font-semibold text-ink-900">{t("No items listed right now")}</p>
              <p className="mt-1 text-sm text-slate-500">{t("Message us on WhatsApp to ask what we have in stock, or to sell us your AC.")}</p>
              {s.whatsappNumber && <a href={waHref(s.whatsappNumber, "Hello, I want to ask about used items.")} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4" />{t("Message on WhatsApp")}</a>}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((p, i) => {
                const name = `${p.brand} ${p.model || ""}`.trim();
                const line = [t(p.productType), TECH[p.technology] ? t(TECH[p.technology]) : "", p.capacity, p.condition ? t(p.condition) : ""].filter(Boolean).join(" · ");
                return (
                  <Reveal key={p._id} delay={Math.min(i, 5) * 0.05}>
                    <article className="card overflow-hidden">
                      <button type="button" onClick={() => setView(p)} className="relative block aspect-[4/3] w-full bg-slate-100" aria-label={name}>
                        {p.photos?.[0] ? <img src={assetUrl(p.photos[0].url)} alt={name} className="h-full w-full object-cover" loading="lazy" />
                          : p.videos?.[0] ? <video src={assetUrl(p.videos[0].url)} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                          : <span className="grid h-full place-items-center text-slate-300"><Package className="h-12 w-12" /></span>}
                        {p.videos?.length > 0 && <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white"><Play className="h-3 w-3" />{t("Video")}</span>}
                      </button>
                      <div className="space-y-2 p-5">
                        <h3 className="text-lg font-bold text-ink-900">{name}</h3>
                        <p className="text-sm text-slate-500">{line}</p>
                        {p.price != null && <p className="text-lg font-extrabold text-frost-600" dir="ltr"><span className="num">{money(p.price)}</span></p>}
                        {p.notes && <p className="line-clamp-2 text-sm text-slate-600">{p.notes}</p>}
                        {s.whatsappNumber && <a href={waHref(s.whatsappNumber, `Hello, I am interested in: ${name} (${p.productType}).`)} target="_blank" rel="noreferrer" className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"><MessageCircle className="h-4 w-4" />{t("Ask on WhatsApp")}</a>}
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          )}
      </section>
      {view && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" onClick={() => setView(null)}>
          <button type="button" aria-label="Close" className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white" onClick={() => setView(null)}><X className="h-5 w-5" /></button>
          <div className="flex max-h-[85vh] max-w-3xl snap-x gap-3 overflow-x-auto" onClick={(e) => e.stopPropagation()}>
            {(view.videos || []).map((v) => <video key={v.publicId || v.url} src={assetUrl(v.url)} controls playsInline preload="metadata" className="max-h-[85vh] max-w-full snap-center rounded-xl bg-black" />)}
            {(view.photos || []).map((ph) => <img key={ph.publicId || ph.url} src={assetUrl(ph.url)} alt="" className="max-h-[85vh] snap-center rounded-xl object-contain" />)}
          </div>
        </div>
      )}
    </>
  );
}
