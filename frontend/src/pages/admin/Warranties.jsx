import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Phone, MessageCircle } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Pagination from "../../components/ui/Pagination";
import { Badge } from "../../components/ui/Badge";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { repairApi } from "../../services/repairApi";
import { useSettings } from "../../context/SettingsContext";
import { fmtDate, telHref, waHref, warrantyLength } from "../../lib/format";

const TABS = [["expiring", "Expiring in 14 days"], ["active", "All active"], ["expired", "Expired"]];
const daysLeft = (d) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);

export default function Warranties() {
  const { settings: s } = useSettings();
  const [tab, setTab] = useState("expiring");
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [tab]);
  const { data, loading, error, reload } = useAsync(() => repairApi.warranties({ state: tab, days: 14, page, limit: 15 }), [tab, page]);

  const msg = (r, expired) => expired
    ? `Hello ${r.customer?.customerName || ""}, the warranty on your ${r.appliance?.applianceName || "appliance"} (Bill No. ${r.billNo || "-"}) from ${s.shopName} ended on ${fmtDate(r.warrantyEndDate)}. For any service please contact us.`
    : `Hello ${r.customer?.customerName || ""}, the warranty on your ${r.appliance?.applianceName || "appliance"} (Bill No. ${r.billNo || "-"}) from ${s.shopName} ends on ${fmtDate(r.warrantyEndDate)}. If it has any problem, please contact us before then.`;

  return (
    <>
      <PageBar title="Warranties" sub="Which warranties are running, ending soon, or already finished">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Warranty filter">
          {TABS.map(([k, label]) => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${tab === k ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{label}</button>)}
        </div>
      </PageBar>
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={ShieldCheck} title="Nothing here" message="Warranties start when a repair that has a warranty is marked completed." /></div>}>
        {data && (<>
          <ul className="space-y-3">
            {data.items.map((r) => {
              const left = daysLeft(r.warrantyEndDate);
              const expired = left < 0;
              const wa = waHref(r.customer?.customerPhone_no, msg(r, expired));
              return (
                <li key={r._id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
                  <Link to={`/dashboard/repairs/${r._id}`} className="min-w-0 flex-1">
                    <p className="font-bold text-ink-900">{r.customer?.customerName} <span className="font-normal text-slate-400">· {r.appliance?.applianceName}</span></p>
                    <p className="text-xs text-slate-500">{r.billNo ? `Bill #${r.billNo} · ` : ""}Warranty {warrantyLength(r)} · {expired ? "ended" : "ends"} {fmtDate(r.warrantyEndDate)}</p>
                  </Link>
                  <div className="flex items-center gap-2">
                    {expired ? <Badge tone="red">Expired {-left} day{-left === 1 ? "" : "s"} ago</Badge> : <Badge tone={left <= 14 ? "amber" : "green"}>{left} day{left === 1 ? "" : "s"} left</Badge>}
                    {r.customer?.customerPhone_no && <a href={telHref(r.customer.customerPhone_no)} aria-label="Call customer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-frost-600"><Phone className="h-4 w-4" /></a>}
                    {wa && <a href={wa} target="_blank" rel="noreferrer" aria-label="Message on WhatsApp" className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"><MessageCircle className="h-4 w-4" /></a>}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
    </>
  );
}
