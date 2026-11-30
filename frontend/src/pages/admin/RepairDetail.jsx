import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Phone, Calendar, ShieldCheck, Trash2, Save, Wallet, Package, Link2, FileText, Check, X } from "lucide-react";
import { useAsync } from "../../hooks/useAsync";
import { repairApi } from "../../services/repairApi";
import { teamApi } from "../../services/teamApi";
import { serviceApi } from "../../services/serviceApi";
import { applianceApi } from "../../services/applianceApi";
import { Skeleton, ErrorState } from "../../components/ui/States";
import { Badge, StatusBadge, WarrantyBadge } from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import LineItemsEditor, { itemsFromRepair, itemsToPayload } from "../../components/admin/LineItemsEditor";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { STATUS, STATUS_KEYS, money, fmtDate, telHref, warrantyState, warrantyLength, toInputDate, today, jobAppliances, applianceTitle } from "../../lib/format";

const Row = ({ label, children }) => <div className="flex items-start justify-between gap-4 py-2.5 text-sm"><span className="text-slate-500">{label}</span><span className="text-right font-medium text-ink-900">{children}</span></div>;
const Card = ({ title, icon: Icon, children, className = "" }) => (
  <section className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-card ${className}`}>
    <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-900">{Icon && <Icon className="h-4 w-4 text-frost-600" />}{title}</h3>{children}
  </section>
);

export default function RepairDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const { data: r, loading, error, reload } = useAsync(() => repairApi.get(id), [id]);
  const [busy, setBusy] = useState("");
  const [payAmt, setPayAmt] = useState("");
  const [payDate, setPayDate] = useState(today());
  const [payNote, setPayNote] = useState("");
  const [months, setMonths] = useState("");
  const [days, setDays] = useState("");
  const [terms, setTerms] = useState("");
  const [date, setDate] = useState("");
  const [svcOpen, setSvcOpen] = useState(false);
  const [allSvc, setAllSvc] = useState([]);
  const [lines, setLines] = useState([]);
  const [lineErr, setLineErr] = useState("");
  const [claimOpen, setClaimOpen] = useState(false);
  const [appOpen, setAppOpen] = useState(false);
  const [custApps, setCustApps] = useState([]);
  const [appPick, setAppPick] = useState([]);
  const [del, setDel] = useState(false);
  const [staff, setStaff] = useState([]);
  useEffect(() => { teamApi.assignable().then(setStaff).catch(() => {}); }, []);

  useEffect(() => { if (r) { setMonths(String(r.warrantyMonths ?? 0)); setDays(String(r.warrantyDays ?? 0)); setTerms(r.warrantyTerms || ""); setDate(toInputDate(r.repairDate)); } }, [r]);

  const update = async (body, key, msg) => {
    setBusy(key);
    try { await repairApi.update(id, body); toast.success(msg); await reload(); return true; }
    catch (e) { toast.error(e.message); return false; } finally { setBusy(""); }
  };

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !r) return <div className="space-y-4"><Skeleton className="h-40" /><div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-64 lg:col-span-2" /><Skeleton className="h-64" /></div></div>;
  if (!r) return null;

  const completed = r.status === "completed";
  const w = warrantyState(r);
  const openServices = async () => {
    try { setAllSvc(await serviceApi.listManage()); setLines(itemsFromRepair(r.serviceItems)); setLineErr(""); setSvcOpen(true); }
    catch (e) { toast.error(e.message); }
  };
  const saveServices = async () => {
    const li = itemsToPayload(lines);
    if (li.error) return setLineErr(li.error);
    if (await update({ items: li.payload }, "svc", "Bill items saved")) setSvcOpen(false);
  };
  const apps = jobAppliances(r);
  const appName = (id) => apps.find((a) => String(a._id) === String(id?._id ?? id))?.applianceName;
  const openApps = async () => {
    try { const d = await applianceApi.list({ owner: r.customer._id, limit: 100 }); setCustApps(d.items); setAppPick(apps.map((a) => a._id)); setAppOpen(true); }
    catch (e) { toast.error(e.message); }
  };
  const saveApps = async () => {
    if (!appPick.length) return toast.error("Keep at least one appliance");
    const ordered = [...apps.map((a) => a._id).filter((id) => appPick.includes(id)), ...appPick.filter((id) => !apps.some((a) => a._id === id))];
    if (await update({ appliances: ordered }, "apps", "Appliances updated")) setAppOpen(false);
  };
  const remove = async () => { setBusy("del"); try { await repairApi.remove(id); toast.success("Repair deleted"); nav("/dashboard/repairs"); } catch (e) { toast.error(e.message); setDel(false); } finally { setBusy(""); } };

  return (
    <div className="space-y-6">
      <Link to="/dashboard/repairs" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Repairs</Link>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 to-ink-700 p-6 text-white shadow-deep sm:p-8">
        <div className="grid-lines absolute inset-0 opacity-40" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap gap-2"><StatusBadge status={r.status} />{r.isWarrantyClaim && <Badge tone="amber"><ShieldCheck className="h-3.5 w-3.5" />Warranty claim</Badge>}</div>
            <h2 className="text-2xl font-extrabold">{apps.map((a) => a.applianceName).join(" + ") || r.appliance?.applianceName}</h2>
            <p className="mt-1 text-white/65">{apps.map((a) => [a.applianceCompany, a.applianceModel].filter((x) => x && x !== "Unknown").join(" ")).filter(Boolean).join("  |  ")}</p>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/65"><span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4" />Service date {fmtDate(r.repairDate)}</span>{completed && <span>Completed {fmtDate(r.completedAt)}</span>}</p>
            <Link to={`/dashboard/repairs/${r._id}/bill`} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-ink-900 shadow-card transition hover:bg-frost-50"><FileText className="h-4 w-4 text-frost-600" />Bill {r.billNo ? `No. ${r.billNo}` : "/ Invoice"} — edit, print or send</Link>
          </div>
          <div className="text-right"><p className="text-sm text-white/55">Total</p><p className="font-display text-4xl font-extrabold">{r.isWarrantyClaim && r.claimFree !== false ? "FREE" : money(r.totalPayment)}</p><p className="text-sm text-white/60">{r.isWarrantyClaim && r.claimFree !== false ? `Warranty claim · work value ${money(r.itemsTotal)}` : r.balanceDue > 0 ? `${money(r.balanceDue)} due` : r.totalPayment > 0 ? "Fully paid" : "No charge"}</p></div>
        </div>
      </div>

      <Card title="Status">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Change status">
          {STATUS_KEYS.map((k) => (
            <Button key={k} size="sm" variant={r.status === k ? "dark" : "ghost"} disabled={r.status === k} loading={busy === `s-${k}`}
              onClick={() => update({ status: k }, `s-${k}`, `Marked ${STATUS[k].label.toLowerCase()}`)}>{STATUS[k].label}</Button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Completing a repair starts its warranty. Re-opening it clears the warranty dates.</p>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <div><label className="label" htmlFor="tech">Technician</label>
            <select id="tech" className="input" value={r.assignedTo?._id || ""} disabled={busy === "tech"} onChange={(e) => update({ assignedTo: e.target.value }, "tech", e.target.value ? "Job assigned" : "Assignment removed")}>
              <option value="">Not assigned</option>{staff.map((u) => <option key={u._id} value={u._id}>{u.fullname}</option>)}
            </select></div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <div><label className="label" htmlFor="svcdate">Service date</label><input id="svcdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <Button variant="dark" icon={Save} loading={busy === "date"} disabled={!date || date === toInputDate(r.repairDate)} onClick={() => update({ repairDate: date }, "date", "Service date saved")}>Save date</Button>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Complaint"><p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{r.complaint}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              {apps.map((a) => <Badge key={a._id} tone="blue">{applianceTitle(a)}</Badge>)}
              <button type="button" onClick={openApps} className="text-xs font-semibold text-frost-600 hover:underline">{apps.length > 1 ? "Change appliances" : "+ Add another appliance (fridge + AC …)"}</button>
            </div>
          </Card>
          <Card title="Work done & amount charged" icon={Package}>
            {r.serviceItems.length === 0 ? <p className="text-sm text-slate-500">Nothing added yet — add what you repaired and the amount.</p> : (
              <ul className="divide-y divide-slate-100">{r.serviceItems.map((i, n) => (
                <li key={n} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">{apps.length > 1 && appName(i.appliance) && <span className="mr-2 rounded-md bg-frost-50 px-1.5 py-0.5 text-[11px] font-bold text-frost-700">{appName(i.appliance)}</span>}{i.serviceType}{Number(i.qty) !== 1 && <span className="ml-1 text-xs text-slate-400">({i.qty} × {money(i.rate)})</span>}{((r.warrantyMonths || 0) + (r.warrantyDays || 0)) > 0 && <span className={`ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${i.warrantyCovered !== false ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{i.warrantyCovered !== false ? <><Check className="h-3 w-3" />Warranty</> : <><X className="h-3 w-3" />No warranty</>}</span>}</span>
                  <b className="shrink-0">{money(i.price)}</b>
                </li>))}</ul>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3"><span className="font-semibold">Total</span><b className="font-display text-xl">{money(r.totalPayment)}</b></div>
            <Button size="sm" variant="subtle" className="mt-4" onClick={openServices}>Edit items &amp; amounts</Button>
            <p className="mt-2 text-xs text-slate-400">Type the amount you really charged — rates can differ from customer to customer.</p>
          </Card>
          {r.claims?.length > 0 && (
            <Card title="Warranty claims on this repair" icon={Link2}>
              <ul className="divide-y divide-slate-100">{r.claims.map((c) => <li key={c._id}><Link to={`/dashboard/repairs/${c._id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-slate-50"><div className="min-w-0"><p className="truncate font-medium">{c.warrantyClaimReason || c.complaint}</p><p className="text-xs text-slate-500">{fmtDate(c.repairDate)}</p></div><StatusBadge status={c.status} /></Link></li>)}</ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            <p className="font-bold text-ink-900">{r.customer?.customerName}</p>
            <a href={telHref(r.customer?.customerPhone_no)} className="mt-1 inline-flex items-center gap-1.5 text-sm text-frost-600"><Phone className="h-4 w-4" />{r.customer?.customerPhone_no}</a>
            {r.customer?.customerAddress && <p className="mt-2 text-sm text-slate-500">{r.customer.customerAddress}</p>}
            <Link to={`/dashboard/customers/${r.customer?._id}`} className="mt-3 inline-block text-sm font-semibold text-frost-600 hover:underline">View customer →</Link>
          </Card>

          <Card title="Payment" icon={Wallet}>
            {r.isWarrantyClaim && r.claimFree !== false && <p className="mb-2 rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">Free warranty repair — no money to take.</p>}
            <Row label="Total">{money(r.totalPayment)}</Row><Row label="Paid">{money(r.amountPaid)}</Row><Row label="Balance"><span className={r.balanceDue > 0 ? "text-red-600" : "text-emerald-600"}>{money(r.balanceDue)}</span></Row>
            {(r.payments || []).length > 0 && (
              <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/60 text-sm">
                {r.payments.map((p) => (
                  <li key={p._id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0"><b className="tabular-nums">{money(p.amount)}</b><span className="block truncate text-xs text-slate-500">{fmtDate(p.date)}{p.note ? ` · ${p.note}` : ""}</span></span>
                    <button type="button" aria-label="Remove this payment" disabled={busy === `rp-${p._id}`} onClick={() => update({ removePayment: p._id }, `rp-${p._id}`, "Payment removed")} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </li>))}
              </ul>
            )}
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Add payment</p>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min="0" step="0.01" value={payAmt} onFocus={(e) => e.target.select()} onChange={(e) => setPayAmt(e.target.value)} placeholder={r.balanceDue > 0 ? `up to ${r.balanceDue}` : "Amount"} aria-label="Payment amount" className="input" />
                <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} aria-label="Payment date" className="input" />
              </div>
              <input value={payNote} maxLength={120} onChange={(e) => setPayNote(e.target.value)} placeholder="Note (e.g. cash, Easypaisa, advance)" aria-label="Payment note" className="input" />
              <div className="flex gap-2">
                <Button className="flex-1" variant="dark" icon={Save} loading={busy === "pay"} onClick={async () => {
                  const n = Number(payAmt);
                  if (!(n > 0)) return toast.error("Enter the amount received");
                  if (await update({ addPayment: { amount: n, date: payDate || undefined, note: payNote.trim() } }, "pay", "Payment added")) { setPayAmt(""); setPayNote(""); }
                }}>Add payment</Button>
                {r.balanceDue > 0 && <Button variant="ghost" onClick={() => setPayAmt(String(r.balanceDue))}>Full balance</Button>}
              </div>
            </div>
          </Card>

          <Card title="Warranty" icon={ShieldCheck}>
            <div className="mb-2"><WarrantyBadge repair={r} /></div>
            <Row label="Duration">{warrantyLength(r)}</Row>
            <Row label="Starts">{w.key === "active" || w.key === "expired" ? fmtDate(r.completedAt) : "When completed"}</Row>
            <Row label="Expires">{w.key === "active" || w.key === "expired" ? fmtDate(r.warrantyEndDate) : ((r.warrantyMonths || 0) + (r.warrantyDays || 0)) ? "Set on completion" : "—"}</Row>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="wm">Months</label><input id="wm" type="number" min="0" max="60" value={months} onChange={(e) => setMonths(e.target.value)} className="input" /></div>
              <div><label className="label" htmlFor="wd">Extra days</label><input id="wd" type="number" min="0" max="3650" value={days} onChange={(e) => setDays(e.target.value)} className="input" /></div>
            </div>
            <label className="label mt-3" htmlFor="wt">Conditions (printed on bill)</label>
            <textarea id="wt" className="input min-h-[96px]" value={terms} maxLength={800} onChange={(e) => setTerms(e.target.value)} />
            <Button className="mt-3 w-full" variant="dark" loading={busy === "wm"} onClick={() => update({ warrantyMonths: Number(months || 0), warrantyDays: Number(days || 0), warrantyTerms: terms }, "wm", "Warranty updated")}>Save warranty</Button>
            <p className="mt-2 text-xs text-slate-400">Tick which lines are covered under “Edit items &amp; amounts”. The warranty expires on its own on the end date.</p>
            <div className="mt-4 border-t border-slate-100 pt-4">
              {r.isWarrantyClaim ? (<>
                <Badge tone="amber"><ShieldCheck className="h-3.5 w-3.5" />Warranty claim</Badge>
                <p className="mt-2 text-sm text-slate-600">{r.warrantyClaimReason}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone={r.claimFree !== false ? "green" : "amber"}>{r.claimFree !== false ? "Done FREE — no money taken" : "Charged"}</Badge><Button size="sm" variant="ghost" loading={busy === "cf"} onClick={() => update({ claimFree: r.claimFree === false }, "cf", r.claimFree === false ? "Marked free of charge" : "Marked as charged")}>{r.claimFree !== false ? "Charge for this job" : "Make it free"}</Button></div>
                {r.originalRepair && <Link to={`/dashboard/repairs/${r.originalRepair._id}`} className="mt-2 inline-block text-sm font-semibold text-frost-600 hover:underline">Original repair · {fmtDate(r.originalRepair.repairDate)} →</Link>}
                <Button size="sm" variant="ghost" className="mt-3" loading={busy === "unclaim"} onClick={() => update({ isWarrantyClaim: false }, "unclaim", "Claim removed")}>Remove claim flag</Button>
              </>) : <Button size="sm" variant="subtle" icon={ShieldCheck} onClick={() => setClaimOpen(true)}>Mark as warranty claim</Button>}
            </div>
          </Card>

          {isAdmin && <Button variant="ghost" icon={Trash2} className="w-full !text-red-600 hover:!bg-red-50" onClick={() => setDel(true)}>Delete repair</Button>}
        </div>
      </div>

      <Modal open={svcOpen} onClose={() => setSvcOpen(false)} title="Items & amounts" size="lg" description="Type the work done and the amount for this customer. Tick “Under warranty” for the lines the warranty covers."
        footer={<><Button variant="ghost" onClick={() => setSvcOpen(false)}>Cancel</Button><Button loading={busy === "svc"} onClick={saveServices}>Save</Button></>}>
        <LineItemsEditor items={lines} onChange={(l) => { setLines(l); setLineErr(""); }} catalog={allSvc} appliances={apps} error={lineErr} />
      </Modal>
      <Modal open={appOpen} onClose={() => setAppOpen(false)} title="Appliances in this repair" size="sm" description="Tick every appliance that came in with this job. Add new ones from the customer page."
        footer={<><Button variant="ghost" onClick={() => setAppOpen(false)}>Cancel</Button><Button loading={busy === "apps"} onClick={saveApps}>Save</Button></>}>
        <div className="space-y-2">
          {custApps.map((a) => (
            <label key={a._id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-sm ${appPick.includes(a._id) ? "border-frost-500 bg-frost-50" : "border-slate-200"}`}>
              <input type="checkbox" className="h-4 w-4 accent-frost-500" checked={appPick.includes(a._id)} onChange={() => setAppPick((p) => (p.includes(a._id) ? p.filter((x) => x !== a._id) : [...p, a._id]))} />
              <span className="min-w-0 truncate"><b>{a.applianceName}</b> <span className="text-xs text-slate-500">{applianceTitle({ ...a, applianceName: "" })}</span></span>
            </label>))}
          {custApps.length === 0 && <p className="text-sm text-slate-500">No appliances found for this customer.</p>}
        </div>
      </Modal>
      <ClaimModal open={claimOpen} onClose={() => setClaimOpen(false)} repair={r} onSubmit={async (body) => { if (await update(body, "claim", "Marked as warranty claim")) setClaimOpen(false); }} busy={busy === "claim"} />
      <ConfirmDialog open={del} onClose={() => setDel(false)} onConfirm={remove} loading={busy === "del"} title="Delete repair?" message="This permanently removes the repair record and affects revenue totals." />
    </div>
  );
}

