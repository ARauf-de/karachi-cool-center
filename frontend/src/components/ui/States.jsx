import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import Button from "./Button";

export const Skeleton = ({ className = "", dark }) => <div className={`skeleton ${dark ? "dark-skeleton" : ""} ${className}`} aria-hidden="true" />;

export function ListSkeleton({ rows = 5 }) {
  return <div className="space-y-3" role="status" aria-label="Loading">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-frost-100 to-white text-frost-600 ring-1 ring-frost-200"><Icon className="h-7 w-7" /></div>
      <h3 className="text-base font-bold text-ink-900">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, dark }) {
  return (
    <div className={`flex flex-col items-center px-6 py-12 text-center ${dark ? "text-white" : ""}`} role="alert">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-500 ring-1 ring-red-100"><AlertTriangle className="h-6 w-6" /></div>
      <h3 className={`text-base font-bold ${dark ? "text-white" : "text-ink-900"}`}>Something went wrong</h3>
      <p className={`mt-1 max-w-sm text-sm ${dark ? "text-white/60" : "text-slate-500"}`}>{message}</p>
      {onRetry && <Button variant={dark ? "glass" : "ghost"} size="sm" icon={RefreshCw} className="mt-5" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

// Generic wrapper: loading -> error -> empty -> content
export function Async({ loading, error, empty, onRetry, skeleton, emptyState, children }) {
  if (loading) return skeleton || <ListSkeleton />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) return emptyState;
  return children;
}
