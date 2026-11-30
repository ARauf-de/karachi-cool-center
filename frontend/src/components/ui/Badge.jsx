import { CheckCircle2, Clock3, Loader, XCircle, ShieldCheck, ShieldOff } from "lucide-react";
import { STATUS, warrantyState } from "../../lib/format";

const TONES = {
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200"
};
const ICONS = { pending: Clock3, "in-progress": Loader, completed: CheckCircle2, cancelled: XCircle };

export function Badge({ tone = "slate", children, className = "" }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${TONES[tone]} ${className}`}>{children}</span>;
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: "slate" };
  const Icon = ICONS[status] || Clock3;
  return (
    <Badge tone={s.tone}>
      <Icon className={`h-3.5 w-3.5 ${status === "in-progress" ? "animate-spin [animation-duration:3s]" : ""}`} />{s.label}
    </Badge>
  );
}

export function WarrantyBadge({ repair }) {
  const w = warrantyState(repair);
  if (w.key === "none") return <Badge>No warranty</Badge>;
  const tone = { active: "green", expired: "red", pending: "amber" }[w.key];
  const Icon = w.key === "expired" ? ShieldOff : ShieldCheck;
  return <Badge tone={tone}><Icon className="h-3.5 w-3.5" />{w.label}</Badge>;
}
