import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, ClipboardList, ShieldCheck, Phone, Wallet, MessageCircle, Download } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import DataTable from "../../components/admin/DataTable";
import CustomerPicker from "../../components/admin/CustomerPicker";
import Modal from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import Pagination from "../../components/ui/Pagination";
import { Badge, StatusBadge } from "../../components/ui/Badge";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync, useDebounced } from "../../hooks/useAsync";
import { repairApi } from "../../services/repairApi";
import { teamApi } from "../../services/teamApi";
import { applianceApi } from "../../services/applianceApi";
import { customerApi } from "../../services/customerApi";
import { serviceApi } from "../../services/serviceApi";
import { useToast } from "../../context/ToastContext";
import { STATUS, STATUS_KEYS, money, fmtDate, today, applianceNames } from "../../lib/format";
import LineItemsEditor, { itemsToPayload, itemsTotal } from "../../components/admin/LineItemsEditor";
import { DEFAULT_WARRANTY_TERMS } from "../../data/shop";
import { useSettings } from "../../context/SettingsContext";
import { downloadCsv, fetchAll } from "../../lib/csv";
import { dueLink } from "../../lib/remind";

const BLANK = () => ({ complaint: "", warrantyOn: false, warrantyMonths: "3", warrantyDays: "0", amountPaid: "", repairDate: today(), warrantyTerms: DEFAULT_WARRANTY_TERMS });
const APPLIANCE_NAMES = ["Window AC", "Split AC", "Pack Unit", "Refrigerator", "Deep Freezer", "Water Dispenser", "Water Cooler", "Washing Machine", "Microwave", "Geyser"];
const PHONE_OK = /^[0-9+\-\s()]{7,20}$/;
let rowSeq = 0;
const newRow = () => ({ key: `n${++rowSeq}`, applianceName: "", applianceCompany: "" });