function ClaimModal({ open, onClose, repair, onSubmit, busy }) {
  const [candidates, setCandidates] = useState(null);
  const [orig, setOrig] = useState("");
  const [reason, setReason] = useState("");
  const [free, setFree] = useState(true);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    setOrig(""); setReason(""); setFree(true); setErr(""); setCandidates(null);
    repairApi.warrantyCandidates(repair.appliance._id).then((l) => setCandidates(l.filter((c) => c._id !== repair._id))).catch(() => setCandidates([]));
  }, [open]); // eslint-disable-line
  const go = () => { if (!orig) return setErr("Select the original repair"); if (!reason.trim()) return setErr("Enter the reason for the claim"); onSubmit({ isWarrantyClaim: true, originalRepair: orig, warrantyClaimReason: reason.trim(), claimFree: free }); };
  return (
    <Modal open={open} onClose={onClose} title="Warranty claim" size="sm" description="Link this job to the earlier repair that’s still under warranty."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={go}>Confirm claim</Button></>}>
      <div className="space-y-4">
        {candidates === null ? <Skeleton className="h-20" /> : candidates.length === 0 ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">No completed repair with active warranty exists for this appliance, so a claim can’t be recorded.</p> : (
          <div><span className="label">Original repair</span><div className="space-y-2">{candidates.map((c) => (
            <button key={c._id} type="button" onClick={() => { setOrig(c._id); setErr(""); }} aria-pressed={orig === c._id} className={`w-full rounded-xl border p-3 text-left text-sm transition ${orig === c._id ? "border-frost-500 bg-frost-50" : "border-slate-200 hover:border-slate-300"}`}>
              <b className="block truncate text-ink-900">{c.complaint}</b><span className="text-xs text-slate-500">Completed {fmtDate(c.completedAt)} · warranty until {fmtDate(c.warrantyEndDate)}</span></button>))}</div></div>
        )}
        <Field label="Reason" as="textarea" value={reason} onChange={(e) => { setReason(e.target.value); setErr(""); }} maxLength={500} placeholder="What went wrong after the original repair?" />
        <div>
          <span className="label">Was any money taken?</span>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={free} onClick={() => setFree(true)} className={`rounded-xl border p-3 text-left text-sm font-semibold ${free ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600"}`}>Free of charge<span className="block text-xs font-normal">Nothing taken — written on the bill</span></button>
            <button type="button" aria-pressed={!free} onClick={() => setFree(false)} className={`rounded-xl border p-3 text-left text-sm font-semibold ${!free ? "border-amber-500 bg-amber-50 text-amber-800" : "border-slate-200 text-slate-600"}`}>Charged<span className="block text-xs font-normal">Some money taken for parts etc.</span></button>
          </div>
        </div>
        {err && <p className="text-xs font-medium text-red-600" role="alert">{err}</p>}
      </div>
    </Modal>
  );
}
