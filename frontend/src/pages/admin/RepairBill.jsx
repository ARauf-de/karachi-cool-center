import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer, MessageCircle, Copy, Check, Share2, Pencil, Save, X } from "lucide-react";
import { useAsync } from "../../hooks/useAsync";
import { repairApi } from "../../services/repairApi";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import Button from "../../components/ui/Button";
import { Skeleton, ErrorState } from "../../components/ui/States";
import LineItemsEditor, { itemsFromRepair, itemsToPayload, lineAmount } from "../../components/admin/LineItemsEditor";
import { money, fmtDateLong, waHref, warrantyLength, digits, toInputDate, jobAppliances, applianceTitle } from "../../lib/format";
import { assetUrl } from "../../lib/http";

// Paper sizes of the bill book. `rows` = empty lines like the pad; `zoom` fits the screen layout onto the page when printing.
const PAPERS = {
  a5: { label: "A5 — normal bill book (148 × 210 mm)", page: "A5 portrait", margin: "8mm", rows: 8, zoom: 0.8, availH: 725, screen: "max-w-[640px]" },
  a4: { label: "A4 (210 × 297 mm)", page: "A4 portrait", margin: "10mm", rows: 14, zoom: 0.95, availH: 1040, screen: "max-w-[820px]" },
  "a5-landscape": { label: "A5 landscape (210 × 148 mm)", page: "A5 landscape", margin: "7mm", rows: 4, zoom: 0.7, availH: 500, screen: "max-w-[820px]" },
  "half-letter": { label: "Half letter (5.5 × 8.5 in)", page: "5.5in 8.5in", margin: "8mm", rows: 8, zoom: 0.8, availH: 748, screen: "max-w-[640px]" }
};
const paperOf = (k) => PAPERS[k] || PAPERS.a5;
const num = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

// Rows of the bill grid. With one appliance: just the lines. With two or more (fridge + AC): a bold heading per
// appliance followed by its own lines, like writing the jobs one under another on the paper pad.
function buildRows(items, apps) {
  if (apps.length < 2) return items.map((item) => ({ item }));
  const idOf = (i) => String(i.appliance?._id ?? i.appliance ?? "");
  const known = new Set(apps.map((a) => String(a._id)));
  const rows = [];
  const groups = [...apps.map((a) => ({ key: String(a._id), a })), { key: "", a: null }];
  const shown = groups.filter((g) => items.some((i) => (known.has(idOf(i)) ? idOf(i) : "") === g.key));
  for (const g of shown) {
    if (g.a || shown.length > 1) rows.push({ head: g.a ? [g.a.applianceName, g.a.applianceCompany !== "Unknown" ? g.a.applianceCompany : "", g.a.applianceModel !== "Unknown" ? g.a.applianceModel : ""].filter(Boolean).join(" ") : "Other work" });
    items.filter((i) => (known.has(idOf(i)) ? idOf(i) : "") === g.key).forEach((item) => rows.push({ item }));
  }
  return rows;
}

// Everything the bill needs, computed once and shared by the on-screen sheet, the print copy and the text version.
function useBill(r, s) {
  return useMemo(() => {
    const items = r.serviceItems || [];
    const hasWarranty = (r.warrantyMonths || 0) + (r.warrantyDays || 0) > 0;
    const covered = items.filter((i) => i.warrantyCovered !== false);
    const notCovered = items.filter((i) => i.warrantyCovered === false);
    const phones = [s.primaryPhone, s.secondaryPhone, s.whatsappNumber, s.whatsappNumber2].filter(Boolean)
      .filter((p, i, a) => a.findIndex((q) => digits(q) === digits(p)) === i).slice(0, 3);
    const wa = new Set([s.whatsappNumber, s.whatsappNumber2].filter(Boolean).map(digits));
    const done = r.status === "completed";
    const free = !!r.isWarrantyClaim && r.claimFree !== false;
    const party = r.billPartyName || r.customer?.customerName || "";
    const apps = jobAppliances(r);
    return {
      apps, rows: buildRows(items, apps),
      items, hasWarranty, covered, notCovered, phones, wa, done, free, party,
      owner: s.ownerName || "",
      starts: done && r.completedAt ? fmtDateLong(r.completedAt) : null,
      ends: r.warrantyEndDate ? fmtDateLong(r.warrantyEndDate) : null
    };
  }, [r, s]);
}

