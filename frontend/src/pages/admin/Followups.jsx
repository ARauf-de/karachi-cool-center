import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Phone, MessageCircle } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Pagination from "../../components/ui/Pagination";
import { Badge } from "../../components/ui/Badge";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { repairApi } from "../../services/repairApi";
import { useSettings } from "../../context/SettingsContext";
import { fmtDate, telHref, waHref, applianceNames } from "../../lib/format";

const OPTIONS = [3, 6, 9, 12];

// Customers whose last job is old: a friendly "service time" message brings repeat business.
export default function Followups() {
  const { settings: s } = useSettings();
  const [months, setMonths] = useState(6);
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [months]);
  const { data, loading, error, reload } = useAsync(() => repairApi.followups({ months, page, limit: 15 }), [months, page]);
  const msg = (r) => `Assalam-o-Alaikum ${r.customer?.customerName || ""},\n${s.shopName} ki taraf se: aap ke ${applianceNames(r) || "appliance"} ki aakhri service ${fmtDate(r.completedAt || r.repairDate)} ko hui thi. Ab service / cleaning ka waqt ho gaya hai. Zaroorat ho to bata dein, hum hazir hain. Shukriya!`;
  const monthsAgo = (r) => Math.max(1, Math.round((Date.now() - new Date(r.completedAt || r.repairDate).getTime()) / (30.4 * 86400000)));

  return (
    <>
      <PageBar title="Follow-ups" sub="Customers who have not come back for a while: send a service reminder">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Time since last job">
          {OPTIONS.map((m) => <button key={m} onClick={() => setMonths(m)} aria-pressed={months === m} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${months === m ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{m}+ months ago</button>)}
        </div>
      </PageBar>
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={CalendarClock} title="Nobody to follow up" message="Customers appear here when their last completed job is older than the chosen time." /></div>}>
        {data && (<>
          <ul className="space-y-3">
            {data.items.map((r) => (
              <li key={r._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
                <Link to={`/dashboard/customers/${r.customer?._id}`} className="min-w-0 flex-1">
                  <p className="font-bold text-ink-900">{r.customer?.customerName} <span className="font-normal text-slate-400">· {applianceNames(r) || r.appliance?.applianceName}</span></p>
                  <p className="text-xs text-slate-500">Last job {fmtDate(r.completedAt || r.repairDate)}{r.billNo ? ` · Bill #${r.billNo}` : ""}</p>
                </Link>
                <div className="flex items-center gap-2">
                  <Badge tone="amber">{monthsAgo(r)} months ago</Badge>
                  {r.customer?.customerPhone_no && <a href={telHref(r.customer.customerPhone_no)} aria-label="Call customer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-frost-600"><Phone className="h-4 w-4" /></a>}
                  {waHref(r.customer?.customerPhone_no, msg(r)) && <a href={waHref(r.customer.customerPhone_no, msg(r))} target="_blank" rel="noreferrer" aria-label="WhatsApp service reminder" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"><MessageCircle className="h-4 w-4" />Remind</a>}
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
    </>
  );
}
