import { useState } from "react";
import { MessageCircle, TrendingUp, TrendingDown, Wallet, Receipt, Banknote } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Button from "../../components/ui/Button";
import { Async } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { reportApi } from "../../services/reportApi";
import { useSettings } from "../../context/SettingsContext";
import { money, fmtDate, today } from "../../lib/format";
import { dueLink } from "../../lib/remind";

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const PRESETS = [
  ["This month", () => { const n = new Date(); return [ymd(new Date(n.getFullYear(), n.getMonth(), 1)), ymd(n)]; }],
  ["Last month", () => { const n = new Date(); return [ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)), ymd(new Date(n.getFullYear(), n.getMonth(), 0))]; }],
  ["Last 30 days", () => { const n = new Date(); return [ymd(new Date(n.getTime() - 29 * 86400000)), ymd(n)]; }],
  ["This year", () => { const n = new Date(); return [`${n.getFullYear()}-01-01`, ymd(n)]; }]
];

function Kpi({ icon: Icon, label, value, tone = "slate", sub }) {
  const tones = { slate: "bg-slate-100 text-slate-600", green: "bg-emerald-50 text-emerald-600", red: "bg-red-50 text-red-600", blue: "bg-frost-50 text-frost-600", amber: "bg-amber-50 text-amber-600" };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex items-center gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></span><span className="text-sm font-medium text-slate-500">{label}</span></div>
      <p className="mt-3 font-display text-2xl font-extrabold text-ink-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

// Two bars per month (income / expenses), plain divs so no chart library is needed.
function MonthBars({ series }) {
  const max = Math.max(1, ...series.map((s) => Math.max(s.income, s.expenses)));
  return (
    <div>
      <div className="flex h-48 items-end gap-1.5 sm:gap-3" role="img" aria-label="Income and expenses by month">
        {series.map((s) => (
          <div key={s.label} className="flex h-full flex-1 items-end justify-center gap-0.5" title={`${s.label}: income ${money(s.income)}, expenses ${money(s.expenses)}`}>
            <div className="w-1/2 max-w-[18px] rounded-t bg-emerald-500" style={{ height: `${(s.income / max) * 100}%`, minHeight: s.income ? 3 : 0 }} />
            <div className="w-1/2 max-w-[18px] rounded-t bg-rose-400" style={{ height: `${(s.expenses / max) * 100}%`, minHeight: s.expenses ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-3">{series.map((s) => <span key={s.label} className="flex-1 truncate text-center text-[10px] text-slate-500 sm:text-xs">{s.label}</span>)}</div>
      <div className="mt-3 flex gap-4 text-xs text-slate-500"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Income</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-rose-400" />Expenses</span></div>
    </div>
  );
}

export default function Reports() {
  const { settings } = useSettings();
  const [[from, to], setRange] = useState(PRESETS[0][1]());
  const { data, loading, error, reload } = useAsync(() => reportApi.summary({ from, to }), [from, to]);
  const d = data;

  return (
    <>
      <PageBar title="Reports" sub="Income, expenses, profit and pending dues">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map(([label, fn]) => <button key={label} onClick={() => setRange(fn())} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">{label}</button>)}
          <input type="date" className="input !h-9 !w-auto !py-0 text-sm" value={from} max={to} onChange={(e) => e.target.value && setRange([e.target.value, to])} aria-label="From date" />
          <span className="text-slate-400">to</span>
          <input type="date" className="input !h-9 !w-auto !py-0 text-sm" value={to} min={from} max={today()} onChange={(e) => e.target.value && setRange([from, e.target.value])} aria-label="To date" />
        </div>
      </PageBar>
      <Async loading={loading && !d} error={error} onRetry={reload}>
        {d && (<div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={Banknote} tone="green" label="Money received" value={money(d.income)} sub={`${d.incomeCount} payments${d.productSales ? ` · + ${money(d.productSales)} used-item sales` : ""}`} />
            <Kpi icon={Receipt} tone="red" label="Expenses" value={money(d.expenses)} />
            <Kpi icon={d.profit >= 0 ? TrendingUp : TrendingDown} tone={d.profit >= 0 ? "blue" : "red"} label="Profit" value={money(d.profit)} sub={d.productBought ? "received + sales − expenses − used items bought" : "received + sales − expenses"} />
            <Kpi icon={Wallet} tone="amber" label="Still to collect" value={money(d.dues.total)} sub={`${d.dues.count} unpaid bills (all time)`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:col-span-2">
              <h3 className="mb-4 font-bold text-ink-900">Last 12 months</h3>
              <MonthBars series={d.series} />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <h3 className="mb-3 font-bold text-ink-900">Jobs in this period</h3>
              <p className="text-sm text-slate-500">{d.repairs} repairs · billed {money(d.billed)}</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                <li className="flex justify-between"><span>Pending</span><b>{d.byStatus.pending}</b></li>
                <li className="flex justify-between"><span>In progress</span><b>{d.byStatus["in-progress"]}</b></li>
                <li className="flex justify-between"><span>Completed</span><b>{d.byStatus.completed}</b></li>
                <li className="flex justify-between"><span>Free warranty claims</span><b>{d.freeClaims}</b></li>
              </ul>
              {d.topCustomers.length > 0 && (<>
                <h4 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Top customers</h4>
                <ul className="space-y-1.5 text-sm">{d.topCustomers.map((c) => <li key={c.phone} className="flex justify-between gap-2"><span className="truncate">{c.name}</span><b className="shrink-0">{money(c.billed)}</b></li>)}</ul>
              </>)}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <h3 className="mb-3 font-bold text-ink-900">Expenses by type</h3>
              {d.expensesByCategory.length === 0 ? <p className="text-sm text-slate-500">No expenses in this period.</p> : (
                <ul className="space-y-1.5 text-sm">{d.expensesByCategory.map((c) => <li key={c.category} className="flex justify-between gap-2"><span>{c.category}</span><b>{money(c.amount)}</b></li>)}</ul>
              )}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:col-span-2">
              <h3 className="mb-3 font-bold text-ink-900">Payments due</h3>
              {d.dues.items.length === 0 ? <p className="text-sm text-slate-500">Nobody owes anything. 🎉</p> : (
                <ul className="divide-y divide-slate-100">
                  {d.dues.items.map((x) => (
                    <li key={x._id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink-900">{x.customer?.name || "—"} <span className="font-normal text-slate-400">{x.billNo ? `#${x.billNo}` : ""}</span></p>
                        <p className="truncate text-xs text-slate-500">{x.appliances} · {fmtDate(x.repairDate)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <b className="text-red-600">{money(x.due)}</b>
                        {x.customer?.phone && <a href={dueLink(x.customer.phone, { name: x.customer.name, billNo: x.billNo, due: x.due, shop: settings.shopName })} target="_blank" rel="noreferrer" aria-label={`WhatsApp reminder to ${x.customer.name}`} title="Send WhatsApp reminder" className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"><MessageCircle className="h-4 w-4" /></a>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {d.dues.count > d.dues.items.length && <p className="mt-2 text-xs text-slate-500">Showing the largest {d.dues.items.length} of {d.dues.count}.</p>}
            </div>
          </div>
        </div>)}
      </Async>
    </>
  );
}
