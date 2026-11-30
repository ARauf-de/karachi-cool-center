import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Boxes, ArrowDownToLine, ArrowUpFromLine, AlertTriangle, History } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import DataTable from "../../components/admin/DataTable";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import Pagination from "../../components/ui/Pagination";
import { Badge } from "../../components/ui/Badge";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync, useDebounced } from "../../hooks/useAsync";
import { partApi } from "../../services/partApi";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { money, fmtDate } from "../../lib/format";

const BLANK = { name: "", category: "General", qty: "", unit: "pcs", cost: "", price: "", minQty: "2", location: "", note: "" };
const UNITS = ["pcs", "kg", "meter", "set", "bottle", "cylinder"];

function PartForm({ open, onClose, part, onSaved, categories }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setErrors({}); setF(part ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, part[k] == null ? "" : String(part[k])])) : { ...BLANK }); } }, [open, part]);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };
  const save = async () => {
    const v = {};
    if (!f.name.trim()) v.name = "Enter the part name";
    for (const k of ["qty", "cost", "price", "minQty"]) if (f[k] !== "" && !(Number(f[k]) >= 0)) v[k] = "Enter 0 or more";
    setErrors(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const body = { ...f }; if (part) delete body.qty; // existing stock changes only through "Stock in / out"
      part ? await partApi.update(part._id, body) : await partApi.create(body);
      toast.success(part ? "Part updated" : "Part added"); onSaved(); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} size="md" title={part ? "Edit part" : "Add spare part"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{part ? "Save changes" : "Add part"}</Button></>}>
      <div className="space-y-4">
        <Field label="Part name" required value={f.name} onChange={set("name")} error={errors.name} maxLength={80} placeholder="e.g. Fridge compressor 1/6 HP" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Field label="Category" list="part-cats" value={f.category} onChange={set("category")} maxLength={40} /><datalist id="part-cats">{[...new Set(["General", "Compressor", "Gas", "Capacitor", "PCB / Board", "Motor", "Pipe / Wire", ...(categories || [])])].map((c) => <option key={c} value={c} />)}</datalist></div>
          <Field label="Unit" as="select" value={f.unit} onChange={set("unit")}>{[...new Set([...UNITS, f.unit])].map((u) => <option key={u}>{u}</option>)}</Field>
          {!part && <Field label="Quantity in stock" type="number" min="0" value={f.qty} onChange={set("qty")} error={errors.qty} />}
          <Field label="Warn me when stock is at or below" type="number" min="0" value={f.minQty} onChange={set("minQty")} error={errors.minQty} />
          <Field label="Cost (what we pay, each)" type="number" min="0" value={f.cost} onChange={set("cost")} error={errors.cost} />
          <Field label="Usual price (what we charge)" type="number" min="0" value={f.price} onChange={set("price")} error={errors.price} />
        </div>
        <Field label="Where it is kept (optional)" value={f.location} onChange={set("location")} maxLength={60} placeholder="e.g. Shelf 2" />
        <Field label="Note (optional)" as="textarea" value={f.note} onChange={set("note")} maxLength={300} />
      </div>
    </Modal>
  );
}

