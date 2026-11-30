import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Phone, Home as HomeIcon } from "lucide-react";
import { requestApi } from "../../services/requestApi";
import { useToast } from "../../context/ToastContext";
import { fmtDateTime, timeAgo, telHref } from "../../lib/format";

const POLL_MS = 15000;

// Short two-tone beep without any audio file.
const beep = () => {
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = new C(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.type = "sine"; g.gain.value = 0.08;
    o.frequency.setValueAtTime(880, ctx.currentTime); o.frequency.setValueAtTime(1175, ctx.currentTime + 0.15);
    o.start(); o.stop(ctx.currentTime + 0.32); o.onended = () => ctx.close();
  } catch { /* sound is optional */ }
};

// Bell in the dashboard header: shows every NEW website request (who, when, what problem), refreshes itself every
// 30 seconds and alerts (toast + beep + optional desktop notification) when new ones arrive.
export default function NotificationBell() {
  const toast = useToast();
  const [data, setData] = useState({ items: [], total: 0 });
  const [open, setOpen] = useState(false);
  const seen = useRef(null);   // ids already known, so only really new requests alert
  const box = useRef(null);
  const [perm, setPerm] = useState(typeof Notification !== "undefined" ? Notification.permission : "denied");

  const load = useCallback(async () => {
    try {
      const d = await requestApi.list({ status: "new", page: 1, limit: 10 });
      setData({ items: d.items, total: d.total });
      const ids = new Set(d.items.map((r) => r._id));
      if (seen.current) {
        const fresh = d.items.filter((r) => !seen.current.has(r._id));
        if (fresh.length) {
          beep();
          const r = fresh[0];
          const msg = fresh.length > 1 ? `${fresh.length} new service requests` : `New request: ${r.name} — ${r.applianceType}`;
          toast.info(msg);
          try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(msg, { body: r.problem?.slice(0, 120) }); } catch { /* ignore */ }
        }
      }
      seen.current = ids;
    } catch { /* offline: try again on the next tick */ }
  }, [toast]);

  useEffect(() => {
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    const vis = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  // Tab title shows the count, so a waiting request is visible even from another browser tab.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = data.total > 0 ? `(${data.total}) ${base}` : base;
    return () => { document.title = base; };
  }, [data.total]);

  const enable = async () => { try { setPerm(await Notification.requestPermission()); } catch { /* unsupported */ } };

  return (
    <div className="relative ml-auto" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${data.total} new`} aria-expanded={open} className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50">
        <Bell className="h-5 w-5" />
        {data.total > 0 && <span className="absolute -right-1 -top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{data.total > 99 ? "99+" : data.total}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-deep">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><p className="font-bold text-ink-900">New requests</p><span className="text-xs text-slate-500">{data.total} waiting</span></div>
          {data.items.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">No new requests.</p> : (
            <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
              {data.items.map((r) => (
                <li key={r._id} className="px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-2"><b className="truncate text-ink-900">{r.name}</b><span className="shrink-0 text-xs text-slate-400" title={fmtDateTime(r.createdAt)}>{timeAgo(r.createdAt)}</span></div>
                  <p className="text-xs font-semibold text-frost-700">{[r.applianceType, r.company, r.model].filter(Boolean).join(" · ")}{r.homeService && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700"><HomeIcon className="h-3 w-3" />Home service</span>}</p>
                  <p className="mt-0.5 line-clamp-2 text-slate-600">{r.problem}</p>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-400"><a href={telHref(r.phone)} className="inline-flex items-center gap-1 text-frost-600"><Phone className="h-3 w-3" />{r.phone}</a><span>{fmtDateTime(r.createdAt)}</span></div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
            <Link to="/dashboard/requests" onClick={() => setOpen(false)} className="text-sm font-semibold text-frost-600 hover:underline">Open all requests →</Link>
            {perm === "default" && typeof Notification !== "undefined" && <button type="button" onClick={enable} className="text-xs font-medium text-slate-500 hover:text-ink-900">Enable pop-up alerts</button>}
          </div>
        </div>
      )}
    </div>
  );
}
