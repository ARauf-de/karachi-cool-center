import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Receipt } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import DataTable from "../../components/admin/DataTable";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import Pagination from "../../components/ui/Pagination";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync, useDebounced } from "../../hooks/useAsync";
import { expenseApi } from "../../services/expenseApi";
import { useToast } from "../../context/ToastContext";
import { money, fmtDate, today, toInputDate } from "../../lib/format";
import { downloadCsv, fetchAll } from "../../lib/csv";

const CATEGORIES = ["Parts / Spare", "Gas & Material", "Rent", "Salary", "Electricity", "Transport", "Tools", "Other"];
const BLANK = () => ({ title: "", amount: "", category: CATEGORIES[0], date: today(), note: "" });

function ExpenseForm({ open, onClose, expense, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK());
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setF(expense ? { title: expense.title, amount: String(expense.amount), category: expense.category, date: toInputDate(expense.date), note: expense.note || "" } : BLANK()); setErrors({}); }
  }, [open, expense]);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };
  const save = async () => {
    const v = {};
    if (!f.title.trim()) v.title = "Enter what it was for";
    if (!(Number(f.amount) > 0)) v.amount = "Amount must be more than 0";
    setErrors(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const body = { ...f, amount: Number(f.amount) };
      expense ? await expenseApi.update(expense._id, body) : await expenseApi.create(body);
      toast.success(expense ? "Expense updated" : "Expense saved");
      onSaved(); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={expense ? "Edit expense" : "Add expense"} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{expense ? "Save changes" : "Save expense"}</Button></>}>
      <div className="space-y-4">
        <Field label="What was it for?" required value={f.title} onChange={set("title")} error={errors.title} maxLength={100} placeholder="e.g. Compressor, gas cylinder, shop rent" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required type="number" inputMode="decimal" min="0" step="0.01" value={f.amount} onChange={set("amount")} error={errors.amount} />
          <Field label="Date" type="date" max={today()} value={f.date} onChange={set("date")} />
        </div>
        <Field label="Type" as="select" value={f.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Field>
        <Field label="Note (optional)" as="textarea" value={f.note} onChange={set("note")} maxLength={300} />
      </div>
    </Modal>
  );
}

export default function Expenses() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(search);
  const [form, setForm] = useState({ open: false, expense: null });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { setPage(1); }, [dq, category, from, to]);
  const q = { q: dq, category, from, to };
  const { data, loading, error, reload } = useAsync(() => expenseApi.list({ ...q, page, limit: 15 }), [dq, category, from, to, page]);

  const remove = async () => {
    setDeleting(true);
    try { await expenseApi.remove(del._id); toast.success("Expense deleted"); setDel(null); reload(); }
    catch (e) { toast.error(e.message); setDel(null); } finally { setDeleting(false); }
  };
  const exportCsv = async () => {
    try {
      const rows = await fetchAll(expenseApi.list, q);
      downloadCsv(`expenses-${today()}.csv`, ["Date", "Title", "Type", "Amount", "Note"], rows.map((e) => [toInputDate(e.date), e.title, e.category, e.amount, e.note]));
    } catch (e) { toast.error(e.message); }
  };

  const actions = (e) => (
    <div className="flex justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
      <button aria-label={`Edit ${e.title}`} onClick={() => setForm({ open: true, expense: e })} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-frost-600"><Pencil className="h-4 w-4" /></button>
      <button aria-label={`Delete ${e.title}`} onClick={() => setDel(e)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
    </div>
  );
  const cols = [
    { key: "d", header: "Date", render: (e) => <span className="text-slate-500">{fmtDate(e.date)}</span> },
    { key: "t", header: "Expense", render: (e) => <div><b className="text-ink-900">{e.title}</b>{e.note && <p className="max-w-xs truncate text-xs text-slate-500">{e.note}</p>}</div> },
    { key: "c", header: "Type", render: (e) => <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{e.category}</span> },
    { key: "a", header: "Amount", className: "text-right", render: (e) => <b>{money(e.amount)}</b> },
    { key: "x", header: "", className: "w-24 text-right", render: actions }
  ];

  return (
    <>
      <PageBar title="Expenses" sub="Everything the shop spends: parts, rent, salary…" search={search} onSearch={setSearch} searchPlaceholder="Search expenses"
        actions={<><Button variant="ghost" onClick={exportCsv}>Export Excel (CSV)</Button><Button icon={Plus} onClick={() => setForm({ open: true, expense: null })}>Add expense</Button></>}>
        <select className="input !h-9 !w-auto !py-0 text-sm" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by type"><option value="">All types</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <input type="date" className="input !h-9 !w-auto !py-0 text-sm" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <input type="date" className="input !h-9 !w-auto !py-0 text-sm" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </PageBar>
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Receipt} title="No expenses found" message="Add what the shop spends so Reports can show your real profit." action={<Button icon={Plus} onClick={() => setForm({ open: true, expense: null })}>Add expense</Button>} /></div>}>
        {data && (<>
          <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl bg-ink-900 px-5 py-3 text-white">
            <span className="text-sm text-white/70">Total (this list)</span><b className="font-display text-xl">{money(data.sum)}</b>
            <span className="flex flex-wrap gap-x-4 text-xs text-white/60">{data.byCategory.slice(0, 4).map((c) => <span key={c.category}>{c.category}: {money(c.amount)}</span>)}</span>
          </div>
          <DataTable columns={cols} rows={data.items}
            renderCard={(e) => (<div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2"><b className="text-ink-900">{e.title}</b><b>{money(e.amount)}</b></div>
              <p className="text-xs text-slate-500">{fmtDate(e.date)} · {e.category}</p>
              {e.note && <p className="text-sm text-slate-600">{e.note}</p>}
              {actions(e)}
            </div>)} />
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
      <ExpenseForm open={form.open} expense={form.expense} onClose={() => setForm((f) => ({ ...f, open: false }))} onSaved={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={deleting} title="Delete this expense?" message={del ? `${del.title} (${money(del.amount)}) will be removed from your reports.` : ""} confirmLabel="Delete" />
    </>
  );
}
