import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { customerApi } from "../../services/customerApi";
import { useDebounced } from "../../hooks/useAsync";

// Searchable customer selector. Shows names + phones; the form holds the id internally.
export default function CustomerPicker({ value, onChange, label = "Customer", error, disabled }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    let alive = true; setLoading(true);
    customerApi.list({ search: dq, limit: 30 }).then((d) => alive && setItems(d.items)).catch(() => alive && setItems([])).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [dq, open]);

  useEffect(() => {
    if (!value) { setSelected(null); return; }
    if (selected?._id === value) return;
    customerApi.get(value).then(setSelected).catch(() => {});
  }, [value]); // eslint-disable-line

  useEffect(() => {
    const on = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", on); return () => document.removeEventListener("mousedown", on);
  }, []);

  const pick = (c) => { setSelected(c); onChange(c._id, c); setOpen(false); setQ(""); };

  return (
    <div ref={box} className="relative">
      <label className="label">{label}<span className="text-red-500"> *</span></label>
      <button type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className={`input flex items-center justify-between text-left ${error ? "input-error" : ""}`}>
        {selected ? <span className="truncate"><b>{selected.customerName}</b> <span className="text-slate-500">· {selected.customerPhone_no}</span></span> : <span className="text-slate-400">Select a customer…</span>}
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      {error && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{error}</p>}
      {open && (
        <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-deep">
          <div className="relative border-b border-slate-100 p-2">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className="input pl-9" aria-label="Search customers" />
            {q && <button type="button" onClick={() => setQ("")} className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Clear"><X className="h-4 w-4" /></button>}
          </div>
          <ul role="listbox" className="scroll-thin max-h-56 overflow-y-auto p-1">
            {loading && <li className="px-3 py-3 text-sm text-slate-400">Searching…</li>}
            {!loading && items.length === 0 && <li className="px-3 py-3 text-sm text-slate-400">No customers found</li>}
            {items.map((c) => (
              <li key={c._id} role="option" aria-selected={c._id === value}>
                <button type="button" onClick={() => pick(c)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-frost-50">
                  <span><b className="text-ink-900">{c.customerName}</b><span className="block text-xs text-slate-500">{c.customerPhone_no}</span></span>
                  {c._id === value && <Check className="h-4 w-4 text-frost-600" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
