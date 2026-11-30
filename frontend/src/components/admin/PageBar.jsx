import { Search } from "lucide-react";
export default function PageBar({ title, sub, search, onSearch, searchPlaceholder = "Search…", actions, children }) {
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-2xl font-extrabold text-ink-900">{title}</h2>{sub && <p className="text-sm text-slate-500">{sub}</p>}</div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
      {(onSearch || children) && (
        <div className="flex flex-wrap items-center gap-3">
          {onSearch && (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => onSearch(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="input pl-10" />
            </div>
          )}
          {children}
        </div>
      )}
    </div>
  );
}
