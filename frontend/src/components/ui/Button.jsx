import { forwardRef } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "bg-gradient-to-b from-frost-400 to-frost-600 text-white shadow-glow hover:from-frost-300 hover:to-frost-500",
  dark: "bg-ink-900 text-white hover:bg-ink-700 shadow-card",
  light: "bg-white text-ink-900 hover:bg-frost-50 shadow-card",
  ghost: "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
  glass: "border border-white/20 bg-white/10 text-white backdrop-blur hover:bg-white/20",
  danger: "bg-red-600 text-white hover:bg-red-500",
  subtle: "bg-slate-100 text-slate-700 hover:bg-slate-200"
};
const SIZES = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-sm", lg: "h-13 px-7 text-base py-3.5" };

// motion(Component) must not be created during render (it would remount on every render).
const motionCache = new Map();
const motionOf = (as) => {
  if (!as) return motion.button;
  if (!motionCache.has(as)) motionCache.set(as, motion(as));
  return motionCache.get(as);
};

const Button = forwardRef(function Button({ variant = "primary", size = "md", loading, icon: Icon, as, children, className = "", disabled, ...rest }, ref) {
  const Comp = motionOf(as);
  return (
    <Comp ref={ref} whileTap={{ scale: 0.97 }} whileHover={{ y: -1 }}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </Comp>
  );
});
export default Button;
