// Tiny CSV exporter (opens in Excel / Google Sheets). A BOM keeps Urdu names readable in Excel.
// Cells starting with = + - @ are prefixed with ' so a spreadsheet never runs them as a formula.
const cell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s) && !/^\+?[\d\s()-]+$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadCsv(filename, header, rows) {
  const text = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const blob = new Blob(["﻿", text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Reads every page of a paged list API (100 per request), at most `maxPages` pages.
export async function fetchAll(listFn, query = {}, maxPages = 50) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await listFn({ ...query, page, limit: 100 });
    out.push(...(r.items || []));
    if (page >= (r.pages || 1)) break;
  }
  return out;
}
