import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Package, Phone, ImagePlus, X, Eye, Tag, Video } from "lucide-react";
import PageBar from "../../components/admin/PageBar";
import Modal, { ConfirmDialog } from "../../components/ui/Modal";
import { Field } from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import Pagination from "../../components/ui/Pagination";
import { Badge } from "../../components/ui/Badge";
import { Async, EmptyState } from "../../components/ui/States";
import { useAsync, useDebounced } from "../../hooks/useAsync";
import { productApi } from "../../services/productApi";
import { compressImage } from "../../lib/compressImage";
import { uploadVideoDirect } from "../../lib/uploadVideo";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { money, fmtDate, telHref, toInputDate, today } from "../../lib/format";
import { assetUrl } from "../../lib/http";

const TABS = [["", "All"], ["to-buy", "To buy"], ["in-stock", "For sale"], ["sold", "Sold"], ["dropped", "Dropped"]];
const STATUS_TONE = { "to-buy": ["amber", "To buy"], "in-stock": ["blue", "For sale"], sold: ["green", "Sold"], dropped: ["slate", "Dropped"] };
const CHOICES = [["to-buy", "To buy (offered to us)"], ["in-stock", "In stock / for sale"], ["sold", "Sold"], ["dropped", "Dropped"]];
const TYPES = ["Split AC", "Window AC", "Floor Standing AC", "Refrigerator", "Deep Freezer", "Water Dispenser", "Water Cooler", "Washing Machine", "Other"];
const TECH = { inverter: "Inverter", "non-inverter": "Non-inverter", na: "Not applicable" };
const CONDITIONS = ["New", "Like new", "Good", "Fair", "Needs repair"];
const MAX_PHOTOS = 6;
const MAX_VIDEOS = 2;
const MAX_VIDEO_MB = 100;      // when Cloudinary is set up (direct upload)
const MAX_VIDEO_MB_LOCAL = 12; // without Cloudinary the video goes into the database

const BLANK = { productType: "Split AC", brand: "", model: "", technology: "non-inverter", capacity: "", condition: "Good", notes: "", status: "in-stock", sellerName: "", sellerPhone: "", buyPrice: "", buyDate: "", askingPrice: "", showOnWebsite: false, showPrice: true, buyerName: "", buyerPhone: "", soldPrice: "", soldDate: "" };
const toForm = (p) => ({ ...BLANK, ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, p[k] == null ? BLANK[k] : k.endsWith("Date") ? toInputDate(p[k]) : typeof BLANK[k] === "boolean" ? !!p[k] : String(p[k])])) });

