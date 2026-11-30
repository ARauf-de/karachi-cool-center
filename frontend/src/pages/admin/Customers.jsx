import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Pencil, Trash2, Users, Phone, MapPin, Refrigerator, Download } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import DataTable from "../../components/admin/DataTable";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import Pagination from "../../components/ui/Pagination";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync, useDebounced } from "../../hooks/useAsync";
import { customerApi } from "../../services/customerApi";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import ApplianceForm from "../../components/admin/ApplianceForm";
import { initials, fmtDate, money, today } from "../../lib/format";
import { downloadCsv, fetchAll } from "../../lib/csv";

const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
const EMPTY = { customerName: "", customerPhone_no: "", customerAddress: "" };

export function CustomerForm({ open, onClose, customer, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF(customer ? { customerName: customer.customerName, customerPhone_no: customer.customerPhone_no, customerAddress: customer.customerAddress || "" } : EMPTY); setErrors({}); } }, [open, customer]);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };

  const save = async () => {
    const v = {};
    if (!f.customerName.trim()) v.customerName = "Name is required";
    if (!PHONE_RE.test(f.customerPhone_no.trim())) v.customerPhone_no = "Enter a valid phone number";
    setErrors(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const saved = customer ? await customerApi.update(customer._id, f) : await customerApi.create(f);
      toast.success(customer ? "Customer updated" : "Customer added");
      onSaved?.(saved); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={customer ? "Edit customer" : "Add customer"} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{customer ? "Save changes" : "Add customer"}</Button></>}>
      <div className="space-y-4">
        <Field label="Full name" required value={f.customerName} onChange={set("customerName")} error={errors.customerName} maxLength={100} />
        <Field label="Phone number" required type="tel" value={f.customerPhone_no} onChange={set("customerPhone_no")} error={errors.customerPhone_no} />
        <Field label="Address" as="textarea" value={f.customerAddress} onChange={set("customerAddress")} maxLength={300} />
      </div>
    </Modal>
  );
}

const Chips = ({ c }) => (c.appliances?.length ? (
  <div className="flex max-w-xs flex-wrap gap-1">
    {c.appliances.slice(0, 3).map((a) => <span key={a._id} className="rounded-full bg-frost-50 px-2 py-0.5 text-xs font-medium text-frost-700">{a.applianceName}{a.applianceCompany && a.applianceCompany !== "Unknown" ? ` · ${a.applianceCompany}` : ""}</span>)}
    {c.appliances.length > 3 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">+{c.appliances.length - 3}</span>}
  </div>
) : <span className="text-slate-400">—</span>);

export default function Customers() {
  const nav = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(search);
  const [form, setForm] = useState({ open: params.get("new") === "1", customer: null });
  const [applForm, setApplForm] = useState({ open: false, owner: null });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  useEffect(() => { if (params.get("new")) setParams({}, { replace: true }); }, []); // eslint-disable-line
  useEffect(() => { setPage(1); }, [dq]);

  const { data, loading, error, reload } = useAsync(() => customerApi.list({ search: dq, page, limit: 15 }), [dq, page]);

  const remove = async () => {
    setDeleting(true);
    try { await customerApi.remove(del._id); toast.success("Customer deleted"); setDel(null); reload(); }
    catch (e) { toast.error(e.message); setDel(null); } finally { setDeleting(false); }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows = await fetchAll(customerApi.list, { search: dq });
      downloadCsv(`customers-${today()}.csv`, ["Name", "Phone", "Address", "Appliances", "Repairs", "Amount due"],
        rows.map((c) => [c.customerName, c.customerPhone_no, c.customerAddress, (c.appliances || []).map((a) => a.applianceName).join(" + "), c.repairCount || 0, c.outstanding || 0]));
    } catch (e) { toast.error(e.message); } finally { setExporting(false); }
  };

  const actions = (c) => (
    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <button aria-label={`Add appliance for ${c.customerName}`} title="Add appliance" onClick={() => setApplForm({ open: true, owner: c })} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-frost-600"><Refrigerator className="h-4 w-4" /></button>
      <button aria-label={`Edit ${c.customerName}`} onClick={() => setForm({ open: true, customer: c })} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-frost-600"><Pencil className="h-4 w-4" /></button>
      {isAdmin && <button aria-label={`Delete ${c.customerName}`} onClick={() => setDel(c)} className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
    </div>
  );
  const cols = [
    { key: "name", header: "Customer", render: (c) => (
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-frost-100 to-frost-200 text-sm font-bold text-frost-700">{initials(c.customerName)}</div>
        <div className="min-w-0"><b className="block text-[15px] text-ink-900">{c.customerName}</b><span className="inline-flex items-center gap-1 text-sm text-slate-600"><Phone className="h-3.5 w-3.5 text-slate-400" /><span dir="ltr">{c.customerPhone_no}</span></span></div>
      </div>) },
    { key: "addr", header: "Address", render: (c) => <span className="line-clamp-2 max-w-[14rem] text-slate-600">{c.customerAddress || <span className="text-slate-300">—</span>}</span> },
    { key: "appl", header: "Appliances", render: (c) => <Chips c={c} /> },
    { key: "rep", header: "Repairs", className: "text-center", render: (c) => <span className="font-semibold text-slate-700">{c.repairCount || 0}</span> },
    { key: "due", header: "Due", className: "text-right", render: (c) => c.outstanding > 0 ? <b className="text-red-600">{money(c.outstanding)}</b> : <span className="text-slate-300">—</span> },
    { key: "act", header: "", className: "w-32 text-right", render: actions }
  ];

  return (
    <>
      <PageBar title="Customers" sub="Customers and their appliances, in one place" search={search} onSearch={setSearch} searchPlaceholder="Search name, phone, address or appliance"
        actions={<><Button variant="ghost" icon={Download} loading={exporting} onClick={exportCsv}>Export Excel (CSV)</Button><Button icon={Plus} onClick={() => setForm({ open: true, customer: null })}>Add customer</Button></>} />
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Users} title={dq ? "No matching customers" : "No customers yet"} message={dq ? "Try a different name or phone." : "Add your first customer to get started."} action={!dq && <Button icon={Plus} onClick={() => setForm({ open: true, customer: null })}>Add customer</Button>} /></div>}>
        {data && (<>
          <DataTable columns={cols} rows={data.items} onRowClick={(c) => nav(`/dashboard/customers/${c._id}`)}
            renderCard={(c) => (<div className="space-y-3">
              <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-frost-100 to-frost-200 font-bold text-frost-700">{initials(c.customerName)}</div><div className="min-w-0 flex-1"><p className="truncate font-bold text-ink-900">{c.customerName}</p><p className="flex items-center gap-1 text-sm text-slate-500"><Phone className="h-3.5 w-3.5" />{c.customerPhone_no}</p></div>{actions(c)}</div>
              {c.appliances?.length > 0 && <Chips c={c} />}
              {c.outstanding > 0 && <p className="text-sm font-semibold text-red-600">Due: {money(c.outstanding)}</p>}
              {c.customerAddress && <p className="flex gap-1.5 text-sm text-slate-500"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{c.customerAddress}</p>}
            </div>)} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
      <CustomerForm open={form.open} customer={form.customer} onClose={() => setForm((f) => ({ ...f, open: false }))} onSaved={reload} />
      <ApplianceForm open={applForm.open} fixedOwner={applForm.owner} onClose={() => setApplForm((f) => ({ ...f, open: false }))} onSaved={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={deleting} title="Delete customer?" message={`Delete ${del?.customerName}? Their appliances are removed too. Customers with repair history can’t be deleted.`} />
    </>
  );
}
