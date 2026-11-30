import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Inbox, Phone, MapPin, Home as HomeIcon, ArrowRightCircle, PhoneCall, XCircle, Trash2 } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Button from "../../components/ui/Button";
import Pagination from "../../components/ui/Pagination";
import { ConfirmDialog } from "../../components/ui/Modal";
import { Badge } from "../../components/ui/Badge";
import { Async, EmptyState, ListSkeleton } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { requestApi } from "../../services/requestApi";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { fmtDateTime, timeAgo, telHref } from "../../lib/format";

const TONE = { new: "blue", contacted: "amber", converted: "green", dismissed: "slate" };
const TABS = ["", "new", "contacted", "converted", "dismissed"];

export default function Requests() {
  const toast = useToast();
  const nav = useNavigate();
  const { isAdmin } = useAuth();
  const [status, setStatus] = useState(""); // "All" first, so nothing a customer sent can be hidden by a filter
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState("");
  const [del, setDel] = useState(null);
  useEffect(() => { setPage(1); }, [status]);
  const { data, loading, error, reload } = useAsync(() => requestApi.list({ status, page, limit: 12 }), [status, page]);

  useEffect(() => { const id = setInterval(() => { if (!document.hidden) reload(); }, 20000); return () => clearInterval(id); }, [reload]);

  const act = async (key, fn, msg) => { setBusy(key); try { const r = await fn(); toast.success(msg); await reload(); return r; } catch (e) { toast.error(e.message); } finally { setBusy(""); } };
  const convert = async (r) => { const res = await act(`c${r._id}`, () => requestApi.convert(r._id), "Converted — customer, appliance and repair created"); if (res?.repairId) nav(`/dashboard/repairs/${res.repairId}`); };

  return (
    <>
      <PageBar title="Service requests" sub="Bookings submitted from the website">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {TABS.map((k) => {
            const c = data?.counts?.[k || "all"];
            return <button key={k || "all"} onClick={() => setStatus(k)} aria-pressed={status === k} className={`rounded-full px-3.5 py-1.5 text-sm font-medium capitalize transition ${status === k ? "bg-ink-900 text-white" : k === "new" && c > 0 ? "bg-blue-600 text-white ring-1 ring-blue-600" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{k || "All"}{c !== undefined && <span className="ml-1.5 opacity-70">{c}</span>}</button>;
          })}
        </div>
      </PageBar>
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0} skeleton={<ListSkeleton rows={4} />}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Inbox} title="Nothing here" message="Bookings sent from the website appear here by themselves (this page refreshes every 20 seconds). Sent a test and nothing shows? Check the backend terminal for errors." /></div>}>
        {data && (<>
          <div className="grid gap-4 lg:grid-cols-2">
            {data.items.map((r) => (
              <article key={r._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h3 className="truncate font-bold text-ink-900">{r.name}</h3><a href={telHref(r.phone)} className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-frost-600"><Phone className="h-3.5 w-3.5" />{r.phone}</a></div>
                  <div className="flex flex-col items-end gap-1"><Badge tone={TONE[r.status]} className="capitalize">{r.status}</Badge>{r.homeService && <Badge tone="amber"><HomeIcon className="h-3.5 w-3.5" />Home service</Badge>}</div>
                </div>
                <p className="mt-3 text-sm font-semibold text-ink-900">{[r.applianceType, r.company, r.model].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">{r.problem}</p>
                {r.address && <p className="mt-2 flex gap-1.5 text-xs text-slate-500"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{r.address}</p>}
                <p className="mt-2 text-xs text-slate-400">Received {fmtDateTime(r.createdAt)} · {timeAgo(r.createdAt)}</p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {r.status === "converted" ? (r.convertedRepair && <Button size="sm" variant="subtle" onClick={() => nav(`/dashboard/repairs/${r.convertedRepair}`)}>Open repair</Button>) : (<>
                    <Button size="sm" icon={ArrowRightCircle} loading={busy === `c${r._id}`} onClick={() => convert(r)}>Convert to repair</Button>
                    {r.status === "new" && <Button size="sm" variant="subtle" icon={PhoneCall} loading={busy === `k${r._id}`} onClick={() => act(`k${r._id}`, () => requestApi.setStatus(r._id, "contacted"), "Marked contacted")}>Contacted</Button>}
                    {r.status !== "dismissed" && <Button size="sm" variant="ghost" icon={XCircle} loading={busy === `d${r._id}`} onClick={() => act(`d${r._id}`, () => requestApi.setStatus(r._id, "dismissed"), "Dismissed")}>Dismiss</Button>}
                  </>)}
                  {isAdmin && <button aria-label="Delete request" onClick={() => setDel(r)} className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                </div>
              </article>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} loading={busy === "del"} title="Delete request?" message={`Delete the request from ${del?.name}?`}
        onConfirm={async () => { await act("del", () => requestApi.remove(del._id), "Request deleted"); setDel(null); }} />
    </>
  );
}
