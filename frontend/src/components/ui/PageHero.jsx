import { motion } from "framer-motion";
export default function PageHero({ eyebrow, title, sub }) {
  return (
    <section className="relative overflow-hidden bg-ink-950 pb-16 pt-32 text-white sm:pb-20 sm:pt-40">
      <div className="grid-lines absolute inset-0" />
      <div className="absolute left-1/2 top-0 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-frost-500/20 blur-[100px]" />
      <div className="container-x relative">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-2xl">
          {eyebrow && <span className="eyebrow eyebrow-dark">{eyebrow}</span>}
          <h1 className="mt-4 text-4xl font-extrabold sm:text-5xl">{title}</h1>
          {sub && <p className="mt-4 text-lg text-white/65">{sub}</p>}
        </motion.div>
      </div>
    </section>
  );
}
