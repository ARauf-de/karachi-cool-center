import { motion } from "framer-motion";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <section className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-ink-950 px-5 pb-12 pt-28">
      <div className="grid-lines absolute inset-0 -z-10" />
      <div className="absolute left-1/4 top-1/4 -z-10 h-96 w-96 rounded-full bg-frost-500/25 blur-[120px]" />
      <div className="absolute bottom-0 right-1/4 -z-10 h-80 w-80 rounded-full bg-cyan-400/10 blur-[110px]" />
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="glass w-full max-w-md rounded-3xl p-7 shadow-deep sm:p-9">
        <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-white/60">{subtitle}</p>}
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-white/55">{footer}</div>}
      </motion.div>
    </section>
  );
}
export const FormError = ({ children }) => children ? <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">{children}</div> : null;
