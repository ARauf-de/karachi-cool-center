import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Phone, MapPin, Pencil, Plus, Refrigerator, ClipboardList, Calendar, Trash2, Wallet, Download, MessageCircle } from "lucide-react";
import { useAsync } from "../../hooks/useAsync";
import { customerApi } from "../../services/customerApi";
import { repairApi } from "../../services/repairApi";
import { Skeleton, ErrorState, EmptyState } from "../../components/ui/States";
import { ConfirmDialog } from "../../components/ui/Modal";
import { applianceApi } from "../../services/applianceApi";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { StatusBadge } from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { CustomerForm } from "./Customers";
import ApplianceForm from "../../components/admin/ApplianceForm";
import { initials, money, fmtDate, telHref, today, applianceNames } from "../../lib/format";
import { downloadCsv, fetchAll } from "../../lib/csv";
import { dueLink } from "../../lib/remind";
import { useSettings } from "../../context/SettingsContext";

export default function CustomerDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: c, loading, error, reload } = useAsync(() => customerApi.get(id), [id]);
  const { data: reps } = useAsync(() => repairApi.list({ customer: id, limit: 20 }), [id]);
  const [edit, setEdit] = useState(false);
  const [addApp, setAddApp] = useState(false);
  const [editApp, setEditApp] = useState(null);
  const [delApp, setDelApp] = useState(null);
  const toast = useToast();
  const { isAdmin } = useAuth();
  const { settings } = useSettings();
  const statement = async () => {
    try {
      const rows = await fetchAll(repairApi.list, { customer: id });
      downloadCsv(`statement-${(c.customerName || "customer").replace(/\W+/g, "-")}-${today()}.csv`, ["Bill no", "Date", "Appliance", "Status", "Total", "Paid", "Due"],
        rows.map((r) => [r.billNo || "", String(r.repairDate || "").slice(0, 10), applianceNames(r) || r.appliance?.applianceName, r.status, r.totalPayment, r.amountPaid, r.balanceDue || 0]));
    } catch (e) { toast.error(e.message); }
  };
  const removeApp = async () => { try { await applianceApi.remove(delApp._id); toast.success("Appliance deleted"); setDelApp(null); reload(); } catch (e) { toast.error(e.message); setDelApp(null); } };

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !c) return <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  return (
    <div className="space-y-6">
      <Link to="/dashboard/customers" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Customers</Link>
      <div className="flex flex-wrap items-center gap-5 rounded-3xl bg-gradient-to-br from-ink-900 to-ink-700 p-6 text-white shadow-deep">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-frost-400 to-frost-600 text-xl font-bold shadow-glow">{initials(c.customerName)}</div>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-extrabold">{c.customerName}</h2>
          <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/65">
            <a href={telHref(c.customerPhone_no)} className="inline-flex items-center gap-1.5 hover:text-white"><Phone className="h-4 w-4" />{c.customerPhone_no}</a>
            {c.customerAddress && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{c.customerAddress}</span>}
            <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4" />Since {fmtDate(c.createdAt)}</span>
            {c.outstanding > 0 && <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300"><Wallet className="h-4 w-4" />Due {money(c.outstanding)}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.outstanding > 0 && <Button as="a" href={dueLink(c.customerPhone_no, { name: c.customerName, due: c.outstanding, shop: settings.shopName })} target="_blank" rel="noreferrer" variant="glass" icon={MessageCircle}>Remind</Button>}
          <Button variant="glass" icon={Download} onClick={statement}>Statement</Button>
          <Button variant="glass" icon={Pencil} onClick={() => setEdit(true)}>Edit</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-ink-900">Appliances ({c.appliances.length})</h3><Button size="sm" variant="subtle" icon={Plus} onClick={() => setAddApp(true)}>Add</Button></div>
          {c.appliances.length === 0 ? <EmptyState icon={Refrigerator} title="No appliances" message="Add the AC or refrigerator this customer owns." /> : (
            <ul className="space-y-2.5">{c.appliances.map((a) => (
              <li key={a._id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-white text-frost-600 shadow-sm"><Refrigerator className="h-5 w-5" /></div>
                <div className="min-w-0"><p className="truncate font-semibold text-ink-900">{a.applianceName}</p><p className="truncate text-xs text-slate-500">{[a.applianceType, a.applianceCompany, a.applianceModel].filter((x) => x && x !== "Unknown").join(" · ")}</p></div>
                <div className="ml-auto flex shrink-0 gap-0.5">
                  <button aria-label="Edit appliance" onClick={() => setEditApp(a)} className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-frost-600"><Pencil className="h-4 w-4" /></button>
                  {isAdmin && <button aria-label="Delete appliance" onClick={() => setDelApp(a)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                </div>
              </li>))}</ul>
          )}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-ink-900">Repair history ({c.repairCount})</h3><Button size="sm" variant="subtle" icon={Plus} onClick={() => nav(`/dashboard/repairs?new=1&customer=${id}`)}>New repair</Button></div>
          {!reps || reps.items.length === 0 ? <EmptyState icon={ClipboardList} title="No repairs yet" /> : (
            <ul className="divide-y divide-slate-100">{reps.items.map((r) => (
              <li key={r._id}><Link to={`/dashboard/repairs/${r._id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50/70">
                <div className="min-w-0"><p className="truncate font-semibold text-ink-900">{r.appliance?.applianceName}</p><p className="truncate text-xs text-slate-500">{fmtDate(r.repairDate)} · {r.complaint}</p></div>
                <div className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={r.status} /><span className="text-xs font-semibold">{money(r.totalPayment)}{r.balanceDue > 0 && <span className="ml-1 text-red-600">(due {money(r.balanceDue)})</span>}</span></div>
              </Link></li>))}</ul>
          )}
        </section>
      </div>
      <CustomerForm open={edit} customer={c} onClose={() => setEdit(false)} onSaved={reload} />
      <ApplianceForm open={addApp} fixedOwner={c} onClose={() => setAddApp(false)} onSaved={reload} />
      <ApplianceForm open={!!editApp} appliance={editApp ? { ...editApp, owner: c } : null} onClose={() => setEditApp(null)} onSaved={reload} />
      <ConfirmDialog open={!!delApp} onClose={() => setDelApp(null)} onConfirm={removeApp} title="Delete appliance?" message={`Delete ${delApp?.applianceName}? Appliances with repair records can’t be deleted.`} />
    </div>
  );
}