function billText(r, s, b) {
  const L = [];
  L.push(`*${s.shopName}*`, s.address, b.owner ? `Proprietor: ${b.owner}` : "", `Phone: ${b.phones.join(", ")}`, "");
  L.push(`*BILL No. ${r.billNo || "-"}*`, `Date: ${fmtDateLong(r.repairDate)}`, `Party: ${b.party}`, r.customer?.customerAddress ? `Address: ${r.customer.customerAddress}` : "");
  L.push(`Appliance: ${b.apps.map((a) => [a.applianceName, a.applianceCompany !== "Unknown" ? a.applianceCompany : "", a.applianceModel !== "Unknown" ? a.applianceModel : ""].filter(Boolean).join(" ")).join(" + ")}`, "", "*Details*");
  let n = 0;
  b.rows.forEach((row) => {
    if (row.head) { L.push(`_${row.head}_`); return; }
    const i = row.item; n += 1;
    L.push(`${n}. ${i.serviceType} — ${num(i.qty)} x ${num(i.rate)} = ${money(i.price)}${b.hasWarranty ? (i.warrantyCovered !== false ? " (warranty)" : " (no warranty)") : ""}`);
  });
  if (b.free) {
    L.push("", `*FREE REPAIR UNDER WARRANTY — nothing charged*${r.originalRepair?.billNo ? ` (warranty of Bill No. ${r.originalRepair.billNo})` : ""}`);
    if (r.warrantyClaimReason) L.push(`Reason: ${r.warrantyClaimReason}`);
    L.push(`Value of work: ${money(r.itemsTotal)}`);
  } else {
    L.push("", `*Total: ${money(r.totalPayment)}*`, `Paid: ${money(r.amountPaid)}`, r.balanceDue > 0 ? `*Balance due: ${money(r.balanceDue)}*` : "Fully paid — thank you!");
  }
  if (b.hasWarranty) {
    L.push("", `*Warranty: ${warrantyLength(r)}*`);
    L.push(b.ends ? `Valid from ${b.starts} until ${b.ends}` : "Starts when the job is completed");
    if (b.covered.length) L.push(`Covered: ${b.covered.map((i) => i.serviceType).join(", ")}`);
    if (b.notCovered.length) L.push(`Not covered: ${b.notCovered.map((i) => i.serviceType).join(", ")}`);
    if (r.warrantyTerms) L.push(`Conditions: ${r.warrantyTerms}`);
  }
  if (r.billNote) L.push("", r.billNote);
  L.push("", s.billFooterNote || `Thank you for choosing ${s.shopName}.`);
  return L.filter((x) => x !== undefined).join("\n");
}

// Looks like the shop's paper bill pad: header, address bar, Date / No., Party Name, Qty | Description | Rate | Amount grid.
// Faint fridge + window-AC drawing behind the bill text (prints very light, never hides the writing).
function Watermark() {
  const line = { fill: "none", stroke: "#0f4c75", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex select-none items-center justify-center gap-8 opacity-[0.07]" style={{ zIndex: -1 }}>
      <svg viewBox="0 0 120 200" className="h-[46%] max-h-[300px]" {...line}>
        <rect x="20" y="8" width="80" height="184" rx="8" /><line x1="20" y1="76" x2="100" y2="76" />
        <line x1="32" y1="28" x2="32" y2="56" /><line x1="32" y1="96" x2="32" y2="136" />
        <rect x="46" y="150" width="40" height="22" rx="3" /><line x1="34" y1="192" x2="34" y2="198" /><line x1="86" y1="192" x2="86" y2="198" />
      </svg>
      <svg viewBox="0 0 240 150" className="h-[34%] max-h-[220px]" {...line}>
        <rect x="10" y="22" width="220" height="100" rx="10" /><rect x="24" y="36" width="192" height="22" rx="4" />
        {[40, 56, 72, 88, 104].map((y) => <line key={y} x1="30" y1={y + 22} x2="150" y2={y + 22} />)}
        <circle cx="188" cy="92" r="22" /><path d="M188 72v40M168 92h40M174 78l28 28M202 78l-28 28" />
        <line x1="40" y1="126" x2="40" y2="140" /><line x1="200" y1="126" x2="200" y2="140" />
      </svg>
    </div>
  );
}

