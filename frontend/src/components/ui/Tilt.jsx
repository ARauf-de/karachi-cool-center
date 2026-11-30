import { useRef } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

// Pointer-driven 3D tilt with a moving highlight. Disabled for reduced-motion and touch.
export default function Tilt({ children, className = "", max = 7 }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 20 });
  const ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 20 });
  const gx = useMotionValue(50), gy = useMotionValue(50);
  const glow = useMotionTemplate`radial-gradient(260px circle at ${gx}% ${gy}%, rgba(79,176,255,.22), transparent 70%)`;

  const move = (e) => {
    if (reduce || e.pointerType === "touch") return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * max * 2); rx.set((0.5 - py) * max * 2);
    gx.set(px * 100); gy.set(py * 100);
  };
  const leave = () => { rx.set(0); ry.set(0); };

  return (
    <div style={{ perspective: 900 }} className="group h-full">
      <motion.div ref={ref} onPointerMove={move} onPointerLeave={leave} style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
        whileHover={reduce ? undefined : { y: -6 }} className={`relative h-full ${className}`}>
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: glow }} />
        {children}
      </motion.div>
    </div>
  );
}