// Stock in / out window with the recent history of this part.
function Adjust({ part, mode, onClose, onDone }) {
  const toast = useToast();
  const [n, setN] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState(null);
  useEffect(() => { if (part) { setN(""); setNote(""); setDetail(null); partApi.get(part._id).then(setDetail).catch(() => {}); } }, [part]);
  const sign = mode === "out" ? -1 : 1;
  const save = async () => {
    const q = Number(n);
    if (!(q > 0)) return toast.error("Enter a quantity more than 0");
    setBusy(true);
    try { await partApi.adjust(part._id, sign * q, note.trim()); toast.success(sign > 0 ? "Stock added" : "Stock taken out"); onDone(); onClose(); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!part} onClose={onClose} size="sm" title={part ? `${sign > 0 ? "Stock in" : "Stock out"}: ${part.name}` : ""} description={part ? `Now ${part.qty} ${part.unit} in stock` : ""}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{sign > 0 ? "Add to stock" : "Take out"}</Button></>}>
      <div className="space-y-3">
        <Field label={sign > 0 ? "How many came in" : "How many used / lost"} type="number" min="0" step="any" value={n} onChange={(e) => setN(e.target.value)} />
        <Field label="Note (optional)" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} hint={sign > 0 ? "e.g. bought from Hall Road" : "e.g. used in Bill #312"} />
        {detail?.movements?.length > 0 && (
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500"><History className="h-3.5 w-3.5" />Recent movement</p>
            <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-slate-600">{detail.movements.slice(0, 8).map((m, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{fmtDate(m.at)} · {m.note || (m.delta > 0 ? "stock in" : "stock out")}{m.by ? ` · ${m.by}` : ""}</span><b className={m.delta > 0 ? "text-emerald-600" : "text-red-600"}>{m.delta > 0 ? "+" : ""}{m.delta}</b></li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function Parts() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [low, setLow] = useState(false);
  const [page, setPage] = useState(1);
  const dq = useDebounced(search);
  const [form, setForm] = useState({ open: false, part: null });
  const [adj, setAdj] = useState({ part: null, mode: "in" });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { setPage(1); }, [dq, category, low]);
  const { data, loading, error, reload } = useAsync(() => partApi.list({ q: dq, category, low: low ? "true" : "", page, limit: 20 }), [dq, category, low, page]);

  const remove = async () => {
    setDeleting(true);
    try { await partApi.remove(del._id); toast.success("Part deleted"); setDel(null); reload(); }
    catch (e) { toast.error(e.message); setDel(null); } finally { setDeleting(false); }
  };
  const qtyCell = (p) => <span className={`font-bold tabular-nums ${p.low ? "text-red-600" : "text-ink-900"}`}>{p.qty} <span className="text-xs font-normal text-slate-500">{p.unit}</span>{p.low && <Badge tone="red"><AlertTriangle className="h-3 w-3" />{p.qty === 0 ? "Out" : "Low"}</Badge>}</span>;
  const actions = (p) => (
    <div className="flex flex-wrap justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <button aria-label={`Stock in ${p.name}`} title="Stock in" onClick={() => setAdj({ part: p, mode: "in" })} className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"><ArrowDownToLine className="h-4 w-4" /></button>
      <button aria-label={`Stock out ${p.name}`} title="Stock out" onClick={() => setAdj({ part: p, mode: "out" })} className="rounded-lg p-2 text-amber-600 hover:bg-amber-50"><ArrowUpFromLine className="h-4 w-4" /></button>
      <button aria-label={`Edit ${p.name}`} onClick={() => setForm({ open: true, part: p })} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-frost-600"><Pencil className="h-4 w-4" /></button>
      {isAdmin && <button aria-label={`Delete ${p.name}`} onClick={() => setDel(p)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
    </div>
  );
  const cols = [
    { key: "n", header: "Part", render: (p) => <div><b className="text-ink-900">{p.name}</b><p className="text-xs text-slate-500">{p.category}{p.location ? ` · ${p.location}` : ""}</p></div> },
    { key: "q", header: "In stock", render: qtyCell },
    { key: "c", header: "Cost", className: "text-right", render: (p) => <span className="text-slate-600">{p.cost ? money(p.cost) : "—"}</span> },
    { key: "p", header: "Price", className: "text-right", render: (p) => <span className="text-slate-600">{p.price ? money(p.price) : "—"}</span> },
    { key: "x", header: "", className: "w-44 text-right", render: actions }
  ];

  return (
    <>
      <PageBar title="Spare parts" sub="Know what is in stock and get warned before it runs out" search={search} onSearch={setSearch} searchPlaceholder="Search parts"
        actions={<Button icon={Plus} onClick={() => setForm({ open: true, part: null })}>Add part</Button>}>
        <select className="input !h-9 !w-auto !py-0 text-sm" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category"><option value="">All categories</option>{(data?.categories || []).map((c) => <option key={c}>{c}</option>)}</select>
        <button onClick={() => setLow((v) => !v)} aria-pressed={low} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${low ? "bg-red-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}><AlertTriangle className="h-4 w-4" />Low stock{data?.summary?.low ? <span className="opacity-70">{data.summary.low}</span> : null}</button>
      </PageBar>
      {data?.summary && (
        <div className="mb-4 grid grid-cols-3 gap-3">
          {[["Different parts", data.summary.items], ["Stock value (at cost)", money(data.summary.value)], ["Low / out of stock", data.summary.low, data.summary.low > 0]].map(([l, v, bad]) => (
            <div key={l} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card"><p className="text-xs font-medium text-slate-500">{l}</p><p className={`mt-1 font-display text-lg font-extrabold ${bad ? "text-red-600" : "text-ink-900"}`}>{v}</p></div>
          ))}
        </div>
      )}
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Boxes} title="No parts here" message="Add compressors, gas, capacitors and other parts to track your stock." action={<Button icon={Plus} onClick={() => setForm({ open: true, part: null })}>Add part</Button>} /></div>}>
        {data && (<>
          <DataTable columns={cols} rows={data.items}
            renderCard={(p) => (<div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><b className="text-ink-900">{p.name}</b><p className="text-xs text-slate-500">{p.category}{p.location ? ` · ${p.location}` : ""}</p></div>{qtyCell(p)}</div>
              {actions(p)}
            </div>)} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
      <PartForm open={form.open} part={form.part} categories={data?.categories} onClose={() => setForm((x) => ({ ...x, open: false }))} onSaved={reload} />
      <Adjust part={adj.part} mode={adj.mode} onClose={() => setAdj((a) => ({ ...a, part: null }))} onDone={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={deleting} title="Delete this part?" message={del ? `${del.name} and its stock history will be removed.` : ""} confirmLabel="Delete" />
    </>
  );
}
