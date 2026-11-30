import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Wrench, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";
import PageBar from "../../components/admin/PageBar";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Async, EmptyState, Skeleton } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { serviceApi } from "../../services/serviceApi";
import { useToast } from "../../context/ToastContext";
import { money } from "../../lib/format";

const EMPTY = { serviceType: "", servicePayment: "", description: "", isActive: true };

function ServiceForm({ open, onClose, service, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setErrors({}); setF(service ? { serviceType: service.serviceType, servicePayment: String(service.servicePayment), description: service.description || "", isActive: service.isActive } : EMPTY); } }, [open, service]);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };
  const save = async () => {
    const v = {};
    if (!f.serviceType.trim()) v.serviceType = "Service name is required";
    const n = f.servicePayment === "" ? 0 : Number(f.servicePayment);
    if (!Number.isFinite(n) || n < 0) v.servicePayment = "Enter a number of 0 or more, or leave it blank";
    setErrors(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const body = { ...f, servicePayment: n };
      if (service) await serviceApi.update(service._id, body); else await serviceApi.create(body);
      toast.success(service ? "Service updated" : "Service created"); onSaved(); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={service ? "Edit service" : "New service"} size="sm" description={service ? "This list only gives names to pick from when making a bill. Existing bills are never changed." : "Add a service name you often use on bills."}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{service ? "Save changes" : "Create service"}</Button></>}>
      <div className="space-y-4">
        <Field label="Service name" required value={f.serviceType} onChange={set("serviceType")} error={errors.serviceType} maxLength={80} placeholder="e.g. AC gas refill" />
        <Field label="Suggested price (optional)" type="number" min="0" step="0.01" inputMode="decimal" value={f.servicePayment} onChange={set("servicePayment")} error={errors.servicePayment} hint="Only a hint when making a bill — you type the real amount for every customer. Never shown on the website." />
        <Field label="Description (shown on website)" as="textarea" value={f.description} onChange={set("description")} maxLength={300} />
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5">
          <span><span className="block text-sm font-semibold text-ink-900">Visible on website</span><span className="text-xs text-slate-500">Hidden services stay available internally.</span></span>
          <input type="checkbox" checked={f.isActive} onChange={(e) => setF((p) => ({ ...p, isActive: e.target.checked }))} className="h-5 w-5 accent-frost-500" />
        </label>
      </div>
    </Modal>
  );
}

export default function ServicesAdmin() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => serviceApi.listManage(), []);
  const [form, setForm] = useState({ open: false, service: null });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const remove = async () => {
    setDeleting(true);
    try { await serviceApi.remove(del._id); toast.success("Service deleted"); setDel(null); reload(); }
    catch (e) { toast.error(e.message); } finally { setDeleting(false); }
  };
  const toggle = async (s) => {
    try { await serviceApi.update(s._id, { isActive: !s.isActive }); toast.success(s.isActive ? "Hidden from website" : "Now visible on website"); reload(); } catch (e) { toast.error(e.message); }
  };
  return (
    <>
      <PageBar title="Services" sub="Service names for the website and for quick picking on bills. Amounts are typed on each bill." actions={<Button icon={Plus} onClick={() => setForm({ open: true, service: null })}>New service</Button>} />
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.length === 0}
        skeleton={<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44" />)}</div>}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Wrench} title="No services yet" message="Add the services you offer and their prices." action={<Button icon={Plus} onClick={() => setForm({ open: true, service: null })}>New service</Button>} /></div>}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data?.map((s, i) => (
            <motion.article key={s._id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }} whileHover={{ y: -3 }}
              className={`flex flex-col rounded-2xl border bg-white p-5 shadow-card ${s.isActive ? "border-slate-200" : "border-dashed border-slate-300 opacity-80"}`}>
              <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-ink-900">{s.serviceType}</h3>{!s.isActive && <Badge>Hidden</Badge>}</div>
              <p className="mt-1 flex-1 text-sm text-slate-500">{s.description || "No description"}</p>
              <p className="mt-4 text-sm text-slate-500">{s.servicePayment > 0 ? <>Suggested price <b className="text-ink-900">{money(s.servicePayment)}</b></> : "No suggested price — amount typed on each bill"}</p>
              <div className="mt-4 flex gap-1 border-t border-slate-100 pt-3">
                <Button size="sm" variant="subtle" icon={Pencil} onClick={() => setForm({ open: true, service: s })}>Edit</Button>
                <Button size="sm" variant="subtle" icon={s.isActive ? EyeOff : Eye} onClick={() => toggle(s)}>{s.isActive ? "Hide" : "Show"}</Button>
                <button aria-label={`Delete ${s.serviceType}`} onClick={() => setDel(s)} className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            </motion.article>
          ))}
        </div>
      </Async>
      <ServiceForm open={form.open} service={form.service} onClose={() => setForm((f) => ({ ...f, open: false }))} onSaved={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={deleting} title="Delete service?" message={`Delete “${del?.serviceType}”? Past repairs keep its name and price. Consider hiding it instead.`} />
    </>
  );
}
