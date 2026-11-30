import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Database, AlertTriangle, Rocket, Mail, CheckCircle2 } from "lucide-react";
import Button from "../../components/ui/Button";
import { Field } from "../../components/ui/Field";
import { Skeleton, ErrorState } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { systemApi } from "../../services/systemApi";
import { useSettings } from "../../context/SettingsContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

const LABELS = [["customers", "Customers"], ["appliances", "Appliances"], ["repairs", "Repairs / bills"], ["products", "Products"], ["requests", "Website requests"], ["services", "Services"], ["users", "Accounts"]];

export default function System() {
  const toast = useToast();
  const nav = useNavigate();
  const { setUser } = useAuth();
  const { reload: reloadSettings } = useSettings();
  const { data, loading, error, reload } = useAsync(() => systemApi.summary(), []);
  const [dl, setDl] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [f, setF] = useState({ shopName: "", accounts: "remove-all", keepServices: false, password: "", code: "", confirmText: "" });
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErr(""); };

  const backup = async () => {
    setDl(true);
    try {
      const d = await systemApi.backup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = `shop-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setDownloaded(true); toast.success("Backup downloaded");
    } catch (e) { toast.error(e.message); } finally { setDl(false); }
  };

  const sendCode = async () => {
    if (!f.password) return setErr("Enter your password first");
    setSending(true); setErr("");
    try { await systemApi.sendCode(f.password); setCodeSent(true); toast.success("Code emailed to you"); }
    catch (e) { setErr(e.message); } finally { setSending(false); }
  };

  const create = async () => {
    if (!codeSent) return setErr("First press “Send me the code”");
    if (!/^\d{6}$/.test(f.code)) return setErr("Enter the 6-digit code from your email");
    if (f.confirmText.trim() !== "NEW SYSTEM") return setErr("Type NEW SYSTEM exactly to confirm");
    setBusy(true); setErr("");
    try {
      const r = await systemApi.createNew({ password: f.password, code: f.code, confirmText: f.confirmText.trim(), accounts: f.accounts, keepServices: f.keepServices, shopName: f.shopName.trim() });
      toast.success("New system is ready");
      if (r.signedOut) { setUser(null); nav("/register", { replace: true }); }
      else { await reloadSettings(); reload(); setCodeSent(false); setF((p) => ({ ...p, password: "", code: "", confirmText: "" })); nav("/dashboard/settings"); }
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-16">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="mb-4 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-ink-900 text-frost-300"><Database className="h-5 w-5" /></div><div><h3 className="font-bold text-ink-900">Your data and backup</h3><p className="text-xs text-slate-500">Everything stored in this system right now.</p></div></div>
        {loading && !data ? <Skeleton className="h-20" /> : (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {LABELS.map(([k, l]) => <div key={k} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{l}</dt><dd className="font-display text-xl font-extrabold text-ink-900">{data?.[k] ?? 0}</dd></div>)}
          </dl>
        )}
        <Button className="mt-4" variant="subtle" icon={Download} loading={dl} onClick={backup}>Download full backup (.json)</Button>
        <p className="mt-2 text-xs text-slate-400">Customers, repairs, bills, products, services, settings and account names. Passwords are never included. Keep this file safe.</p>
      </section>

      <section className="rounded-2xl border-2 border-red-200 bg-white p-6 shadow-card">
        <div className="mb-4 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-red-600 text-white"><Rocket className="h-5 w-5" /></div><div><h3 className="font-bold text-ink-900">Create new system</h3><p className="text-xs text-slate-500">Use this when you want to hand or sell this software to someone else.</p></div></div>
        <div className="mb-5 flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p><b>This erases everything</b> — customers, appliances, repairs and bills, products and their pictures, website requests and your shop details (the bill number starts again at 1). It cannot be undone. Download the backup above first.</p></div>

        <ol className="space-y-5 text-sm">
          <li><p className="mb-2 font-semibold text-ink-900">1. Choose what stays</p>
            <div className="space-y-2">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3"><input type="radio" name="acc" className="mt-1 accent-red-600" checked={f.accounts === "remove-all"} onChange={() => setF((p) => ({ ...p, accounts: "remove-all" }))} /><span><b>Remove all accounts (best for selling)</b><span className="block text-xs text-slate-500">You are signed out. The new owner opens the website, creates an account, and becomes the admin.</span></span></label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3"><input type="radio" name="acc" className="mt-1 accent-red-600" checked={f.accounts === "keep-me"} onChange={() => setF((p) => ({ ...p, accounts: "keep-me" }))} /><span><b>Keep only my admin account</b><span className="block text-xs text-slate-500">Staff accounts are removed. You stay signed in and set the system up yourself.</span></span></label>
              <label className="flex cursor-pointer items-center gap-2.5 px-1 pt-1"><input type="checkbox" className="accent-red-600" checked={f.keepServices} onChange={(e) => setF((p) => ({ ...p, keepServices: e.target.checked }))} />Keep my services list (names and prices)</label>
            </div>
            <Field className="mt-3" label="New shop name (optional)" value={f.shopName} onChange={set("shopName")} maxLength={80} hint="The new owner can change this later in Shop settings." />
          </li>
          <li><p className="mb-2 font-semibold text-ink-900">2. Confirm it is you</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Your password" type="password" autoComplete="current-password" value={f.password} onChange={set("password")} />
              <div className="flex items-end"><Button variant="subtle" icon={Mail} loading={sending} onClick={sendCode} className="w-full">{codeSent ? "Send the code again" : "Send me the code"}</Button></div>
              <Field label="6-digit code from your email" inputMode="numeric" maxLength={6} value={f.code} onChange={(e) => { setF((p) => ({ ...p, code: e.target.value.replace(/\D/g, "").slice(0, 6) })); setErr(""); }} disabled={!codeSent} hint={codeSent ? "Check your inbox (and spam)." : "Press “Send me the code” first."} />
              <Field label="Type NEW SYSTEM to confirm" value={f.confirmText} onChange={set("confirmText")} placeholder="NEW SYSTEM" autoComplete="off" />
            </div>
          </li>
        </ol>
        {err && <p className="mt-4 text-sm font-medium text-red-600" role="alert">{err}</p>}
        {!downloaded && <p className="mt-4 flex items-center gap-1.5 text-xs text-amber-700"><AlertTriangle className="h-3.5 w-3.5" />You have not downloaded a backup in this session.</p>}
        {downloaded && <p className="mt-4 flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />Backup downloaded.</p>}
        <Button className="mt-3 !bg-red-600 hover:!bg-red-700" icon={Rocket} loading={busy} onClick={create}>Erase everything and create new system</Button>
      </section>
    </div>
  );
}
