import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Send, Phone, AlertCircle, MessageCircle } from "lucide-react";
import PageHero from "../../components/ui/PageHero";
import { FloatField } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import { requestApi } from "../../services/requestApi";
import { useSettings } from "../../context/SettingsContext";
import { telHref, waHref } from "../../lib/format";
import { useT } from "../../i18n/I18nContext";

const TYPES = ["Refrigerator / Fridge", "Split AC", "Floor Standing AC", "Deep Freezer", "Water Dispenser", "Water Cooler", "Buy / Sell Used AC", "Other"];
const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
const EMPTY = { name: "", phone: "", address: "", company: "", model: "", problem: "", website: "" };
const MAX_PROBLEM = 1000;

export default function RequestService() {
  const t = useT();
  const { settings: s } = useSettings();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState("idle"); // idle | loading | success | error
  const [serverError, setServerError] = useState("");
  const [home, setHome] = useState(false);
  const [types, setTypes] = useState([]); // one or more appliances (fridge + AC ...)
  const toggleType = (ty) => { setTypes((p) => (p.includes(ty) ? p.filter((x) => x !== ty) : [...p, ty])); setErrors((p) => ({ ...p, applianceType: undefined })); };
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };

  const waMessage = () => `Hello, I need a repair.\nName: ${f.name}\nPhone: ${f.phone}\nAddress: ${f.address || "-"}\nAppliance: ${types.join(" + ")}${home ? " (home service)" : ""}\nProblem: ${f.problem}`;

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = t("Please enter your name");
    if (!PHONE_RE.test(f.phone.trim())) e.phone = t("Enter a valid phone number (7–20 digits)");
    if (!types.length) e.applianceType = t("Select the appliance");
    if (!f.problem.trim()) e.problem = t("Describe the problem briefly");
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setState("loading"); setServerError("");
    try {
      await requestApi.create({ ...f, applianceType: types.join(" + "), problem: f.problem.trim().slice(0, MAX_PROBLEM), homeService: home });
      setState("success");
    } catch (err) {
      setServerError(err.message); setState("error");
    }
  };

  return (
    <>
      <PageHero eyebrow={t("Book a repair")} title={t("Tell us what’s wrong")} sub={t("Send the details and the shop team will contact you shortly.")} />
      <section className="relative -mt-8 pb-24">
        <div className="container-x grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-deep sm:p-10">
            <AnimatePresence mode="wait">
              {state === "success" ? (
                <motion.div key="ok" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-10 text-center" role="status">
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="grid h-24 w-24 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60">
                    <CheckCircle2 className="h-12 w-12 text-emerald-500" />
                  </motion.div>
                  <h2 className="mt-6 text-2xl font-extrabold text-ink-900">{t("Request received")}</h2>
                  <p className="mt-2 max-w-sm text-slate-500">{t("Thank you, {name}. We’ll call you on {phone} shortly.", { name: f.name.split(" ")[0], phone: "\u2066" + f.phone + "\u2069" })}</p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, waMessage())} target="_blank" rel="noreferrer" variant="glass" icon={MessageCircle}>{t("Also send this on WhatsApp")}</Button>}
                    <Button variant="ghost" onClick={() => { setF(EMPTY); setTypes([]); setHome(false); setState("idle"); }}>{t("Send another")}</Button>
                    <Button as={Link} to="/">{t("Back to home")}</Button>
                  </div>
                </motion.div>
              ) : (
                <motion.form key="form" onSubmit={submit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FloatField label={t("Your name")} value={f.name} onChange={set("name")} error={errors.name} autoComplete="name" maxLength={100} required />
                    <FloatField label={t("Phone number")} type="tel" value={f.phone} onChange={set("phone")} error={errors.phone} autoComplete="tel" inputMode="tel" required />
                  </div>
                  <FloatField label={t("Address / area (optional)")} value={f.address} onChange={set("address")} autoComplete="street-address" maxLength={300} />
                  <div>
                    <p className="mb-2 text-sm font-semibold text-ink-900">{t("Appliance")} <span className="text-red-500">*</span> <span className="font-normal text-slate-500">— {t("select one or more")}</span></p>
                    <div className={`flex flex-wrap gap-2 ${errors.applianceType ? "rounded-xl ring-2 ring-red-300 p-1" : ""}`} role="group" aria-label={t("Appliance")}>
                      {TYPES.map((ty) => { const on = types.includes(ty); return (
                        <button key={ty} type="button" aria-pressed={on} onClick={() => toggleType(ty)} className={`rounded-full border px-4 py-2 text-sm font-medium transition ${on ? "border-frost-500 bg-frost-50 text-frost-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{on ? "✓ " : ""}{t(ty)}</button>); })}
                    </div>
                    {errors.applianceType && <p className="mt-1.5 text-xs font-medium text-red-500" role="alert">{errors.applianceType}</p>}
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FloatField label={t("Brand (optional)")} value={f.company} onChange={set("company")} maxLength={60} />
                    <FloatField label={t("Model (optional)")} value={f.model} onChange={set("model")} maxLength={60} />
                  </div>
                  <FloatField as="textarea" label={t("What’s the problem?")} value={f.problem} onChange={set("problem")} error={errors.problem} maxLength={950} required />
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
                    <input type="checkbox" checked={home} onChange={(e) => setHome(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-frost-600 focus:ring-frost-500" />
                    <span><b className="text-ink-900">{t("I need home service (technician visits my address)")}</b>{home && <span className="mt-1 block text-xs text-slate-500">{t("Please add your address or area above so the technician can find you.")}</span>}</span>
                  </label>
                  {/* honeypot: hidden from people, bots fill it */}
                  <input type="text" name="website" value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
                  {state === "error" && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700" role="alert"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><div><p>{serverError}</p>
                      {s.whatsappNumber && <a className="mt-2 inline-flex items-center gap-1.5 font-semibold underline" target="_blank" rel="noreferrer"
                        href={waHref(s.whatsappNumber, waMessage())}><MessageCircle className="h-4 w-4" />{t("Send this request on WhatsApp instead")}</a>}</div></div>
                  )}
                  <Button type="submit" size="lg" loading={state === "loading"} icon={Send} className="w-full sm:w-auto">{t("Send request")}</Button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
          <aside className="space-y-5">
            <div className="rounded-3xl bg-ink-900 p-7 text-white shadow-deep">
              <h3 className="text-lg font-bold">{t("Prefer to talk?")}</h3>
              <p className="mt-1 text-sm text-white/60">{t("Call or WhatsApp the workshop directly.")}</p>
              {s.primaryPhone && <Button as="a" href={telHref(s.primaryPhone)} icon={Phone} className="mt-5 w-full"><span dir="ltr" className="num">{s.primaryPhone}</span></Button>}
              {s.whatsappNumber && <Button as="a" href={waHref(s.whatsappNumber, "Hello")} target="_blank" rel="noreferrer" variant="glass" icon={MessageCircle} className="mt-2.5 w-full">WhatsApp <span dir="ltr" className="num">{s.whatsappNumber}</span></Button>}
            </div>
            <ul className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-7 text-sm text-slate-600">
              <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />{t("No payment needed to book")}</li>
              <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />{t("30 years of repair experience")}</li>
              <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />{t("Home service available in Faisalabad")}</li>
            </ul>
          </aside>
        </div>
      </section>
    </>
  );
}
