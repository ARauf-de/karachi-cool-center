import { useEffect, useRef, useState } from "react";
import { Building2, Home, Receipt, Bell, Phone, Clock, Share2, MapPin, ImageIcon, Upload, Trash2, Save, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import { Skeleton, ErrorState } from "../../components/ui/States";
import { settingsApi } from "../../services/settingsApi";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { assetUrl } from "../../lib/http";

const TEXT_KEYS = ["shopName", "ownerName", "tagline", "description", "address", "primaryPhone", "secondaryPhone", "whatsappNumber", "whatsappNumber2", "email", "businessHours", "facebookUrl", "instagramUrl", "googleMapsUrl", "city", "currency", "billServicesLine", "billFooterNote", "notifyEmail", "heroBadge", "heroLine1", "heroHighlight", "heroLine2", "heroSubtitle", "billPaper"];
const NUM_KEYS = ["experienceYears", "nextBillNo"];
const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /^https?:\/\/[^\s]+$/i;
const MAX_BYTES = 4 * 1024 * 1024;

const Section = ({ icon: Icon, title, desc, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
    <div className="mb-5 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-ink-900 text-frost-300"><Icon className="h-5 w-5" /></div><div><h3 className="font-bold text-ink-900">{title}</h3>{desc && <p className="text-xs text-slate-500">{desc}</p>}</div></div>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </section>
);

export default function SettingsPage() {
  const { settings, status, reload, setSettings } = useSettings();
  const toast = useToast();
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [removeLogo, setRemoveLogo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const input = useRef(null);

  useEffect(() => { if (status === "ready") setF(Object.fromEntries([...TEXT_KEYS, ...NUM_KEYS].map((k) => [k, settings[k] ?? ""]).map(([k, v]) => [k, String(v)]))); }, [status]); // eslint-disable-line
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  if (status === "error") return <ErrorState message="Could not load shop settings." onRetry={reload} />;
  if (!f) return <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-48" /></div>;

  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); setSaved(false); };
  const onFile = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return toast.error("Only JPG, PNG or WebP images are allowed");
    if (file.size > MAX_BYTES) return toast.error("Image is too large (max 4 MB)");
    setFile(file); setRemoveLogo(false); setPreview(URL.createObjectURL(file)); setSaved(false);
  };

  const save = async () => {
    const v = {};
    if (!f.shopName.trim()) v.shopName = "Shop name can’t be empty";
    ["primaryPhone", "secondaryPhone", "whatsappNumber", "whatsappNumber2"].forEach((k) => { if (f[k].trim() && !PHONE_RE.test(f[k].trim())) v[k] = "Enter a valid number"; });
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) v.email = "Enter a valid email";
    if (f.notifyEmail.trim() && !EMAIL_RE.test(f.notifyEmail.trim())) v.notifyEmail = "Enter a valid email";
    if (String(f.experienceYears).trim() !== "" && !(Number.isInteger(Number(f.experienceYears)) && Number(f.experienceYears) >= 0 && Number(f.experienceYears) <= 100)) v.experienceYears = "Whole number, 0–100";
    if (String(f.nextBillNo).trim() !== "" && !(Number.isInteger(Number(f.nextBillNo)) && Number(f.nextBillNo) >= 1)) v.nextBillNo = "Whole number, 1 or more";
    ["facebookUrl", "instagramUrl", "googleMapsUrl"].forEach((k) => { if (f[k].trim() && !URL_RE.test(f[k].trim())) v[k] = "Must start with http:// or https://"; });
    setErrors(v); if (Object.keys(v).length) { toast.error("Please fix the highlighted fields"); return; }
    const fd = new FormData();
    TEXT_KEYS.forEach((k) => fd.append(k, f[k].trim()));
    NUM_KEYS.forEach((k) => { if (String(f[k]).trim() !== "") fd.append(k, String(f[k]).trim()); });
    if (file) fd.append("logo", file); else if (removeLogo) fd.append("removeLogo", "true");
    setBusy(true);
    try {
      const res = await settingsApi.update(fd);
      setSettings((s) => ({ ...s, ...res })); // the whole public site updates immediately
      setFile(null); setPreview(""); setRemoveLogo(false); setSaved(true);
      toast.success("Shop settings saved");
      setTimeout(() => setSaved(false), 3500);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  const logo = removeLogo ? "" : preview || assetUrl(settings.logoUrl);
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <Section icon={Building2} title="Business information" desc="Shown in the navbar, hero, footer and About page.">
        <Field label="Shop name" required value={f.shopName} onChange={set("shopName")} error={errors.shopName} maxLength={80} />
        <Field label="Owner name (printed on bills)" value={f.ownerName} onChange={set("ownerName")} maxLength={80} />
        <Field label="City" value={f.city} onChange={set("city")} maxLength={60} hint="Shown on the website and footer" />
        <Field label="Years of experience" type="number" min="0" max="100" value={f.experienceYears} onChange={set("experienceYears")} error={errors.experienceYears} hint="0 hides it on the website" />
        <Field label="Tagline" value={f.tagline} onChange={set("tagline")} maxLength={140} />
        <Field label="Description" as="textarea" className="sm:col-span-2" value={f.description} onChange={set("description")} maxLength={1000} hint={`${f.description.length}/1000`} />
      </Section>
      <Section icon={Home} title="Home page — top heading" desc="The big text at the top of the website. Leave a box empty to keep the automatic wording.">
        <Field label="Small badge (top)" className="sm:col-span-2" value={f.heroBadge} onChange={set("heroBadge")} maxLength={100} placeholder="30 YEARS OF EXPERIENCE · FAISALABAD" hint="Empty = made automatically from Years of experience + City." />
        <Field label="Heading — first part" value={f.heroLine1} onChange={set("heroLine1")} maxLength={100} placeholder="Fridge, AC &" />
        <Field label="Heading — coloured (blue) words" value={f.heroHighlight} onChange={set("heroHighlight")} maxLength={60} placeholder="Cooling Repair" />
        <Field label="Heading — last part" className="sm:col-span-2" value={f.heroLine2} onChange={set("heroLine2")} maxLength={100} placeholder="in Faisalabad" />
        <Field label="Text under the heading" as="textarea" className="sm:col-span-2" value={f.heroSubtitle} onChange={set("heroSubtitle")} maxLength={400} placeholder="Fridge, split & floor-standing AC, deep freezer, water dispenser and water cooler — repaired, and used ACs bought & sold." hint="Typed text is shown exactly as you write it (in every language)." />
        <div className="rounded-xl border border-slate-200 bg-ink-950 p-4 text-white sm:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-frost-300">Preview</p>
          <p className="mt-2 text-2xl font-extrabold leading-tight">{f.heroLine1 || "Fridge, AC &"} <span className="text-frost-300">{f.heroHighlight || "Cooling Repair"}</span> {f.heroLine2 || (f.city ? `in ${f.city}` : "")}</p>
          <p className="mt-2 text-sm text-white/60">{f.heroSubtitle || "Fridge, split & floor-standing AC, deep freezer, water dispenser and water cooler — repaired, and used ACs bought & sold."}</p>
        </div>
      </Section>
      <Section icon={Receipt} title="Bill / invoice" desc="Printed on every bill, like the paper bill pad.">
        <Field label="Services line under the shop name" as="textarea" className="sm:col-span-2" value={f.billServicesLine} onChange={set("billServicesLine")} maxLength={300} hint="e.g. Window AC, Split Unit, Refrigerator, Deep Freezer, Water Dispenser… (the small boxed text on the pad)" />
        <Field as="select" label="Bill paper size" value={f.billPaper || "a5"} onChange={set("billPaper")} hint="Printing uses this size. A5 is the normal bill-book page; you can also change it on the bill page.">
          <option value="a5">A5 — normal bill book (148 × 210 mm)</option>
          <option value="a4">A4 (210 × 297 mm)</option>
          <option value="a5-landscape">A5 landscape (210 × 148 mm)</option>
          <option value="half-letter">Half letter (5.5 × 8.5 in)</option>
        </Field>
        <Field label="Bill footer note" value={f.billFooterNote} onChange={set("billFooterNote")} maxLength={200} />
        <Field label="Currency" value={f.currency} onChange={set("currency")} maxLength={10} hint="e.g. PKR, Rs, USD" />
        <Field label="Next bill number" type="number" min="1" value={f.nextBillNo} onChange={set("nextBillNo")} error={errors.nextBillNo} hint="Set this to the next number of your paper bill book (e.g. 308) so the numbers continue." />
      </Section>
      <Section icon={Bell} title="New-request alerts" desc="Who gets an email when a customer submits a request on the website.">
        <Field label="Alert email" type="email" value={f.notifyEmail} onChange={set("notifyEmail")} error={errors.notifyEmail} hint="Empty = the shop email above. WhatsApp alerts need the CallMeBot keys in the server .env (see README)." />
      </Section>
      <Section icon={Phone} title="Contact information" desc="Powers the Call Now, WhatsApp and Contact page buttons.">
        <Field label="Primary phone" type="tel" value={f.primaryPhone} onChange={set("primaryPhone")} error={errors.primaryPhone} />
        <Field label="Secondary phone" type="tel" value={f.secondaryPhone} onChange={set("secondaryPhone")} error={errors.secondaryPhone} />
        <Field label="WhatsApp number" type="tel" value={f.whatsappNumber} onChange={set("whatsappNumber")} error={errors.whatsappNumber} hint="Include the country code, e.g. +92…" />
        <Field label="Second WhatsApp number" type="tel" value={f.whatsappNumber2} onChange={set("whatsappNumber2")} error={errors.whatsappNumber2} hint="Optional — shown next to the first WhatsApp number." />
        <Field label="Email" type="email" value={f.email} onChange={set("email")} error={errors.email} />
        <Field label="Address" as="textarea" className="sm:col-span-2" value={f.address} onChange={set("address")} maxLength={300} />
      </Section>
      <Section icon={Clock} title="Business hours"><Field label="Hours" as="textarea" className="sm:col-span-2" value={f.businessHours} onChange={set("businessHours")} maxLength={300} hint="Line breaks are kept. e.g. Mon–Sat 9am–8pm" /></Section>
      <Section icon={Share2} title="Social links">
        <Field label="Facebook URL" type="url" value={f.facebookUrl} onChange={set("facebookUrl")} error={errors.facebookUrl} placeholder="https://facebook.com/…" />
        <Field label="Instagram URL" type="url" value={f.instagramUrl} onChange={set("instagramUrl")} error={errors.instagramUrl} placeholder="https://instagram.com/…" />
      </Section>
      <Section icon={MapPin} title="Google Maps"><Field label="Maps link" type="url" className="sm:col-span-2" value={f.googleMapsUrl} onChange={set("googleMapsUrl")} error={errors.googleMapsUrl} placeholder="https://maps.google.com/…" hint="Used for “Open in Maps” on Contact, About and the footer." /></Section>
      <Section icon={ImageIcon} title="Logo" desc="JPG, PNG or WebP · max 4 MB · stored on Cloudinary">
        <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
          <div className="grid h-28 w-28 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
            {logo ? <img src={logo} alt="Logo preview" className="h-full w-full object-contain p-2" /> : <ImageIcon className="h-8 w-8 text-slate-300" />}
          </div>
          <div className="space-y-2">
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="sr-only" aria-label="Upload logo" />
            <div className="flex flex-wrap gap-2">
              <Button variant="subtle" icon={Upload} onClick={() => input.current?.click()}>{logo ? "Replace" : "Upload logo"}</Button>
              {(settings.logoUrl || file) && !removeLogo && <Button variant="ghost" icon={Trash2} onClick={() => { if (file) { setFile(null); setPreview(""); } else setRemoveLogo(true); setSaved(false); }}>{file ? "Discard" : "Remove"}</Button>}
            </div>
            {file && <p className="text-xs text-slate-500">{file.name} · uploads when you save</p>}
            {removeLogo && <p className="text-xs text-amber-600">Logo will be removed when you save.</p>}
          </div>
        </div>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-xl lg:left-64">
        <div className="mx-auto flex max-w-4xl items-center justify-end gap-3">
          <AnimatePresence>{saved && <motion.span initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600"><CheckCircle2 className="h-4 w-4" />Saved</motion.span>}</AnimatePresence>
          <Button icon={Save} loading={busy} onClick={save}>Save settings</Button>
        </div>
      </div>
    </div>
  );
}
