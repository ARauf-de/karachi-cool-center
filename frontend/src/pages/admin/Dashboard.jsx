import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Package, Users, Refrigerator, ClipboardList, Clock3, Loader, CheckCircle2, XCircle, Banknote, Inbox, ShieldCheck, Plus, UserPlus, ArrowRight, Wallet } from "lucide-react";
import Counter from "../../components/ui/Counter";
import { Badge, StatusBadge } from "../../components/ui/Badge";
import { Skeleton, ErrorState, EmptyState } from "../../components/ui/States";
import { useAsync } from "../../hooks/useAsync";
import { dashboardApi } from "../../services/dashboardApi";
import { AlertTriangle, CalendarClock, Boxes } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { money, fmtDate, initials, timeAgo } from "../../lib/format";

function Stat({ icon: Icon, label, value, format, tone = "frost", to, i }) {
  const tones = { frost: "from-frost-400 to-frost-600", amber: "from-amber-400 to-amber-600", blue: "from-blue-400 to-blue-600", green: "from-emerald-400 to-emerald-600", red: "from-rose-400 to-red-600", ink: "from-slate-600 to-ink-800" };
  const body = (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -4 }}
      className="relative h-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-deep">
      <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br opacity-10 ${tones[tone]}`} />
      <div className={`mb-4 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md ${tones[tone]}`}><Icon className="h-5 w-5" /></div>
      <p className="font-display text-2xl font-extrabold text-ink-900 sm:text-3xl"><Counter value={value} format={format} /></p>
      <p className="mt-0.5 text-sm text-slate-500">{label}</p>
    </motion.div>
  );
  return to ? <Link to={to} className="block h-full">{body}</Link> : body;
}

function StatusDonut({ byStatus }) {
  const items = [["pending", "#f59e0b", "Pending"], ["in-progress", "#3b82f6", "In progress"], ["completed", "#10b981", "Completed"], ["cancelled", "#ef4444", "Cancelled"]];
  const total = items.reduce((s, [k]) => s + (byStatus[k] || 0), 0);
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <svg viewBox="0 0 140 140" className="h-40 w-40 shrink-0 -rotate-90" role="img" aria-label="Repairs by status">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#eef2f7" strokeWidth="16" />
        {total > 0 && items.map(([k, color]) => {
          const len = ((byStatus[k] || 0) / total) * C;
          const el = <motion.circle key={k} cx="70" cy="70" r={R} fill="none" stroke={color} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />;
          off += len; return el;
        })}
        <text x="70" y="66" textAnchor="middle" className="rotate-90 fill-ink-900 font-display text-[22px] font-extrabold" style={{ transformOrigin: "70px 70px" }}>{total}</text>
        <text x="70" y="82" textAnchor="middle" className="fill-slate-400 text-[8px]" style={{ transformOrigin: "70px 70px", transform: "rotate(90deg)" }}>repairs</text>
      </svg>
      <ul className="w-full space-y-2.5 text-sm">
        {items.map(([k, color, label]) => (
          <li key={k} className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span><b className="text-ink-900">{byStatus[k] || 0}</b></li>
        ))}
      </ul>
    </div>
  );
}

function RevenueChart({ monthly }) {
  const max = Math.max(1, ...monthly.map((m) => m.revenue));
  return (
    <div>
      <div className="flex h-44 items-end gap-2 sm:gap-4" role="img" aria-label="Revenue for the last six months">
        {monthly.map((m, i) => (
          <div key={m.label} className="group flex flex-1 flex-col items-center justify-end gap-2" title={`${m.label}: ${money(m.revenue)} · ${m.repairs} repairs`}>
            <span className="text-[10px] font-semibold text-slate-400 opacity-0 transition group-hover:opacity-100">{money(m.revenue)}</span>
            <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(4, (m.revenue / max) * 100)}%` }} transition={{ duration: 0.8, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[44px] rounded-t-xl bg-gradient-to-t from-frost-600 to-frost-300 shadow-glow" />
            <span className="text-xs text-slate-500">{m.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Today at a glance + what needs attention. Loads on its own so a slow list never blocks the main numbers.
function Attention() {
  const { data: a } = useAsync(() => dashboardApi.alerts(), []);
  if (!a) return null;
  const items = [
    a.newRequests > 0 && { to: "/dashboard/requests", icon: Inbox, tone: "bg-amber-50 text-amber-700", text: `${a.newRequests} new online request${a.newRequests > 1 ? "s" : ""} waiting` },
    a.dues && a.dues.count > 0 && { to: "/dashboard/repairs", icon: Wallet, tone: "bg-red-50 text-red-700", text: `${money(a.dues.total)} still to collect on ${a.dues.count} bill${a.dues.count > 1 ? "s" : ""}` },
    a.lowParts.count > 0 && { to: "/dashboard/parts", icon: Boxes, tone: "bg-orange-50 text-orange-700", text: `${a.lowParts.count} spare part${a.lowParts.count > 1 ? "s" : ""} low: ${a.lowParts.items.slice(0, 3).map((p) => p.name).join(", ")}${a.lowParts.count > 3 ? "…" : ""}` },
    ...a.stuck.slice(0, 3).map((s) => ({ to: `/dashboard/repairs/${s._id}`, icon: Clock3, tone: "bg-slate-100 text-slate-700", text: `${s.customer || "Job"}${s.billNo ? ` (#${s.billNo})` : ""} still ${s.status} since ${fmtDate(s.since)}` })),
    ...a.expiring.slice(0, 3).map((s) => ({ to: `/dashboard/repairs/${s._id}`, icon: CalendarClock, tone: "bg-frost-50 text-frost-700", text: `${s.customer || "Warranty"}${s.billNo ? ` (#${s.billNo})` : ""}: warranty ends ${fmtDate(s.ends)}` }))
  ].filter(Boolean);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Today</p>
        <p className="mt-2 font-display text-3xl font-extrabold text-ink-900">{a.today.repairs} <span className="text-base font-semibold text-slate-500">new repair{a.today.repairs === 1 ? "" : "s"}</span></p>
        {a.today.received != null && <p className="mt-1 text-sm text-slate-600">Money received today: <b className="text-emerald-600">{money(a.today.received)}</b></p>}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:col-span-2">
        <p className="mb-3 flex items-center gap-2 text-sm font-bold text-ink-900"><AlertTriangle className="h-4 w-4 text-amber-500" />Needs your attention</p>
        {items.length === 0 ? <p className="text-sm text-slate-500">All clear. Nothing is waiting. 👍</p> : (
          <ul className="space-y-1.5">{items.map((it, i) => <li key={i}><Link to={it.to} className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-slate-50"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${it.tone}`}><it.icon className="h-4 w-4" /></span><span className="min-w-0 flex-1 truncate">{it.text}</span><ArrowRight className="h-4 w-4 shrink-0 text-slate-300" /></Link></li>)}</ul>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, loading, error, reload } = useAsync(() => dashboardApi.get(), []);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !d) return (
    <div className="space-y-6"><Skeleton className="h-24" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div></div>
  );

  const { totals: t, byStatus: b, revenue: r } = d;
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 to-ink-700 p-6 text-white shadow-deep sm:p-8">
        <div className="grid-lines absolute inset-0 opacity-50" /><div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-frost-500/30 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm text-white/60">Welcome back</p><h2 className="text-2xl font-extrabold sm:text-3xl">{user?.fullname}</h2></div>
          <div className="flex flex-wrap gap-2">
            <Link to="/dashboard/repairs?new=1" className="inline-flex h-10 items-center gap-2 rounded-xl bg-frost-500 px-4 text-sm font-semibold transition hover:bg-frost-400"><Plus className="h-4 w-4" />New repair</Link>
            <Link to="/dashboard/customers?new=1" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold transition hover:bg-white/20"><UserPlus className="h-4 w-4" />New customer</Link>
          </div>
        </div>
      </div>

      <Attention />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat i={0} icon={Users} label="Total customers" value={t.customers} to="/dashboard/customers" />
        <Stat i={1} icon={Refrigerator} label="Total appliances" value={t.appliances} tone="ink" to="/dashboard/customers" />
        <Stat i={2} icon={ClipboardList} label="Total repairs" value={t.repairs} to="/dashboard/repairs" />
        <Stat i={3} icon={Banknote} label="Revenue (completed)" value={r.total} format={(n) => money(n)} tone="green" />
        <Stat i={4} icon={Clock3} label="Pending" value={b.pending} tone="amber" to="/dashboard/repairs?status=pending" />
        <Stat i={5} icon={Loader} label="In progress" value={b["in-progress"]} tone="blue" to="/dashboard/repairs?status=in-progress" />
        <Stat i={6} icon={CheckCircle2} label="Completed" value={b.completed} tone="green" to="/dashboard/repairs?status=completed" />
        <Stat i={7} icon={XCircle} label="Cancelled" value={b.cancelled} tone="red" to="/dashboard/repairs?status=cancelled" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/dashboard/requests" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-frost-300"><div className="grid h-11 w-11 place-items-center rounded-xl bg-frost-50 text-frost-600"><Inbox className="h-5 w-5" /></div><div><p className="font-display text-xl font-extrabold">{t.newRequests}</p><p className="text-sm text-slate-500">New service requests</p></div></Link>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card"><div className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-600"><ShieldCheck className="h-5 w-5" /></div><div><p className="font-display text-xl font-extrabold">{t.warrantyClaims}</p><p className="text-sm text-slate-500">Warranty claims · {t.freeClaims ?? 0} done free</p></div></div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card"><div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Wallet className="h-5 w-5" /></div><div><p className="font-display text-xl font-extrabold">{money(r.outstanding)}</p><p className="text-sm text-slate-500">Outstanding · {money(r.collected)} collected</p></div></div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/dashboard/warranties" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-frost-300"><div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheck className="h-5 w-5" /></div><div><p className="font-display text-xl font-extrabold">{d.warranty?.active ?? 0}</p><p className="text-sm text-slate-500">Warranties running · {d.warranty?.expiring ?? 0} ending in 14 days</p></div></Link>
        <Link to="/dashboard/warranties" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-red-300"><div className="grid h-11 w-11 place-items-center rounded-xl bg-red-50 text-red-600"><ShieldCheck className="h-5 w-5" /></div><div><p className="font-display text-xl font-extrabold">{d.warranty?.expired ?? 0}</p><p className="text-sm text-slate-500">Warranties expired</p></div></Link>
        <Link to="/dashboard/products" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-frost-300"><div className="grid h-11 w-11 place-items-center rounded-xl bg-frost-50 text-frost-600"><Package className="h-5 w-5" /></div><div><p className="font-display text-xl font-extrabold">{d.products?.["in-stock"] ?? 0}</p><p className="text-sm text-slate-500">For sale · {d.products?.["to-buy"] ?? 0} to buy · {d.products?.sold ?? 0} sold</p></div></Link>
      </div>

      {((d.warranty?.expiringList?.length || 0) + (d.warranty?.recentlyExpired?.length || 0) > 0 || d.newRequestList?.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {(d.warranty?.expiringList?.length > 0 || d.warranty?.recentlyExpired?.length > 0) && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-ink-900">Warranty watch</h3><Link to="/dashboard/warranties" className="inline-flex items-center gap-1 text-sm font-semibold text-frost-600">All <ArrowRight className="h-3.5 w-3.5" /></Link></div>
              <ul className="divide-y divide-slate-100 text-sm">
                {[...(d.warranty.expiringList || []).map((x) => ({ ...x, exp: false })), ...(d.warranty.recentlyExpired || []).map((x) => ({ ...x, exp: true }))].slice(0, 8).map((x) => (
                  <li key={x._id}><Link to={`/dashboard/repairs/${x._id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50/70">
                    <span className="min-w-0"><b className="block truncate text-ink-900">{x.customer?.customerName} <span className="font-normal text-slate-400">· {x.appliance?.applianceName}</span></b><span className="text-xs text-slate-500">{x.exp ? "Expired" : "Ends"} {fmtDate(x.warrantyEndDate)}</span></span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${x.exp ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{x.exp ? "Expired" : "Ending soon"}</span>
                  </Link></li>
                ))}
              </ul>
            </section>
          )}
          {d.newRequestList?.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-ink-900">New requests</h3><Link to="/dashboard/requests" className="inline-flex items-center gap-1 text-sm font-semibold text-frost-600">All <ArrowRight className="h-3.5 w-3.5" /></Link></div>
              <ul className="divide-y divide-slate-100 text-sm">
                {d.newRequestList.map((r) => (
                  <li key={r._id}><Link to="/dashboard/requests" className="block py-2.5 hover:bg-slate-50/70"><div className="flex justify-between gap-2"><b className="truncate text-ink-900">{r.name}</b><span className="shrink-0 text-xs text-slate-400">{timeAgo(r.createdAt)}</span></div><p className="truncate text-xs text-slate-500">{r.applianceType} — {r.problem}</p></Link></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card"><h3 className="mb-5 font-bold text-ink-900">Repairs by status</h3><StatusDonut byStatus={b} /></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card"><h3 className="mb-5 font-bold text-ink-900">Revenue · last 6 months</h3><RevenueChart monthly={d.monthly} /></section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-ink-900">Recent repairs</h3><Link to="/dashboard/repairs" className="inline-flex items-center gap-1 text-sm font-semibold text-frost-600">All <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          {d.recentRepairs.length === 0 ? <EmptyState icon={ClipboardList} title="No repairs yet" message="Create your first repair to see it here." /> : (
            <ul className="divide-y divide-slate-100">
              {d.recentRepairs.map((r) => (
                <li key={r._id}><Link to={`/dashboard/repairs/${r._id}`} className="flex items-center justify-between gap-3 py-3 transition hover:bg-slate-50/70">
                  <div className="min-w-0"><p className="truncate font-semibold text-ink-900">{r.customer?.customerName || "Unknown"}</p><p className="truncate text-xs text-slate-500">{r.appliance?.applianceName} · {fmtDate(r.repairDate)}</p></div>
                  <div className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={r.status} /><span className="text-xs font-semibold text-slate-600">{money(r.totalPayment)}</span></div>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-ink-900">New customers</h3><Link to="/dashboard/customers" className="inline-flex items-center gap-1 text-sm font-semibold text-frost-600">All <ArrowRight className="h-3.5 w-3.5" /></Link></div>
          {d.recentCustomers.length === 0 ? <EmptyState icon={Users} title="No customers yet" /> : (
            <ul className="space-y-1">
              {d.recentCustomers.map((c) => (
                <li key={c._id}><Link to={`/dashboard/customers/${c._id}`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-50">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-frost-100 to-frost-200 text-sm font-bold text-frost-700">{initials(c.customerName)}</div>
                  <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink-900">{c.customerName}</p><p className="text-xs text-slate-500">{c.customerPhone_no}</p></div>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