function ProductForm({ open, onClose, product, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK);
  const [keep, setKeep] = useState([]);       // existing photos still attached
  const [added, setAdded] = useState([]);     // [{ file, preview }]
  const [keepV, setKeepV] = useState([]);      // existing videos still attached
  const [addedV, setAddedV] = useState([]);    // [{ file, preview }] videos waiting to be uploaded
  const [progress, setProgress] = useState(""); // "Uploading video 1 of 2 — 43%"
  const videoRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setAdded([]); setKeep(product?.photos || []); setKeepV(product?.videos || []); setAddedV([]); setProgress("");
    setF(product ? toForm(product) : { ...BLANK });
  }, [open, product]);
  useEffect(() => () => added.forEach((a) => URL.revokeObjectURL(a.preview)), [added]);
  useEffect(() => () => addedV.forEach((a) => URL.revokeObjectURL(a.preview)), [addedV]);

  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };
  const room = MAX_PHOTOS - keep.length - added.length;
  const roomV = MAX_VIDEOS - keepV.length - addedV.length;

  const pickVideos = (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, roomV));
    e.target.value = "";
    const ok = [];
    for (const file of files) {
      if (!/^video\/(mp4|webm|quicktime)$/.test(file.type)) { toast.error(`${file.name}: videos must be MP4, WebM or MOV`); continue; }
      if (file.size > MAX_VIDEO_MB * 1024 * 1024) { toast.error(`${file.name}: video is too big (max ${MAX_VIDEO_MB} MB). Record a shorter one.`); continue; }
      ok.push({ file, preview: URL.createObjectURL(file) });
    }
    if (ok.length) setAddedV((a) => [...a, ...ok]);
  };

  const pickFiles = async (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, room));
    e.target.value = "";
    if (!files.length) return;
    setCompressing(true);
    try {
      const out = [];
      for (const file of files) { const c = await compressImage(file); out.push({ file: c, preview: URL.createObjectURL(c) }); }
      setAdded((a) => [...a, ...out]);
    } catch (err) { toast.error(err.message); } finally { setCompressing(false); }
  };

  const save = async () => {
    const v = {};
    if (!f.brand.trim()) v.brand = "Brand is required";
    for (const k of ["askingPrice", "soldPrice", "buyPrice"]) if (f[k] !== "" && !(Number(f[k]) >= 0)) v[k] = "Enter a valid amount";
    setErrors(v); if (Object.keys(v).length) return;
    const fd = new FormData();
    Object.entries(f).forEach(([k, val]) => fd.append(k, typeof val === "boolean" ? String(val) : val));
    added.forEach((a) => fd.append("photos", a.file));
    if (product) fd.append("removePhotos", JSON.stringify((product.photos || []).filter((p) => !keep.some((k) => k.publicId === p.publicId)).map((p) => p.publicId)));
    if (product) fd.append("removeVideos", JSON.stringify((product.videos || []).filter((p) => !keepV.some((k) => k.publicId === p.publicId)).map((p) => p.publicId)));
    setBusy(true);
    try {
      // Videos: straight from this browser to Cloudinary when it is set up (no size problems);
      // otherwise (or if that fails) a small video travels with the form and is stored by the server.
      let sig = null;
      if (addedV.length) { try { sig = await productApi.signature(); } catch { sig = null; } }
      const direct = [];
      for (const [i, v] of addedV.entries()) {
        const label = `Uploading video ${i + 1} of ${addedV.length}`;
        let done = false;
        if (sig) {
          try { setProgress(`${label} — 0%`); direct.push(await uploadVideoDirect(v.file, sig, (p) => setProgress(`${label} — ${p}%`))); done = true; }
          catch (err) { if (v.file.size > MAX_VIDEO_MB_LOCAL * 1024 * 1024) throw err; }
        }
        if (!done) {
          if (v.file.size > MAX_VIDEO_MB_LOCAL * 1024 * 1024) throw new Error(`“${v.file.name}” is bigger than ${MAX_VIDEO_MB_LOCAL} MB. Videos above that need Cloudinary (keys in backend/.env).`);
          fd.append("videos", v.file);
        }
      }
      if (direct.length) fd.append("videoUploads", JSON.stringify(direct));
      setProgress(added.length || addedV.length ? "Saving…" : "");
      if (product) await productApi.update(product._id, fd); else await productApi.create(fd);
      toast.success(product ? "Product updated" : "Product added");
      onSaved(); onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); setProgress(""); }
  };

  const selling = f.status === "in-stock" || f.status === "sold";
  const profit = f.status === "sold" && f.soldPrice !== "" && f.buyPrice !== "" ? Number(f.soldPrice) - Number(f.buyPrice) : null;
  return (
    <Modal open={open} onClose={onClose} size="lg" title={product ? "Edit product" : "Add product"} description="Add any AC / fridge you have, with photos and videos. Tick “Show on the website” only if customers should see it."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={compressing} onClick={save}>{product ? "Save changes" : "Add product"}</Button></>}>
      <div className="space-y-5">
        <div>
          <span className="label">Status</span>
          <div className="grid grid-cols-2 gap-2">
            {CHOICES.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={f.status === k} onClick={() => setF((p) => ({ ...p, status: k }))} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${f.status === k ? "border-frost-500 bg-frost-50 text-frost-700" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>{label}</button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field as="select" label="Type" value={f.productType} onChange={set("productType")}>{[...new Set([f.productType, ...TYPES])].map((t) => <option key={t}>{t}</option>)}</Field>
          <Field label="Brand" required value={f.brand} onChange={set("brand")} error={errors.brand} maxLength={60} placeholder="e.g. Haier, Dawlance, PEL" />
          <Field label="Model" value={f.model} onChange={set("model")} maxLength={60} placeholder="e.g. HSU-18HFCF" />
          <Field label="Capacity" value={f.capacity} onChange={set("capacity")} maxLength={30} placeholder="1 Ton, 1.5 Ton, 12 cu ft…" />
          <Field as="select" label="Inverter / non-inverter" value={f.technology} onChange={set("technology")}>{Object.entries(TECH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Field>
          <Field as="select" label="Condition" value={f.condition} onChange={set("condition")}>{[...new Set([f.condition, ...CONDITIONS].filter(Boolean))].map((t) => <option key={t}>{t}</option>)}</Field>
        </div>
        <Field label="Details / notes" as="textarea" value={f.notes} onChange={set("notes")} maxLength={600} placeholder="Age, what works, what is broken, accessories…" />

        <div>
          <span className="label">Photos ({keep.length + added.length}/{MAX_PHOTOS})</span>
          <div className="flex flex-wrap gap-2">
            {keep.map((p) => (
              <div key={p.publicId} className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200"><img src={assetUrl(p.url)} alt="" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setKeep((k) => k.filter((x) => x.publicId !== p.publicId))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3.5 w-3.5" /></button></div>
            ))}
            {added.map((a, i) => (
              <div key={a.preview} className="relative h-24 w-24 overflow-hidden rounded-xl border border-frost-300"><img src={a.preview} alt="" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setAdded((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3.5 w-3.5" /></button></div>
            ))}
            {room > 0 && (
              <button type="button" disabled={compressing} onClick={() => fileRef.current?.click()} className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:border-frost-400 hover:text-frost-600">
                <span className="flex flex-col items-center gap-1"><ImagePlus className="h-6 w-6" />{compressing ? "Wait…" : "Add photo"}</span></button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={pickFiles} />
          <p className="mt-1 text-xs text-slate-400">Photos are shrunk automatically before uploading.</p>
        </div>

        <div>
          <span className="label">Videos ({keepV.length + addedV.length}/{MAX_VIDEOS}) <span className="font-normal text-slate-400">— optional, MP4 / MOV / WebM</span></span>
          <div className="flex flex-wrap gap-2">
            {keepV.map((v) => (
              <div key={v.publicId} className="relative h-24 w-32 overflow-hidden rounded-xl border border-slate-200 bg-black"><video src={assetUrl(v.url)} className="h-full w-full object-cover" muted playsInline preload="metadata" controls />
                <button type="button" aria-label="Remove video" onClick={() => setKeepV((k) => k.filter((x) => x.publicId !== v.publicId))} className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"><X className="h-3.5 w-3.5" /></button></div>
            ))}
            {addedV.map((a, i) => (
              <div key={a.preview} className="relative h-24 w-32 overflow-hidden rounded-xl border border-frost-300 bg-black"><video src={a.preview} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 text-[10px] font-semibold text-white">{(a.file.size / 1048576).toFixed(1)} MB</span>
                <button type="button" aria-label="Remove video" onClick={() => setAddedV((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"><X className="h-3.5 w-3.5" /></button></div>
            ))}
            {roomV > 0 && (
              <button type="button" disabled={busy} onClick={() => videoRef.current?.click()} className="grid h-24 w-32 place-items-center rounded-xl border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-500 hover:border-frost-400 hover:text-frost-600">
                <span className="flex flex-col items-center gap-1"><Video className="h-6 w-6" />Add video</span></button>
            )}
          </div>
          <input ref={videoRef} type="file" accept="video/mp4,video/webm,video/quicktime" multiple className="hidden" onChange={pickVideos} />
          <p className="mt-1 text-xs text-slate-400">Keep videos short (under a minute). Large videos are sent straight to Cloudinary; without Cloudinary the limit is {MAX_VIDEO_MB_LOCAL} MB.</p>
          {progress && <p className="mt-2 rounded-lg bg-frost-50 px-3 py-2 text-sm font-medium text-frost-700" role="status">{progress}</p>}
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-ink-900">{f.status === "to-buy" ? "Offered by" : "Bought from"}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Seller name" value={f.sellerName} onChange={set("sellerName")} maxLength={100} />
            <Field label="Seller phone" type="tel" dir="ltr" value={f.sellerPhone} onChange={set("sellerPhone")} maxLength={30} />
            <Field label={f.status === "to-buy" ? "Price offered / agreed" : "Buy price"} type="number" min="0" value={f.buyPrice} onChange={set("buyPrice")} error={errors.buyPrice} />
            <Field label="Bought on" type="date" value={f.buyDate} onChange={set("buyDate")} />
          </div>
        </div>
        {selling && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-ink-900">Price &amp; website</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Asking price" type="number" min="0" value={f.askingPrice} onChange={set("askingPrice")} error={errors.askingPrice} />
              <div className="flex flex-col justify-end gap-2 pb-1 text-sm">
                <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-frost-500" checked={f.showOnWebsite} onChange={(e) => setF((p) => ({ ...p, showOnWebsite: e.target.checked }))} />Show on the website (“Used items”)</label>
                <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-frost-500" checked={f.showPrice} onChange={(e) => setF((p) => ({ ...p, showPrice: e.target.checked }))} />Show the price on the website</label>
              </div>
            </div>
            {f.status === "sold" && (
              <div className="grid gap-4 border-t border-slate-200 pt-3 sm:grid-cols-2">
                <Field label="Buyer name" value={f.buyerName} onChange={set("buyerName")} maxLength={100} />
                <Field label="Buyer phone" type="tel" dir="ltr" value={f.buyerPhone} onChange={set("buyerPhone")} maxLength={30} />
                <Field label="Sold price" type="number" min="0" value={f.soldPrice} onChange={set("soldPrice")} error={errors.soldPrice} />
                <Field label="Sold on" type="date" value={f.soldDate} onChange={set("soldDate")} />
                {profit != null && <p className={`self-center rounded-xl px-3 py-2 text-sm font-semibold sm:col-span-2 ${profit >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{profit >= 0 ? "Profit" : "Loss"}: {money(Math.abs(profit))}</p>}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function Products() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(search);
  const [form, setForm] = useState({ open: false, product: null });
  const [del, setDel] = useState(null);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { setPage(1); }, [dq, tab]);
  const { data, loading, error, reload } = useAsync(() => productApi.list({ status: tab, q: dq, page, limit: 18 }), [tab, dq, page]);

  const remove = async () => {
    setDeleting(true);
    try { await productApi.remove(del._id); toast.success("Product deleted"); setDel(null); reload(); }
    catch (e) { toast.error(e.message); setDel(null); } finally { setDeleting(false); }
  };
  const total = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <>
      <PageBar title="Products" sub="Your ACs, fridges and other items — add photos, model and price" search={search} onSearch={setSearch} searchPlaceholder="Search brand, model or type"
        actions={<Button icon={Plus} onClick={() => setForm({ open: true, product: null })}>Add product</Button>}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {TABS.map(([k, label]) => (
            <button key={k || "all"} onClick={() => setTab(k)} aria-pressed={tab === k} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${tab === k ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
              {label}{data ? <span className="ml-1.5 opacity-60">{k ? data.counts[k] : total}</span> : null}</button>
          ))}
        </div>
      </PageBar>
      {data?.summary && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[["Stock asking value", money(data.summary.stockAsking)], ["Money in stock (bought)", money(data.summary.stockInvested)], ["Sold so far", money(data.summary.soldTotal)], ["Profit on sold items", money(data.summary.profit), data.summary.profit < 0]].map(([l, v, neg]) => (
            <div key={l} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card"><p className="text-xs font-medium text-slate-500">{l}</p><p className={`mt-1 font-display text-lg font-extrabold ${neg ? "text-red-600" : "text-ink-900"}`}>{v}</p></div>
          ))}
        </div>
      )}
      <Async loading={loading && !data} error={error} onRetry={reload} empty={data && data.items.length === 0}
        emptyState={<div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Package} title="No products here" message="Add an AC or fridge a customer wants to sell, or one you have for sale." action={<Button icon={Plus} onClick={() => setForm({ open: true, product: null })}>Add product</Button>} /></div>}>
        {data && (<>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((p) => {
              const [tone, label] = STATUS_TONE[p.status] || ["slate", p.status];
              return (
                <article key={p._id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                  <div className="relative aspect-[4/3] bg-slate-100">
                    {p.photos?.[0] ? <img src={assetUrl(p.photos[0].url)} alt={`${p.brand} ${p.model}`} className="h-full w-full object-cover" loading="lazy" /> : <div className="grid h-full place-items-center text-slate-300"><Package className="h-12 w-12" /></div>}
                    <div className="absolute left-3 top-3 flex gap-1.5"><Badge tone={tone}>{label}</Badge>{p.showOnWebsite && p.status === "in-stock" && <Badge tone="green"><Eye className="h-3.5 w-3.5" />On website</Badge>}</div>
                    {(p.photos?.length > 1 || p.videos?.length > 0) && <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{[p.photos?.length > 1 ? `${p.photos.length} photos` : "", p.videos?.length ? `${p.videos.length} video${p.videos.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ")}</span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div><h3 className="font-bold text-ink-900">{p.brand} {p.model}</h3><p className="text-sm text-slate-500">{[p.productType, p.technology !== "na" ? TECH[p.technology] : "", p.capacity, p.condition].filter(Boolean).join(" · ")}</p></div>
                    <div className="space-y-0.5 text-sm">
                      {p.status === "in-stock" && <p><span className="text-slate-500">Asking:</span> <b>{p.askingPrice != null ? money(p.askingPrice) : "—"}</b></p>}
                      {p.status === "sold" && <p><span className="text-slate-500">Sold:</span> <b>{p.soldPrice != null ? money(p.soldPrice) : "—"}</b></p>}
                    </div>
                    {(p.sellerName || p.sellerPhone) && <p className="text-xs text-slate-500">{p.status === "to-buy" ? "Offered by" : "From"}: <b className="text-slate-700">{p.sellerName || "—"}</b>{p.sellerPhone && <a href={telHref(p.sellerPhone)} className="ml-1.5 inline-flex items-center gap-0.5 text-frost-600" dir="ltr"><Phone className="h-3 w-3" />{p.sellerPhone}</a>}{p.status === "to-buy" && p.buyPrice != null && <span className="ml-1.5">· offer {money(p.buyPrice)}</span>}</p>}
                    {p.status === "sold" && (p.buyerName || p.buyerPhone) && <p className="text-xs text-slate-500">Sold to: <b className="text-slate-700">{p.buyerName || "—"}</b>{p.buyerPhone && <a href={telHref(p.buyerPhone)} className="ml-1.5 inline-flex items-center gap-0.5 text-frost-600" dir="ltr"><Phone className="h-3 w-3" />{p.buyerPhone}</a>}{p.soldDate && <span className="ml-1.5">· {fmtDate(p.soldDate)}</span>}</p>}
                    {p.notes && <p className="line-clamp-2 text-xs text-slate-500">{p.notes}</p>}
                    <div className="mt-auto flex justify-end gap-1 pt-1">
                      <button aria-label="Edit product" onClick={() => setForm({ open: true, product: p })} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-frost-600"><Pencil className="h-4 w-4" /></button>
                      {isAdmin && <button aria-label="Delete product" onClick={() => setDel(p)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>)}
      </Async>
      <ProductForm open={form.open} product={form.product} onClose={() => setForm((f) => ({ ...f, open: false }))} onSaved={reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={deleting} title="Delete product?" message={`Delete ${del?.brand} ${del?.model}? Its photos are removed too.`} />
    </>
  );
}
