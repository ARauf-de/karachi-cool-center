import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock3, Loader, XCircle, Search, ShieldCheck, Phone } from "lucide-react";
import PageHero from "../../components/ui/PageHero";
import { FloatField } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import { trackApi } from "../../services/trackApi";
import { useSettings } from "../../context/SettingsContext";
import { useT } from "../../i18n/I18nContext";
import { money, fmtDate, telHref } from "../../lib/format";

const STEPS = [["pending", "Received", Clock3], ["in-progress", "Being repaired", Loader], ["completed", "Ready", CheckCircle2]];

export default function TrackRepair() {
  const t = useT();
  const { settings: s } = useSettings();
  const [billNo, setBillNo] = useState("");
  const [phone, setPhone] = useState("");
  const [state, setState] = useState("idle"); // idle | loading | done | error
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d+$/.test(billNo.trim()) || phone.replace(/\D/g, "").length < 4) { setErr(t("Enter your bill number and the last 4 digits of your phone number")); setState("error"); return; }
    setState("loading"); setErr("");
    try { setRes(await trackApi.find(billNo.trim(), phone.replace(/\D/g, "").slice(-6))); setState("done"); }
    catch (ex) { setErr(ex.status === 404 ? t("We could not find a repair with these details. Check the bill number and the last 4 digits of your phone number.") : ex.message); setState("error"); }
  };

  const idx = res ? STEPS.findIndex(([k]) => k === res.status) : -1;
  return (
    <>
      <PageHero eyebrow={t("Track repair")} title={t("Where is my repair?")} sub={t("Enter the bill number and the last 4 digits of your phone number.")} />
      <section className="relative -mt-8 pb-24">
        <div className="container-x max-w-2xl">
          <form onSubmit={submit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-deep sm:p-8" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <FloatField label={t("Bill number")} inputMode="numeric" value={billNo} onChange={(e) => setBillNo(e.target.value)} maxLength={10} dir="ltr" />
              <FloatField label={t("Last 4 digits of phone")} inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={6} dir="ltr" />
            </div>
            {state === "error" && <p role="alert" className="text-sm font-medium text-red-600">{err}</p>}
            <Button type="submit" loading={state === "loading"} icon={Search} className="w-full">{t("Check status")}</Button>
          </form>

          {state === "done" && res && (
            <div className="mt-6 space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-8" aria-live="polite">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-sm text-slate-500">{t("Bill number")} #{res.billNo}</p><h2 className="text-xl font-extrabold text-ink-900">{res.appliances.join(" + ") || "—"}</h2><p className="text-sm text-slate-500">{fmtDate(res.repairDate)}</p></div>
              </div>
              {res.status === "cancelled" ? (
                <p className="flex items-center gap-2 rounded-xl bg-red-50 p-4 font-semibold text-red-700"><XCircle className="h-5 w-5" />{t("This repair was cancelled.")}</p>
              ) : (
                <ol className="grid grid-cols-3 gap-2">
                  {STEPS.map(([k, label, Icon], i) => (
                    <li key={k} className={`rounded-2xl p-3 text-center text-sm font-semibold ${i <= idx ? "bg-frost-50 text-frost-700 ring-1 ring-frost-200" : "bg-slate-50 text-slate-400"}`}>
                      <Icon className="mx-auto mb-1 h-6 w-6" />{t(label)}
                    </li>
                  ))}
                </ol>
              )}
              <dl className="grid grid-cols-3 gap-3 text-center text-sm">
                <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">{t("Total")}</dt><dd className="font-bold text-ink-900">{money(res.total)}</dd></div>
                <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">{t("Paid")}</dt><dd className="font-bold text-emerald-600">{money(res.paid)}</dd></div>
                <div className="rounded-xl bg-slate-50 p-3"><dt className="text-slate-500">{t("Balance")}</dt><dd className={`font-bold ${res.balance > 0 ? "text-red-600" : "text-ink-900"}`}>{money(res.balance)}</dd></div>
              </dl>
              {res.warrantyEndDate && <p className="flex items-center gap-2 text-sm text-slate-600"><ShieldCheck className="h-4 w-4 text-frost-500" />{t("Warranty until")} {fmtDate(res.warrantyEndDate)}</p>}
              {s.primaryPhone && <p className="text-sm text-slate-500">{t("Questions? Call us:")} <a className="font-semibold text-frost-600" href={telHref(s.primaryPhone)} dir="ltr"><Phone className="inline h-3.5 w-3.5" /> {s.primaryPhone}</a></p>}
            </div>
          )}
          <p className="mt-6 text-center text-sm text-slate-500">{t("Need a new repair?")} <Link to="/request-service" className="font-semibold text-frost-600">{t("Book a Repair")}</Link></p>
        </div>
      </section>
    </>
  );
}
