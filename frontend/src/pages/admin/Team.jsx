import { useState } from "react";
import { UserCog, ShieldCheck, Check, Ban, Trash2 } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Button from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { ConfirmDialog } from "../../components/ui/Modal";
import { Async, EmptyState, ListSkeleton } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { teamApi } from "../../services/teamApi";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { initials, fmtDate } from "../../lib/format";
import { assetUrl } from "../../lib/http";

export default function Team() {
  const toast = useToast();
  const { user: me } = useAuth();
  const { data, loading, error, reload } = useAsync(() => teamApi.list(), []);
  const [busy, setBusy] = useState("");
  const [del, setDel] = useState(null);
  const act = async (key, fn, msg) => { setBusy(key); try { await fn(); toast.success(msg); await reload(); } catch (e) { toast.error(e.message); } finally { setBusy(""); } };
  const pending = (data || []).filter((u) => !u.isApproved);
  return (
    <>
      <PageBar title="Team" sub="Approve staff and manage roles" />
      {pending.length > 0 && <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><ShieldCheck className="h-5 w-5 shrink-0" /><span><b>{pending.length}</b> account{pending.length > 1 ? "s are" : " is"} waiting for approval.</span></div>}
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.length === 0} skeleton={<ListSkeleton rows={4} />} emptyState={<EmptyState icon={UserCog} title="No team members" />}>
        <div className="grid gap-4 md:grid-cols-2">
          {data?.map((u) => {
            const self = u._id === me._id;
            return (
              <article key={u._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center gap-3">
                  {u.profilePicture ? <img src={assetUrl(u.profilePicture)} alt="" className="h-12 w-12 rounded-full object-cover" /> : <div className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-frost-400 to-frost-600 font-bold text-white">{initials(u.fullname)}</div>}
                  <div className="min-w-0 flex-1"><p className="truncate font-bold text-ink-900">{u.fullname}{self && <span className="ml-2 text-xs font-medium text-slate-400">(you)</span>}</p><p className="truncate text-sm text-slate-500">{u.email}</p></div>
                  <div className="flex flex-col items-end gap-1"><Badge tone={u.role === "admin" ? "blue" : "slate"} className="capitalize">{u.role}</Badge><Badge tone={u.isApproved ? "green" : "amber"}>{u.isApproved ? "Approved" : "Pending"}</Badge></div>
                </div>
                <p className="mt-3 text-xs text-slate-400">@{u.username} · joined {fmtDate(u.createdAt)}</p>
                {!self && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    {u.isApproved
                      ? <Button size="sm" variant="ghost" icon={Ban} loading={busy === `a${u._id}`} onClick={() => act(`a${u._id}`, () => teamApi.update(u._id, { isApproved: false }), "Access revoked")}>Revoke</Button>
                      : <Button size="sm" icon={Check} loading={busy === `a${u._id}`} onClick={() => act(`a${u._id}`, () => teamApi.update(u._id, { isApproved: true }), "Account approved")}>Approve</Button>}
                    <Button size="sm" variant="subtle" loading={busy === `r${u._id}`} onClick={() => act(`r${u._id}`, () => teamApi.update(u._id, { role: u.role === "admin" ? "staff" : "admin" }), "Role updated")}>Make {u.role === "admin" ? "staff" : "admin"}</Button>
                    <button aria-label={`Remove ${u.fullname}`} onClick={() => setDel(u)} className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </Async>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} loading={busy === "del"} confirmLabel="Remove" title="Remove team member?" message={`Remove ${del?.fullname}? They will no longer be able to sign in.`}
        onConfirm={async () => { await act("del", () => teamApi.remove(del._id), "Member removed"); setDel(null); }} />
    </>
  );
}
