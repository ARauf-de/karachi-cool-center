import { useEffect, useState } from "react";
import { History, ClipboardList, Package, Receipt, Boxes, Settings, UserCog, Banknote } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Pagination from "../../components/ui/Pagination";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync, useDebounced } from "../../hooks/useAsync";
import { activityApi } from "../../services/activityApi";
import { timeAgo } from "../../lib/format";

const ENTITIES = [["", "Everything"], ["repair", "Repairs"], ["product", "Products"], ["expense", "Expenses"], ["part", "Spare parts"], ["team", "Team"], ["settings", "Settings"]];
const ICON = { repair: ClipboardList, product: Package, expense: Receipt, part: Boxes, team: UserCog, settings: Settings };
const TONE = { created: "bg-emerald-50 text-emerald-600", deleted: "bg-red-50 text-red-600", payment: "bg-frost-50 text-frost-600", status: "bg-amber-50 text-amber-600", stock: "bg-violet-50 text-violet-600" };

// Who did what: the admin's record of every important change.
export default function Activity() {
  const [entity, setEntity] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(search);
  useEffect(() => { setPage(1); }, [entity, dq]);
  const { data, loading, error, reload } = useAsync(() => activityApi.list({ entity, q: dq, page, limit: 30 }), [entity, dq, page]);

  return (
    <>
      <PageBar title="Activity log" sub="Who changed what, kept for 180 days" search={search} onSearch={setSearch} searchPlaceholder="Search by person or detail">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
          {ENTITIES.map(([k, label]) => <button key={k || "all"} onClick={() => setEntity(k)} aria-pressed={entity === k} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${entity === k ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{label}</button>)}
        </div>
      </PageBar>
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={History} title="Nothing recorded yet" message="Changes made from now on (repairs, payments, products, expenses, stock) will show up here." /></div>}>
        {data && (<>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-card">
            {data.items.map((a) => { const Icon = a.action === "payment" ? Banknote : ICON[a.entity] || History; return (
              <li key={a._id} className="flex items-start gap-3 px-4 py-3">
                <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${TONE[a.action] || "bg-slate-100 text-slate-600"}`}><Icon className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-900">{a.summary || `${a.action} ${a.entity}`}</p>
                  <p className="text-xs text-slate-500">{a.userName || "System"} · {timeAgo(a.at)} · {new Date(a.at).toLocaleString()}</p>
                </div>
              </li>); })}
          </ul>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
    </>
  );
}