// ONE window for everything: type the customer and the appliance right here (nothing has to be created first).
// An old customer can still be picked from the list, together with the appliances he already has.
function RepairForm({ open, onClose, presetCustomer, onCreated }) {
  const toast = useToast();
  const [mode, setMode] = useState("new");               // "new" customer typed here | "existing" picked from the list
  const [cust, setCust] = useState({ customerName: "", customerPhone_no: "", customerAddress: "" });
  const [customerId, setCustomerId] = useState("");
  const [known, setKnown] = useState(null);               // an existing customer found by the typed phone number
  const [appliances, setAppliances] = useState([]);       // existing appliances of the picked customer
  const [picked, setPicked] = useState([]);
  const [rows, setRows] = useState([newRow()]);           // new appliances typed here
  const [problems, setProblems] = useState({});           // per appliance problem text (2 or more appliances)
  const [services, setServices] = useState([]);
  const [items, setItems] = useState([]);
  const [f, setF] = useState(BLANK());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(presetCustomer ? "existing" : "new"); setCust({ customerName: "", customerPhone_no: "", customerAddress: "" }); setCustomerId(presetCustomer || "");
    setKnown(null); setPicked([]); setRows(presetCustomer ? [] : [newRow()]); setProblems({}); setItems([]); setErrors({}); setF(BLANK());
    serviceApi.listManage().then((l) => setServices(l)).catch((e) => toast.error(e.message));
  }, [open]); // eslint-disable-line

  useEffect(() => {
    setPicked([]);
    if (mode === "existing" && customerId) applianceApi.list({ owner: customerId, limit: 100 }).then((d) => setAppliances(d.items)).catch(() => setAppliances([]));
    else setAppliances([]);
  }, [customerId, mode]);

  // Typed phone number already belongs to a customer? Tell the shop (the repair then goes to that customer).
  useEffect(() => {
    const p = cust.customerPhone_no.trim();
    if (mode !== "new" || p.length < 7) { setKnown(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => customerApi.list({ search: p, limit: 5 }).then((d) => alive && setKnown(d.items.find((c) => c.customerPhone_no === p) || null)).catch(() => {}), 350);
    return () => { alive = false; clearTimeout(t); };
  }, [cust.customerPhone_no, mode]);

  const chosenOld = appliances.filter((a) => picked.includes(a._id));
  const usedRows = rows.filter((r) => r.applianceName.trim());
  // everything that came in, old and new, in one list (new ones carry a temporary id the server swaps for the real one)
  const all = [
    ...chosenOld.map((a) => ({ id: a._id, ...a })),
    ...usedRows.map((r) => ({ id: `tmp:${r.key}`, _id: `tmp:${r.key}`, applianceName: r.applianceName.trim(), applianceCompany: r.applianceCompany.trim() || "Unknown" }))
  ];
  const multi = all.length > 1;
  const total = itemsTotal(items);
  const toggle = (id) => { setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); setErrors((x) => ({ ...x, appliance: undefined })); };
  const setRow = (key, patch) => { setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x))); setErrors((x) => ({ ...x, appliance: undefined })); };
  const setC = (k) => (e) => { setCust((c) => ({ ...c, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const save = async () => {
    const v = {};
    if (mode === "existing") { if (!customerId) v.customer = "Select a customer"; }
    else {
      if (!cust.customerName.trim()) v.customerName = "Enter the customer's name";
      if (!cust.customerPhone_no.trim()) v.customerPhone_no = "Enter the phone number";
      else if (!PHONE_OK.test(cust.customerPhone_no.trim())) v.customerPhone_no = "Enter a valid phone number";
    }
    if (!all.length) v.appliance = mode === "existing" && appliances.length ? "Tick an appliance or add a new one" : "Enter the appliance (e.g. Window AC)";
    if (!multi && !f.complaint.trim()) v.complaint = "Describe the complaint";
    if (multi && all.some((a) => !(problems[a.id] || "").trim())) v.complaint = "Write the problem of every appliance";
    const w = f.warrantyOn ? Number(f.warrantyMonths || 0) : 0, wd = f.warrantyOn ? Number(f.warrantyDays || 0) : 0;
    if (!Number.isInteger(w) || w < 0 || w > 60) v.warranty = "0–60 whole months";
    if (!Number.isInteger(wd) || wd < 0 || wd > 3650) v.warrantyDays = "Whole days";
    if (f.warrantyOn && w === 0 && wd === 0) v.warranty = "Enter the months or days, or switch warranty off";
    if (!f.repairDate) v.repairDate = "Choose the service date";
    const li = itemsToPayload(items);
    if (li.error) v.services = li.error;
    if (f.amountPaid !== "" && (Number(f.amountPaid) < 0 || Number(f.amountPaid) > total)) v.amountPaid = "Cannot exceed the total";
    setErrors(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const complaint = multi ? all.map((a) => `${a.applianceName}: ${problems[a.id].trim()}`).join("\n") : f.complaint.trim();
      const r = await repairApi.create({
        ...(mode === "existing" ? { customer: customerId } : { newCustomer: { customerName: cust.customerName.trim(), customerPhone_no: cust.customerPhone_no.trim(), customerAddress: cust.customerAddress.trim() } }),
        ...(picked.length ? { appliances: picked } : {}),
        ...(usedRows.length ? { newAppliances: usedRows.map((x) => ({ key: x.key, applianceName: x.applianceName.trim(), applianceCompany: x.applianceCompany.trim() })) } : {}),
        complaint: complaint.slice(0, 1000), items: li.payload, repairDate: f.repairDate, warrantyMonths: w, warrantyDays: wd, warrantyTerms: f.warrantyOn ? f.warrantyTerms : "",
        ...(f.amountPaid !== "" ? { amountPaid: Number(f.amountPaid) } : {})
      });
      toast.success("Repair created"); onCreated(r); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  const useKnown = () => { setMode("existing"); setCustomerId(known._id); setRows([]); setKnown(null); };

  return (
    <Modal open={open} onClose={onClose} size="lg" title="New repair" description="Type the customer and the appliance right here, then the work and the amount. Nothing needs to be created first."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Create repair &amp; bill</Button></>}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink-900">Customer</p>
          <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs font-semibold" role="group" aria-label="Customer type">
            {[["new", "New customer"], ["existing", "Old customer"]].map(([k, l]) => <button key={k} type="button" onClick={() => { setMode(k); setErrors({}); if (k === "new") { setCustomerId(""); if (!rows.length) setRows([newRow()]); } }} aria-pressed={mode === k} className={`rounded-full px-3.5 py-1.5 transition ${mode === k ? "bg-white text-ink-900 shadow-sm" : "text-slate-500"}`}>{l}</button>)}
          </div>
        </div>
        {mode === "existing" ? (
          <CustomerPicker value={customerId} onChange={(id) => { setCustomerId(id); setErrors((e) => ({ ...e, customer: undefined })); }} error={errors.customer} label="Search old customer" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer name" required value={cust.customerName} onChange={setC("customerName")} error={errors.customerName} maxLength={100} />
            <Field label="Phone number" required type="tel" dir="ltr" value={cust.customerPhone_no} onChange={setC("customerPhone_no")} error={errors.customerPhone_no} maxLength={20} placeholder="03XX XXXXXXX" />
            <div className="sm:col-span-2"><Field label="Address (optional)" value={cust.customerAddress} onChange={setC("customerAddress")} maxLength={300} /></div>
            {known && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 sm:col-span-2">This number already belongs to <b>{known.customerName}</b>. The repair will go to that customer. <button type="button" onClick={useKnown} className="font-semibold underline">Use {known.customerName} and show his appliances</button></p>}
          </div>
        )}

        <div>
          <span className="label">Appliance<span className="text-red-500"> *</span> <span className="font-normal text-slate-400">: more than one can come in together (fridge + AC)</span></span>
          {mode === "existing" && appliances.length > 0 && (
            <div className="mb-2 grid gap-2 sm:grid-cols-2">
              {appliances.map((a) => { const on = picked.includes(a._id); return (
                <label key={a._id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-sm transition ${on ? "border-frost-500 bg-frost-50" : "border-slate-200 hover:border-slate-300"}`}>
                  <input type="checkbox" className="h-4 w-4 accent-frost-500" checked={on} onChange={() => toggle(a._id)} />
                  <span className="min-w-0"><b className="block truncate text-ink-900">{a.applianceName}</b><span className="block truncate text-xs text-slate-500">{[a.applianceCompany, a.applianceModel].filter((x) => x && x !== "Unknown").join(" ") || a.applianceType}</span></span>
                </label>); })}
            </div>
          )}
          <datalist id="appliance-names">{APPLIANCE_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
          <div className={`space-y-2 ${errors.appliance ? "rounded-xl ring-2 ring-red-300" : ""}`}>
            {rows.map((r, n) => (
              <div key={r.key} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <input className="input" list="appliance-names" placeholder={n === 0 ? "Appliance, e.g. Window AC" : "Another appliance"} value={r.applianceName} maxLength={100} onChange={(e) => setRow(r.key, { applianceName: e.target.value })} aria-label={`Appliance ${n + 1}`} />
                <input className="input" placeholder="Company (optional)" value={r.applianceCompany} maxLength={60} onChange={(e) => setRow(r.key, { applianceCompany: e.target.value })} aria-label={`Company ${n + 1}`} />
                <button type="button" onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} aria-label="Remove appliance" className="rounded-lg px-2 py-2 text-slate-400 hover:bg-red-50 hover:text-red-600">✕</button>
              </div>
            ))}
          </div>
          {errors.appliance && <p className="mt-1 text-xs font-medium text-red-600">{errors.appliance}</p>}
          {(mode === "new" || customerId) && <button type="button" onClick={() => setRows((r) => [...r, newRow()])} className="mt-2 text-xs font-semibold text-frost-600 hover:underline">+ Add {rows.length || appliances.length ? "another" : "an"} appliance</button>}
        </div>

        {multi ? (
          <div className={`space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 ${errors.complaint ? "ring-2 ring-red-300" : ""}`}>
            <p className="text-sm font-semibold text-ink-900">Problem of each appliance</p>
            {all.map((a) => (
              <div key={a.id}><label className="label" htmlFor={`pb-${a.id}`}>{a.applianceName}</label>
                <textarea id={`pb-${a.id}`} className="input min-h-[64px]" maxLength={300} value={problems[a.id] || ""} placeholder="What is wrong with this one?" onChange={(e) => { setProblems((p) => ({ ...p, [a.id]: e.target.value })); setErrors((x) => ({ ...x, complaint: undefined })); }} /></div>
            ))}
            {errors.complaint && <p className="text-xs font-medium text-red-600">{errors.complaint}</p>}
          </div>
        ) : (
          <Field label="Problem / complaint" required as="textarea" value={f.complaint} onChange={(e) => { setF({ ...f, complaint: e.target.value }); setErrors((x) => ({ ...x, complaint: undefined })); }} error={errors.complaint} maxLength={1000} placeholder="What is the customer reporting?" />
        )}
        <Field label="Service date" type="date" required value={f.repairDate} onChange={(e) => { setF({ ...f, repairDate: e.target.value }); setErrors((x) => ({ ...x, repairDate: undefined })); }} error={errors.repairDate} hint="Today by default. Change it if the job was done on another day." />
        <LineItemsEditor items={items} onChange={(l) => { setItems(l); setErrors((e) => ({ ...e, services: undefined })); }} catalog={services} appliances={all} error={errors.services} showCover={f.warrantyOn} />
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" className="h-5 w-5 accent-frost-500" checked={f.warrantyOn} onChange={(e) => { setF({ ...f, warrantyOn: e.target.checked }); setErrors((x) => ({ ...x, warranty: undefined })); }} />
            <span><b className="text-sm text-ink-900">Give warranty on this job</b><span className="block text-xs text-slate-500">Off: the bill shows nothing about warranty. On: warranty period, conditions and (W) marks are printed.</span></span>
          </label>
          {f.warrantyOn && (
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Months" type="number" min="0" max="60" value={f.warrantyMonths} onChange={(e) => setF({ ...f, warrantyMonths: e.target.value })} error={errors.warranty} />
                <Field label="Extra days" type="number" min="0" max="3650" value={f.warrantyDays} onChange={(e) => setF({ ...f, warrantyDays: e.target.value })} error={errors.warrantyDays} hint="e.g. 15 days, or 1 month + 15 days" />
              </div>
              <Field label="Warranty conditions (printed on the bill)" as="textarea" value={f.warrantyTerms} onChange={(e) => setF({ ...f, warrantyTerms: e.target.value })} maxLength={800} hint="Warranty starts when the repair is marked completed and ends automatically." />
              <p className="text-xs text-slate-500">Tick or untick “Under warranty” on each work line above to choose what is covered.</p>
            </div>
          )}
        </div>
        <Field label="Amount paid so far" type="number" min="0" step="0.01" value={f.amountPaid} onChange={(e) => setF({ ...f, amountPaid: e.target.value })} error={errors.amountPaid} hint="Optional. You can add more payments later with the Receive button." />
      </div>
    </Modal>
  );
}

// Fast "money received" window: type the amount (it starts at the full balance), pick the date, add a note.
function QuickPay({ repair, onClose, onDone }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (repair) { setAmount(String(repair.balanceDue || "")); setDate(today()); setNote(""); } }, [repair]);
  const save = async () => {
    const n = Number(amount);
    if (!(n > 0)) return toast.error("Enter the amount received");
    if (n > repair.balanceDue + 0.001) return toast.error(`Only ${money(repair.balanceDue)} is due on this bill`);
    setBusy(true);
    try { await repairApi.update(repair._id, { addPayment: { amount: n, date: date || undefined, note: note.trim() } }); toast.success("Payment added"); onDone(); onClose(); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!repair} onClose={onClose} title="Receive payment" size="sm" description={repair ? `${repair.customer?.customerName} · Bill ${repair.billNo ? `#${repair.billNo}` : ""} · due ${money(repair.balanceDue)}` : ""}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save payment</Button></>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount received" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} onFocus={(e) => e.target.select()} />
          <Field label="Date" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Field label="Note (optional)" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} hint="e.g. cash, Easypaisa, advance" />
      </div>
    </Modal>
  );
}

export default function Repairs() {
  const nav = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const [exporting, setExporting] = useState(false);
  const [pay, setPay] = useState(null);
  const [assigned, setAssigned] = useState("");
  const [staff, setStaff] = useState([]);
  useEffect(() => { teamApi.assignable().then(setStaff).catch(() => {}); }, []);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(params.get("status") || "");
  const [claims, setClaims] = useState(false);
  const [unpaid, setUnpaid] = useState(false);
  const [page, setPage] = useState(1);
  const dq = useDebounced(search);
  const [form, setForm] = useState({ open: params.get("new") === "1", customer: params.get("customer") || "" });
  useEffect(() => { if (params.get("new")) setParams(status ? { status } : {}, { replace: true }); }, []); // eslint-disable-line
  useEffect(() => { setPage(1); }, [dq, status, claims, unpaid, assigned]);
  const { data, loading, error, reload } = useAsync(() => repairApi.list({ q: dq, status, claims: claims ? "true" : "", unpaid: unpaid ? "true" : "", assigned, page, limit: 15 }), [dq, status, claims, unpaid, assigned, page]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows = await fetchAll(repairApi.list, { q: dq, status, claims: claims ? "true" : "", unpaid: unpaid ? "true" : "" });
      downloadCsv(`repairs-${today()}.csv`, ["Bill no", "Date", "Customer", "Phone", "Appliance", "Complaint", "Status", "Total", "Paid", "Due"],
        rows.map((r) => [r.billNo || "", String(r.repairDate || "").slice(0, 10), r.customer?.customerName, r.customer?.customerPhone_no, applianceNames(r) || r.appliance?.applianceName, r.complaint, r.status, r.totalPayment, r.amountPaid, r.balanceDue || 0]));
    } catch (e) { toast.error(e.message); } finally { setExporting(false); }
  };
  const receive = (r) => r.balanceDue > 0 ? (
    <button type="button" onClick={(e) => { e.stopPropagation(); setPay(r); }} aria-label={`Receive payment from ${r.customer?.customerName}`} className="mt-1 mr-1 inline-flex items-center gap-1 rounded-md bg-frost-50 px-1.5 py-0.5 text-xs font-semibold text-frost-700 hover:bg-frost-100"><Wallet className="h-3 w-3" />Receive</button>
  ) : null;
  const remind = (r) => r.balanceDue > 0 && r.customer?.customerPhone_no ? (
    <a href={dueLink(r.customer.customerPhone_no, { name: r.customer.customerName, billNo: r.billNo, due: r.balanceDue, shop: settings.shopName })} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} aria-label={`WhatsApp payment reminder to ${r.customer.customerName}`} title="Send WhatsApp payment reminder" className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"><MessageCircle className="h-3 w-3" />Remind</a>
  ) : null;

  const cols = [
    { key: "c", header: "Customer", render: (r) => <div><b className="text-ink-900">{r.customer?.customerName}</b><p className="flex items-center gap-1 text-xs text-slate-500"><Phone className="h-3 w-3" />{r.customer?.customerPhone_no}</p></div> },
    { key: "a", header: "Appliance / complaint", render: (r) => <div className="max-w-xs"><p className="font-medium">{applianceNames(r) || r.appliance?.applianceName}</p><p className="truncate text-xs text-slate-500">{r.complaint}</p></div> },
    { key: "no", header: "Bill", render: (r) => <span className="font-semibold text-slate-500">{r.billNo ? `#${r.billNo}` : "—"}</span> },
    { key: "d", header: "Date", render: (r) => <span className="text-slate-500">{fmtDate(r.repairDate)}</span> },
    { key: "s", header: "Status", render: (r) => <div className="flex flex-wrap items-center gap-1.5"><StatusBadge status={r.status} />{r.isWarrantyClaim && <Badge tone="amber"><ShieldCheck className="h-3.5 w-3.5" />Claim</Badge>}{r.assignedTo && <span className="text-xs font-medium text-slate-500" title="Technician">👷 {r.assignedTo.fullname}</span>}</div> },
    { key: "t", header: "Total", className: "text-right", render: (r) => <div><b>{r.isWarrantyClaim && r.claimFree !== false ? "FREE" : money(r.totalPayment)}</b>{r.balanceDue > 0 && <p className="text-xs font-semibold text-red-600">due {money(r.balanceDue)}</p>}{receive(r)}{remind(r)}</div> }
  ];
  return (
    <>
      <PageBar title="Repairs" sub="Track every job from complaint to warranty" search={search} onSearch={setSearch} searchPlaceholder="Search customer, phone, bill no. or complaint"
        actions={<><Button variant="ghost" icon={Download} loading={exporting} onClick={exportCsv}>Export Excel (CSV)</Button><Button icon={Plus} onClick={() => setForm({ open: true, customer: "" })}>New repair</Button></>}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {["", ...STATUS_KEYS].map((k) => (
            <button key={k || "all"} onClick={() => setStatus(k)} aria-pressed={status === k} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${status === k ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{k ? STATUS[k].label : "All"}</button>
          ))}
          <button onClick={() => setClaims((c) => !c)} aria-pressed={claims} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${claims ? "bg-amber-500 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}><ShieldCheck className="h-4 w-4" />Warranty claims</button>
          <select className="input !h-9 !w-auto !py-0 text-sm" value={assigned} onChange={(e) => setAssigned(e.target.value)} aria-label="Filter by technician"><option value="">All technicians</option><option value="me">My jobs</option><option value="none">Not assigned</option>{staff.map((u) => <option key={u._id} value={u._id}>{u.fullname}</option>)}</select>
          <button onClick={() => setUnpaid((c) => !c)} aria-pressed={unpaid} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${unpaid ? "bg-red-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}><Wallet className="h-4 w-4" />Payment due</button>
        </div>
      </PageBar>
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={ClipboardList} title="No repairs found" message="Adjust the filters or create a new repair." action={<Button icon={Plus} onClick={() => setForm({ open: true, customer: "" })}>New repair</Button>} /></div>}>
        {data && (<>
          <DataTable columns={cols} rows={data.items} onRowClick={(r) => nav(`/dashboard/repairs/${r._id}`)}
            renderCard={(r) => (<div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold text-ink-900">{r.customer?.customerName}</p><p className="text-xs text-slate-500">{applianceNames(r)} · {fmtDate(r.repairDate)}</p></div><b>{money(r.totalPayment)}</b></div>
              <p className="line-clamp-2 text-sm text-slate-600">{r.complaint}</p>
              <div className="flex flex-wrap items-center gap-1.5"><StatusBadge status={r.status} />{r.isWarrantyClaim && <Badge tone="amber">Warranty claim</Badge>}{r.assignedTo && <span className="text-xs text-slate-500">👷 {r.assignedTo.fullname}</span>}{r.balanceDue > 0 && <b className="text-xs text-red-600">due {money(r.balanceDue)}</b>}{receive(r)}{remind(r)}</div>
            </div>)} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
      <QuickPay repair={pay} onClose={() => setPay(null)} onDone={reload} />
      <RepairForm open={form.open} presetCustomer={form.customer} onClose={() => setForm((f) => ({ ...f, open: false }))} onCreated={(r) => nav(`/dashboard/repairs/${r._id}`)} />
    </>
  );
}
