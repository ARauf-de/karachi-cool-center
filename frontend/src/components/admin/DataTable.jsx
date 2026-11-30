// Desktop: real table. Mobile: each row becomes a card (renderCard).
export default function DataTable({ columns, rows, rowKey = "_id", onRowClick, renderCard }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>{columns.map((c) => <th key={c.key} className={`px-5 py-3.5 ${c.className || ""}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r[rowKey]} onClick={onRowClick ? () => onRowClick(r) : undefined} className={`transition-colors hover:bg-frost-50/60 ${onRowClick ? "cursor-pointer" : ""}`}>
                {columns.map((c) => <td key={c.key} className={`px-5 py-4 align-middle ${c.className || ""}`}>{c.render ? c.render(r) : r[c.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((r) => (
          <div key={r[rowKey]} onClick={onRowClick ? () => onRowClick(r) : undefined} className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-card ${onRowClick ? "cursor-pointer active:bg-slate-50" : ""}`}>
            {renderCard(r)}
          </div>
        ))}
      </div>
    </>
  );
}
