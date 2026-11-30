import { useId } from "react";
import { Plus, Trash2, ShieldCheck } from "lucide-react";
import Button from "../ui/Button";
import { money } from "../../lib/format";

// Bill lines work like the paper bill pad: Qty | Description | Rate | Amount (= qty x rate).
// The shop types everything; the service list only offers suggestions, its price is never forced onto the bill.
let seq = 0;
export const newItem = (over = {}) => ({ key: `i${++seq}`, service: "", serviceType: "", qty: "1", rate: "", warrantyCovered: true, appliance: "", ...over });
export const itemsFromRepair = (serviceItems = []) =>
  serviceItems.map((i) => newItem({
    service: i.service ? String(i.service) : "",
    serviceType: i.serviceType,
    qty: String(i.qty ?? 1),
    rate: Number(i.rate) > 0 ? String(i.rate) : Number(i.price) > 0 ? String(Number(i.price) / (Number(i.qty) || 1)) : "",
    warrantyCovered: i.warrantyCovered !== false,
    appliance: i.appliance ? String(i.appliance._id ?? i.appliance) : ""
  }));
export const lineAmount = (i) => Math.round((Number(i.qty) || 0) * (Number(i.rate) || 0) * 100) / 100;
export const itemsTotal = (items) => items.reduce((t, i) => t + lineAmount(i), 0);
const isUsed = (i) => i.serviceType.trim() || String(i.rate).trim();

// -> { payload, error }. Completely empty rows are ignored.
export const itemsToPayload = (items) => {
  const used = items.filter(isUsed);
  for (const [n, i] of used.entries()) {
    if (!i.serviceType.trim()) return { error: `Line ${n + 1}: enter what was done / replaced` };
    const q = i.qty === "" ? 1 : Number(i.qty);
    const r = i.rate === "" ? 0 : Number(i.rate);
    if (!Number.isFinite(q) || q <= 0) return { error: `Line ${n + 1}: quantity must be more than 0` };
    if (!Number.isFinite(r) || r < 0) return { error: `Line ${n + 1}: rate must be 0 or more` };
  }
  return {
    payload: used.map((i) => ({
      ...(i.service ? { service: i.service } : {}),
      serviceType: i.serviceType.trim(),
      qty: i.qty === "" ? 1 : Number(i.qty),
      rate: i.rate === "" ? 0 : Number(i.rate),
      warrantyCovered: !!i.warrantyCovered,
      ...(i.appliance ? { appliance: i.appliance } : {})
    }))
  };
};

const sel = (e) => e.target.select();

// `appliances`: the appliances of this job. With two or more (fridge + AC) every line gets a "which appliance" choice.
export default function LineItemsEditor({ items, onChange, catalog = [], appliances = [], error, showCover = true, compact = false }) {
  const listId = useId();
  const set = (key, patch) => onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const name = (key, v) => {
    const hit = catalog.find((s) => s.serviceType.toLowerCase() === v.trim().toLowerCase());
    set(key, { serviceType: v, service: hit ? hit._id : "" });
  };
  const multi = appliances.length > 1;
  const lastApp = () => [...items].reverse().find((x) => x.appliance)?.appliance || (multi ? appliances[0]._id : "");
  const pick = (id) => {
    const s = catalog.find((x) => x._id === id);
    if (!s) return;
    onChange([...items.filter(isUsed), newItem({ service: s._id, serviceType: s.serviceType, rate: s.servicePayment > 0 ? String(s.servicePayment) : "", appliance: lastApp() })]);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="label !mb-0">Work done &amp; amount charged</span>
        {showCover && <span className="hidden items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:flex"><ShieldCheck className="h-3.5 w-3.5" />Under warranty</span>}
      </div>
      <datalist id={listId}>{catalog.map((s) => <option key={s._id} value={s.serviceType} />)}</datalist>
      <div className={`space-y-2 ${error ? "rounded-xl ring-2 ring-red-300" : ""}`}>
        {items.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">No lines yet. Add what you repaired or replaced, the quantity and the rate.</p>}
        {items.map((i, n) => (
          <div key={i.key} className="grid grid-cols-[4rem_1fr_6.5rem_auto] items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 sm:grid-cols-[4rem_1fr_7rem_7rem_auto_auto]" dir="ltr">
            {multi && (
              <select className="input col-span-full !h-9 !py-0 text-sm font-medium text-frost-700" value={i.appliance} onChange={(e) => set(i.key, { appliance: e.target.value })} aria-label={`Line ${n + 1} appliance`}>
                <option value="">Which appliance? (general)</option>
                {appliances.map((a) => <option key={a._id} value={a._id}>{a.applianceName}{a.applianceCompany && a.applianceCompany !== "Unknown" ? ` — ${a.applianceCompany}` : ""}</option>)}
              </select>
            )}
            <input className="input px-2 text-center" type="number" inputMode="decimal" min="0" step="any" placeholder="Qty" value={i.qty} onFocus={sel} onChange={(e) => set(i.key, { qty: e.target.value })} aria-label={`Line ${n + 1} quantity`} />
            <input className="input col-span-3 sm:col-span-1" list={listId} placeholder={n === 0 ? "e.g. Compressor replaced" : "Work / part"} value={i.serviceType} maxLength={80} onChange={(e) => name(i.key, e.target.value)} aria-label={`Line ${n + 1} description`} />
            <input className="input text-right" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Rate" value={i.rate} onFocus={sel} onChange={(e) => set(i.key, { rate: e.target.value })} aria-label={`Line ${n + 1} rate`} />
            <span className="px-1 text-right text-sm font-semibold tabular-nums text-slate-700" title="Amount = Qty x Rate">{lineAmount(i).toLocaleString()}</span>
            {showCover ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600" title="Tick if this work / part is covered by the warranty">
                <input type="checkbox" className="h-4 w-4 accent-frost-500" checked={i.warrantyCovered} onChange={(e) => set(i.key, { warrantyCovered: e.target.checked })} />
                <span className="sm:sr-only">Warranty</span>
              </label>
            ) : <span />}
            <button type="button" aria-label={`Remove line ${n + 1}`} onClick={() => onChange(items.filter((x) => x.key !== i.key))} className="justify-self-end rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="subtle" icon={Plus} onClick={() => onChange([...items, newItem({ appliance: lastApp() })])}>Add line</Button>
        {!compact && catalog.length > 0 && (
          <select className="input !h-9 !w-auto !py-0 text-sm" value="" onChange={(e) => pick(e.target.value)} aria-label="Add from service list">
            <option value="">Add from service list…</option>
            {catalog.map((s) => <option key={s._id} value={s._id}>{s.serviceType}</option>)}
          </select>
        )}
      </div>
      <p className="mt-3 flex items-center justify-between rounded-xl bg-ink-900 px-4 py-3 text-sm text-white"><span>Total ({items.filter(isUsed).length} lines)</span><b className="font-display text-lg">{money(itemsTotal(items))}</b></p>
    </div>
  );
}