function Sheet({ r, s, b, paper, zoom, sheetRef }) {
  const P = paperOf(paper);
  const rows = Math.max(P.rows, b.rows.length);
  const bd = "border border-slate-500";
  return (
    <div ref={sheetRef} className={`bill-sheet relative isolate mx-auto w-full ${P.screen} bg-white p-4 text-[13px] leading-snug text-slate-900 sm:p-8`} dir="ltr" data-paper={paper} style={{ "--bill-zoom": zoom ?? P.zoom }}>
      <Watermark />
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {s.logoUrl && <img src={assetUrl(s.logoUrl)} alt="" className="h-12 w-12 object-contain" />}
            <h1 className="text-[22px] font-bold uppercase leading-tight tracking-wide text-slate-900 sm:text-[28px]">{s.shopName}</h1>
          </div>
          {s.billServicesLine && <p className="mt-1 rounded-sm border border-slate-700 px-2 py-1 text-center text-[10.5px] font-semibold leading-tight text-slate-700">{s.billServicesLine}</p>}
        </div>
        <div className="shrink-0 text-right">
          {b.owner && <><p className="text-[10px] font-semibold uppercase text-slate-500">Proprietor</p><p className="text-[13px] font-extrabold">{b.owner}</p></>}
          {b.phones.map((p) => <p key={p} className="text-[13px] font-extrabold tabular-nums">{p}{b.wa.has(digits(p)) && <span className="ml-1 text-[10px] font-semibold text-emerald-700">WA</span>}</p>)}
        </div>
      </header>
      <div className="mt-2 bg-slate-700 px-3 py-1.5 text-center text-[12.5px] font-bold text-white">{[s.address].filter(Boolean).join(" ")}</div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <p className="flex-1 border-b border-slate-700 pb-0.5 font-semibold">Date: <span className="ml-1 font-normal">{fmtDateLong(r.repairDate)}</span></p>
        <p className="text-right text-[15px] font-bold">Bill No. <span className="ml-1 text-[18px] italic text-slate-700">{r.billNo || "—"}</span></p>
      </div>
      <p className="mt-3 border-b border-slate-700 pb-0.5 font-semibold">Party Name: <span className="ml-1 font-normal">{b.party}</span>{r.customer?.customerPhone_no && <span className="ml-3 text-xs text-slate-500">{r.customer.customerPhone_no}</span>}</p>
      {r.customer?.customerAddress && <p className="mt-1.5 border-b border-slate-300 pb-0.5 text-xs"><b>Address:</b> {r.customer.customerAddress}</p>}
      {(b.apps.length > 0 || r.complaint) && (
        <p className="mt-1.5 whitespace-pre-line text-xs text-slate-600">
          {b.apps.length > 0 && <><b>Appliance:</b> {b.apps.map((a) => applianceTitle(a)).join("  +  ")}</>}
          {r.complaint && (b.apps.length > 1 ? <>{"\n"}<b>Problem:</b>{"\n"}{r.complaint}</> : <> &nbsp;<b>Problem:</b> {r.complaint}</>)}
        </p>
      )}

      <table className={`mt-3 w-full table-fixed border-collapse ${bd}`}>
        <thead>
          <tr className="bg-slate-100 text-[12px] font-bold text-slate-600">
            <th className={`${bd} w-[11%] py-1`}>Qty.</th><th className={`${bd} py-1`}>Description</th><th className={`${bd} w-[15%] py-1`}>Rate</th><th className={`${bd} w-[18%] py-1`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, n) => {
            const row = b.rows[n];
            if (row?.head) return (
              <tr key={n} className="h-[28px] bg-slate-50">
                <td className={bd} /><td className={`${bd} px-2 font-bold uppercase tracking-wide text-slate-700`}>{row.head}</td><td className={bd} /><td className={bd} />
              </tr>
            );
            const i = row?.item;
            return (
              <tr key={n} className="h-[28px]">
                <td className={`${bd} px-1 text-center tabular-nums`}>{i ? num(i.qty) : ""}</td>
                <td className={`${bd} px-2`}>{i && <>{i.serviceType}{b.hasWarranty && i.warrantyCovered !== false && <span className="ml-1 text-[10px] font-bold text-emerald-700">(W)</span>}</>}</td>
                <td className={`${bd} px-1 text-right tabular-nums`}>{i ? num(i.rate) : ""}</td>
                <td className={`${bd} px-2 text-right font-semibold tabular-nums`}>{i ? num(i.price) : ""}</td>
              </tr>
            );
          })}
          <tr className="h-9 font-bold">
            <td className={bd} /><td className={bd} />
            <td className={`${bd} text-center`}>Total</td>
            <td className={`${bd} px-2 text-right text-[14px] tabular-nums`}>{b.free ? <span className="text-[11px] font-extrabold text-emerald-700">FREE</span> : num(r.totalPayment)}</td>
          </tr>
        </tbody>
      </table>
      {b.hasWarranty && <p className="mt-1 text-[10px] text-slate-500"><b className="text-emerald-700">(W)</b> = covered by warranty</p>}

      {b.free ? (
        <div className="mt-3 break-inside-avoid rounded-md border-2 border-emerald-700 bg-emerald-50 p-3">
          <p className="text-[13px] font-extrabold uppercase text-emerald-800">Free repair under warranty — no money taken</p>
          <p className="mt-1 text-xs text-emerald-900">
            Done free of charge as a warranty claim{r.originalRepair?.billNo ? <> of earlier <b>Bill No. {r.originalRepair.billNo}</b></> : ""}{r.originalRepair?.repairDate ? <> ({fmtDateLong(r.originalRepair.repairDate)})</> : ""}.
            {r.warrantyClaimReason && <> Reason: {r.warrantyClaimReason}.</>} Value of work: {money(r.itemsTotal)}.
          </p>
        </div>
      ) : (
        <div className="ml-auto mt-3 w-full max-w-[18rem] space-y-1">
          {r.isWarrantyClaim && <p className="rounded bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800">Warranty claim — charged{r.originalRepair?.billNo ? ` (earlier Bill No. ${r.originalRepair.billNo})` : ""}</p>}
          <div className="flex justify-between"><span>Paid</span><b className="tabular-nums">{money(r.amountPaid)}</b></div>
          {(r.payments || []).length > 0 && (
            <ul className="space-y-0.5 pl-2 text-[11px] text-slate-500">
              {r.payments.map((p) => <li key={p._id} className="flex justify-between"><span>{fmtDateLong(p.date)}{p.note ? ` · ${p.note}` : ""}</span><span className="tabular-nums">{num(p.amount)}</span></li>)}
            </ul>
          )}
          <div className={`flex justify-between border-t border-slate-400 pt-1 font-bold ${r.balanceDue > 0 ? "text-red-600" : "text-emerald-700"}`}><span>{r.balanceDue > 0 ? "Balance due" : "Status"}</span><span className="tabular-nums">{r.balanceDue > 0 ? money(r.balanceDue) : "PAID"}</span></div>
        </div>
      )}

      {b.hasWarranty ? (
        <section className="mt-4 break-inside-avoid rounded-md border-2 border-slate-800 p-3">
          <p className="text-[12px] font-extrabold uppercase tracking-wider">Warranty</p>
          <div className="mt-1 grid gap-x-6 gap-y-0.5 sm:grid-cols-3">
            <p><span className="text-slate-500">Period: </span><b>{warrantyLength(r)}</b></p>
            <p><span className="text-slate-500">Starts: </span><b>{b.starts || "When job is completed"}</b></p>
            <p><span className="text-slate-500">Valid until: </span><b>{b.ends || "—"}</b></p>
          </div>
          <p className="mt-2"><b>Covered: </b>{b.covered.length ? b.covered.map((i) => i.serviceType).join(", ") : "—"}</p>
          {b.notCovered.length > 0 && <p className="mt-0.5"><b>Not covered: </b>{b.notCovered.map((i) => i.serviceType).join(", ")}</p>}
          {r.warrantyTerms && <p className="mt-2 text-[11px] leading-relaxed text-slate-600"><b className="text-slate-900">Conditions: </b>{r.warrantyTerms}</p>}
        </section>
      ) : null}
      {r.billNote && <p className="mt-3 whitespace-pre-line text-xs text-slate-700"><b>Note: </b>{r.billNote}</p>}

      <footer className="mt-8 flex items-end justify-between gap-6">
        <p className="max-w-sm text-[11px] text-slate-500">{s.billFooterNote || `Thank you for choosing ${s.shopName}.`}</p>
        <p className="text-sm font-semibold">Signature: <span className="inline-block w-44 border-b border-slate-700 align-bottom">&nbsp;</span></p>
      </footer>
    </div>
  );
}

