import Reveal from "./Reveal";
export default function SectionHead({ eyebrow, title, sub, center = true, dark }) {
  return (
    <Reveal className={`mb-12 max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      {eyebrow && <span className={`eyebrow ${dark ? "eyebrow-dark" : ""}`}>{eyebrow}</span>}
      <h2 className={`mt-4 text-3xl font-extrabold sm:text-4xl ${dark ? "text-white" : "text-ink-900"}`}>{title}</h2>
      {sub && <p className={`mt-3 text-base leading-relaxed ${dark ? "text-white/60" : "text-slate-500"}`}>{sub}</p>}
    </Reveal>
  );
}
