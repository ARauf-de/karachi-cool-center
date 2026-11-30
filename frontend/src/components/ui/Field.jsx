import { forwardRef, useId } from "react";

// Standard labelled field (admin forms).
export const Field = forwardRef(function Field({ label, error, hint, as = "input", children, className = "", ...rest }, ref) {
  const id = useId();
  const Comp = as;
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{rest.required && <span className="text-red-500"> *</span>}</label>}
      <Comp id={id} ref={ref} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined}
        className={`input ${error ? "input-error" : ""} ${as === "textarea" ? "min-h-[96px] resize-y" : ""}`} {...rest}>
        {children}
      </Comp>
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-e`} className="mt-1 text-xs font-medium text-red-600" role="alert">{error}</p>}
    </div>
  );
});

// Floating-label field (public forms, dark or light surfaces).
export const FloatField = forwardRef(function FloatField({ label, error, tone = "light", as = "input", className = "", children, ...rest }, ref) {
  const id = useId();
  const Comp = as;
  const dark = tone === "dark";
  return (
    <div className={`group relative ${className}`}>
      <Comp id={id} ref={ref} placeholder=" " aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined}
        className={`peer w-full rounded-xl border px-4 pb-2.5 pt-6 text-[15px] outline-none transition focus:ring-4 ${as === "textarea" ? "min-h-[120px] resize-y" : "h-14"}
        ${dark ? "border-white/15 bg-white/[.06] text-white focus:border-frost-400 focus:ring-frost-400/20" : "border-slate-200 bg-white text-slate-900 focus:border-frost-500 focus:ring-frost-500/15"}
        ${error ? "!border-red-400" : ""}`} {...rest}>
        {children}
      </Comp>
      <label htmlFor={id}
        className={`pointer-events-none absolute left-4 top-2 origin-left rtl:left-auto rtl:right-4 rtl:origin-right text-[11px] font-medium uppercase tracking-wider transition-all
        peer-placeholder-shown:top-[1.1rem] peer-placeholder-shown:text-sm peer-placeholder-shown:normal-case peer-placeholder-shown:tracking-normal
        peer-focus:top-2 peer-focus:text-[11px] peer-focus:uppercase peer-focus:tracking-wider
        ${dark ? "text-white/50 peer-focus:text-frost-300" : "text-slate-500 peer-focus:text-frost-600"}`}>
        {label}
      </label>
      {error && <p id={`${id}-e`} className="mt-1.5 text-xs font-medium text-red-500" role="alert">{error}</p>}
    </div>
  );
});