export default function RepairBill() {
  const { id } = useParams();
  const { settings: s } = useSettings();
  const toast = useToast();
  const { data: r, loading, error, reload } = useAsync(() => repairApi.get(id), [id]);
  const [host, setHost] = useState(null);

  // A second copy of the sheet lives in <body> and is the only thing shown when printing / saving as PDF.
  useEffect(() => {
    const el = document.createElement("div");
    el.id = "bill-portal";
    document.body.appendChild(el);
    setHost(el);
    return () => { el.remove(); };
  }, []);
  // Old repairs have no number yet: give them the next one in the book automatically.
  useEffect(() => {
    if (r && !r.billNo) repairApi.assignBillNo(id).then(reload).catch(() => {});
  }, [r?._id, r?.billNo]); // eslint-disable-line
  useEffect(() => {
    if (!r) return undefined;
    const prev = document.title;
    document.title = `Bill ${r.billNo || ""} ${r.customer?.customerName || ""}`.trim();
    return () => { document.title = prev; };
  }, [r]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !r) return <Skeleton className="mx-auto h-[600px] max-w-3xl" />;
  if (!r) return null;
  return <BillView key={r._id} r={r} s={s} toast={toast} host={host} reload={reload} />;
}

function BillView({ r, s, toast, host, reload }) {
  const [copied, setCopied] = useState(false);
  const [paper, setPaper] = useState(PAPERS[s.billPaper] ? s.billPaper : "a5"); // default comes from Shop settings
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [d, setD] = useState({});
  const [lines, setLines] = useState([]);
  const sheetRef = useRef(null);
  const [fit, setFit] = useState(null); // zoom that makes the whole bill fit one page

  const startEdit = () => {
    setD({ billNo: String(r.billNo || ""), date: toInputDate(r.repairDate), party: r.billPartyName || "", note: r.billNote || "", months: String(r.warrantyMonths || 0), days: String(r.warrantyDays || 0), terms: r.warrantyTerms || "" });
    setLines(itemsFromRepair(r.serviceItems));
    setErr(""); setEditing(true);
  };

  // While editing, the sheet previews the unsaved changes live.
  const view = useMemo(() => {
    if (!editing) return r;
    const items = lines.filter((i) => i.serviceType.trim() || String(i.rate).trim())
      .map((i) => ({ serviceType: i.serviceType, qty: Number(i.qty) || 0, rate: Number(i.rate) || 0, price: lineAmount(i), warrantyCovered: i.warrantyCovered, appliance: i.appliance || undefined }));
    const itemsTotal = items.reduce((t, i) => t + i.price, 0);
    const free = r.isWarrantyClaim && r.claimFree !== false;
    const totalPayment = free ? 0 : itemsTotal;
    return {
      ...r, serviceItems: items, itemsTotal, totalPayment, balanceDue: Math.max(0, totalPayment - (r.amountPaid || 0)),
      billNo: d.billNo ? Number(d.billNo) : r.billNo, repairDate: d.date || r.repairDate, billPartyName: d.party, billNote: d.note,
      warrantyMonths: Number(d.months) || 0, warrantyDays: Number(d.days) || 0, warrantyTerms: d.terms
    };
  }, [editing, r, lines, d]);

  const b = useBill(view, s);
  // Measure the sheet as it looks on screen and pick the print zoom that puts the WHOLE bill (heading, lines, totals, warranty) on one page.
  const PP = paperOf(paper);
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el || el.offsetWidth < 560) { setFit(null); return; }
    const cs = getComputedStyle(el);
    const h = el.scrollHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    if (h > 0) setFit(Math.round(Math.max(0.42, Math.min(PP.zoom, (PP.availH / h) * 0.96)) * 1000) / 1000);
  }, [view, paper, s, b.rows.length, editing]); // eslint-disable-line
  const text = billText(view, s, b);
  const phone = r.customer?.customerPhone_no;
  const wa = waHref(phone, text);

  const save = async () => {
    const li = itemsToPayload(lines);
    if (li.error) return setErr(li.error);
    const no = Number(d.billNo);
    if (d.billNo !== "" && (!Number.isInteger(no) || no < 1)) return setErr("Bill number must be a whole number, 1 or more");
    if (!d.date) return setErr("Enter the date");
    setSaving(true);
    try {
      await repairApi.update(r._id, {
        items: li.payload, repairDate: d.date, billPartyName: d.party.trim(), billNote: d.note.trim(),
        ...(d.billNo !== "" ? { billNo: no } : {}),
        warrantyMonths: Number(d.months || 0), warrantyDays: Number(d.days || 0), warrantyTerms: d.terms
      });
      toast.success("Bill saved");
      setEditing(false);
      await reload();
    } catch (e) { setErr(e.message); } finally { setSaving(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); toast.success("Bill text copied"); setTimeout(() => setCopied(false), 2500); }
    catch { toast.error("Could not copy. Select the text on the bill manually."); }
  };
  const share = async () => { try { await navigator.share({ title: `Bill ${view.billNo || ""}`, text }); } catch { /* cancelled */ } };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={`/dashboard/repairs/${r._id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-ink-900"><ArrowLeft className="h-4 w-4" />Back to repair</Link>
        <div className="flex flex-wrap gap-2">
          {!editing && <Button variant="subtle" icon={Pencil} onClick={startEdit}>Edit bill</Button>}
          <select aria-label="Paper size" value={paper} onChange={(e) => setPaper(e.target.value)} className="input !h-10 !w-auto !py-0 text-sm">{Object.entries(PAPERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <Button icon={Printer} onClick={() => window.print()} disabled={editing} title={editing ? "Save the changes first" : undefined}>Print / Save as PDF</Button>
          {wa && !editing ? <Button as="a" href={wa} target="_blank" rel="noreferrer" variant="dark" icon={MessageCircle}>Send on WhatsApp</Button> : <Button variant="dark" icon={MessageCircle} disabled title={editing ? "Save the changes first" : "This customer has no phone number"}>Send on WhatsApp</Button>}
          <Button variant="ghost" icon={copied ? Check : Copy} onClick={copy}>{copied ? "Copied" : "Copy as text"}</Button>
          {typeof navigator !== "undefined" && navigator.share && <Button variant="ghost" icon={Share2} onClick={share}>Share…</Button>}
        </div>
      </div>

      {editing ? (
        <section className="space-y-4 rounded-2xl border-2 border-frost-300 bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-center justify-between"><h3 className="font-bold text-ink-900">Edit bill — changes show on the bill below</h3><button type="button" onClick={() => setEditing(false)} aria-label="Cancel editing" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label" htmlFor="b-no">Bill No.</label><input id="b-no" className="input" type="number" min="1" step="1" value={d.billNo} onChange={(e) => setD({ ...d, billNo: e.target.value })} /></div>
            <div><label className="label" htmlFor="b-date">Date</label><input id="b-date" className="input" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></div>
            <div><label className="label" htmlFor="b-party">Party name (blank = customer name)</label><input id="b-party" className="input" maxLength={100} value={d.party} placeholder={r.customer?.customerName} onChange={(e) => setD({ ...d, party: e.target.value })} /></div>
          </div>
          <LineItemsEditor items={lines} onChange={(l) => { setLines(l); setErr(""); }} appliances={jobAppliances(r)} showCover={(Number(d.months) || 0) + (Number(d.days) || 0) > 0} compact />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="b-m">Warranty months</label><input id="b-m" className="input" type="number" min="0" max="60" value={d.months} onChange={(e) => setD({ ...d, months: e.target.value })} /></div>
              <div><label className="label" htmlFor="b-d">Extra days</label><input id="b-d" className="input" type="number" min="0" max="3650" value={d.days} onChange={(e) => setD({ ...d, days: e.target.value })} /></div>
            </div>
            <div><label className="label" htmlFor="b-note">Note on the bill</label><input id="b-note" className="input" maxLength={500} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></div>
          </div>
          <div><label className="label" htmlFor="b-terms">Warranty conditions</label><textarea id="b-terms" className="input min-h-[70px]" maxLength={800} value={d.terms} onChange={(e) => setD({ ...d, terms: e.target.value })} /></div>
          {err && <p className="text-sm font-medium text-red-600" role="alert">{err}</p>}
          <div className="flex gap-2"><Button icon={Save} loading={saving} onClick={save}>Save bill</Button><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </section>
      ) : (
        <p className="rounded-xl bg-frost-50 p-3 text-sm text-frost-700">
          <b>Bill kaise bhejein:</b> “Edit bill” se kuch bhi change karein, phir “Print / Save as PDF” (printer mein <b>Save as PDF</b> chunein) ya “Send on WhatsApp” se {r.customer?.customerName || "customer"} ko bhej dein.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card"><Sheet r={view} s={s} b={b} paper={paper} zoom={fit ?? undefined} sheetRef={sheetRef} /></div>
      {host && !editing && createPortal(<><style>{`@media print { @page { size: ${paperOf(paper).page}; margin: ${paperOf(paper).margin}; } }`}</style><Sheet r={view} s={s} b={b} paper={paper} zoom={fit ?? undefined} /></>, host)}
    </div>
  );
}
