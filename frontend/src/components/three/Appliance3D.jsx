import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import { MODELS as META } from "./modelRegistry";

/* ------------------------------------------------------------------------------------------------
   Six procedural, animated 3D appliances (no model files => tiny payload, nothing to download):
   fridge · split AC · deep freezer · floor standing AC · water dispenser · water cooler.
   <Appliance3D kind="fridge" /> mounts a WebGL canvas only while it is on screen, and shows a static icon
   if WebGL is unavailable, so a 3D problem can never break the page.
   ------------------------------------------------------------------------------------------------ */

const sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WHITE = "#f1f5f9", STEEL = "#c9d3de", DARK = "#0b1627";

/* ---- tiny building blocks ------------------------------------------------------------------- */
const Mat = ({ c = WHITE, rough = 0.45, metal = 0.05, o = 1, e, ei = 0 }) => (
  <meshStandardMaterial color={c} roughness={rough} metalness={metal} transparent={o < 1} opacity={o} depthWrite={o >= 1}
    emissive={e || "#000000"} emissiveIntensity={ei} />
);
const B = ({ s, p = [0, 0, 0], r = [0, 0, 0], ...m }) => (<mesh position={p} rotation={r}><boxGeometry args={s} /><Mat {...m} /></mesh>);
const Cyl = ({ a, p = [0, 0, 0], r = [0, 0, 0], seg = 28, ...m }) => (<mesh position={p} rotation={r}><cylinderGeometry args={[a[0], a[1], a[2], seg]} /><Mat {...m} /></mesh>);
const Ball = ({ r = 0.05, p = [0, 0, 0], sc = [1, 1, 1], ...m }) => (<mesh position={p} scale={sc}><sphereGeometry args={[r, 20, 16]} /><Mat {...m} /></mesh>);
const RB = ({ s, p = [0, 0, 0], r = [0, 0, 0], radius = 0.08, c = WHITE, rough = 0.32, metal = 0.08, clear = 0.6 }) => (
  // the radius must stay below half of the thinnest side, otherwise the geometry turns inside-out
  <RoundedBox args={s} radius={Math.max(0.005, Math.min(radius, Math.min(...s) / 2 - 0.004))} smoothness={4} position={p} rotation={r}>
    <meshPhysicalMaterial color={c} roughness={rough} metalness={metal} clearcoat={clear} clearcoatRoughness={0.25} />
  </RoundedBox>
);

/* ---- soft cold-air / mist particles (fade in & out per particle through vertex colours) -------- */
let glow;
const glowTexture = () => {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(160,215,255,.55)");
  grd.addColorStop(1, "rgba(160,215,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(c);
  return glow;
};

function Particles({ count = 80, origin = [0, 0, 0], area = [1, 0.1, 0.1], vel = [0, -0.4, 0.3], life = 2.2, color = "#9ad6ff", size = 0.14, power, reduce }) {
  const ref = useRef();
  const tex = useMemo(glowTexture, []);
  const d = useMemo(() => {
    const rnd = () => Math.random();
    return {
      pos: new Float32Array(count * 3), col: new Float32Array(count * 3),
      age: Float32Array.from({ length: count }, () => rnd() * life),
      spd: Float32Array.from({ length: count }, () => 0.7 + rnd() * 0.6),
      bx: Float32Array.from({ length: count }, () => rnd() - 0.5),
      by: Float32Array.from({ length: count }, () => rnd() - 0.5),
      bz: Float32Array.from({ length: count }, () => rnd() - 0.5),
      ph: Float32Array.from({ length: count }, () => rnd() * 6.28)
    };
  }, [count, life]);
  const base = useMemo(() => new THREE.Color(color), [color]);

  useFrame((_, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const k = typeof power === "function" ? power() : 1; // 0..1 : how strongly the effect is "on"
    pts.visible = k > 0.02;
    if (!pts.visible) return;
    const step = reduce ? 0 : Math.min(dt, 0.05);
    for (let i = 0; i < count; i++) {
      d.age[i] += step;
      if (d.age[i] > life) { d.age[i] = 0; d.bx[i] = Math.random() - 0.5; d.by[i] = Math.random() - 0.5; d.bz[i] = Math.random() - 0.5; }
      const a = d.age[i] * d.spd[i], j = i * 3;
      d.pos[j] = origin[0] + d.bx[i] * area[0] + vel[0] * a + Math.sin(a * 2.4 + d.ph[i]) * 0.04;
      d.pos[j + 1] = origin[1] + d.by[i] * area[1] + vel[1] * a;
      d.pos[j + 2] = origin[2] + d.bz[i] * area[2] + vel[2] * a + Math.cos(a * 2.1 + d.ph[i]) * 0.03;
      const f = Math.sin(Math.PI * Math.min(1, d.age[i] / life)) * k;
      d.col[j] = base.r * f; d.col[j + 1] = base.g * f; d.col[j + 2] = base.b * f;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    pts.geometry.attributes.color.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={d.pos} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={d.col} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial map={tex} size={size} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
}

/* ===================================== 1. REFRIGERATOR ======================================= */
const FRIDGE_ITEMS = [
  [0, -0.45, "b", "#38bdf8"], [0, -0.22, "b", "#22c55e"], [0, 0.28, "x", "#f59e0b"], [0, 0.52, "x", "#ef4444"],
  [1, -0.4, "x", "#a78bfa"], [1, 0.1, "b", "#f97316"], [1, 0.42, "b", "#38bdf8"],
  [2, -0.3, "x", "#fde047"], [2, 0.22, "b", "#22c55e"]
];
const SHELVES = [-1.05, -0.45, 0.1];

function Fridge({ reduce }) {
  const W = 1.5, H = 3.3, D = 1.15, t = 0.07;
  const door = useRef(), lamp = useRef(), open = useRef(0);
  useFrame((s) => {
    const x = s.clock.elapsedTime % 9;
    open.current = reduce ? 0.7 : sm(x, 2.2, 3.4) - sm(x, 6.4, 7.6);
    if (door.current) door.current.rotation.y = -open.current * 1.25;
    if (lamp.current) lamp.current.intensity = 0.4 + open.current * 7;
  });
  return (
    <group>
      {/* cabinet shell (open at the front so the inside is real) */}
      <RB s={[W, H, t]} p={[0, 0, -D / 2 + t / 2]} radius={0.02} />
      <RB s={[t, H, D]} p={[-W / 2 + t / 2, 0, 0]} radius={0.02} />
      <RB s={[t, H, D]} p={[W / 2 - t / 2, 0, 0]} radius={0.02} />
      <RB s={[W, t, D]} p={[0, H / 2 - t / 2, 0]} radius={0.02} />
      <RB s={[W, t, D]} p={[0, -H / 2 + t / 2, 0]} radius={0.02} />
      <B s={[W - 2 * t, 0.06, D - 0.1]} p={[0, 0.6, -0.04]} c="#e2e8f0" />
      <B s={[W - 2 * t, 2.05, 0.01]} p={[0, -0.5, -D / 2 + t + 0.01]} c="#e8f4ff" e="#b9e2ff" ei={0.45} />
      {SHELVES.map((y) => <B key={y} s={[W - 2 * t - 0.04, 0.03, D - 0.3]} p={[0, y, 0.05]} c="#bfe6ff" o={0.4} />)}
      {FRIDGE_ITEMS.map(([sh, x, k, c], i) => k === "b"
        ? <Cyl key={i} a={[0.075, 0.085, 0.4]} p={[x, SHELVES[sh] + 0.215, 0.05]} c={c} rough={0.3} />
        : <B key={i} s={[0.3, 0.26, 0.3]} p={[x, SHELVES[sh] + 0.145, 0.05]} c={c} rough={0.6} />)}
      <B s={[W - 0.2, 0.3, D - 0.4]} p={[0, -1.4, 0.0]} c="#86efac" o={0.45} />
      <pointLight ref={lamp} position={[0, -0.4, 0.3]} color="#bfe9ff" distance={3.2} intensity={0.4} />

      {/* freezer door (fixed) */}
      <RB s={[W, 1.0, 0.09]} p={[0, 1.08, D / 2 + 0.045]} radius={0.04} />
      <Cyl a={[0.024, 0.024, 0.55]} p={[W / 2 - 0.14, 0.82, D / 2 + 0.13]} c={STEEL} metal={0.8} rough={0.25} />
      {/* fridge door (swings open on its left hinge) */}
      <group ref={door} position={[-W / 2, -0.525, D / 2 + 0.045]}>
        <RB s={[W, 2.12, 0.09]} p={[W / 2, 0, 0]} radius={0.04} />
        <Cyl a={[0.024, 0.024, 0.8]} p={[W - 0.14, 0.7, 0.09]} c={STEEL} metal={0.8} rough={0.25} />
        <B s={[W - 0.2, 0.05, 0.05]} p={[W / 2, -0.55, -0.07]} c="#e2e8f0" />
        <B s={[W - 0.2, 0.05, 0.05]} p={[W / 2, 0.1, -0.07]} c="#e2e8f0" />
      </group>
      <B s={[0.5, 0.05, 0.012]} p={[-0.3, 1.0, D / 2 + 0.095]} c="#94a3b8" metal={0.8} />
      <B s={[0.3, 0.1, 0.25]} p={[-0.6, -H / 2 - 0.05, 0.4]} c={DARK} />
      <B s={[0.3, 0.1, 0.25]} p={[0.6, -H / 2 - 0.05, 0.4]} c={DARK} />
      <Particles count={70} origin={[0, -0.7, D / 2 + 0.05]} area={[W - 0.3, 1.5, 0.3]} vel={[0.04, -0.3, 0.5]} life={2.4} power={() => open.current} reduce={reduce} />
    </group>
  );
}

/* ===================================== 2. SPLIT AC ========================================== */
function SplitAC({ reduce }) {
  const flap = useRef(), led = useRef();
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (flap.current) flap.current.rotation.x = reduce ? 0.6 : 0.4 + (Math.sin(t * 0.9) + 1) * 0.28;
    if (led.current) led.current.emissiveIntensity = reduce ? 1 : 0.8 + Math.sin(t * 3) * 0.7;
  });
  return (
    <group position={[0, 0.45, 0]}>
      <B s={[5.0, 2.4, 0.08]} p={[0, 0.0, -0.58]} c="#e5eaf0" rough={0.9} />
      <RB s={[3.5, 1.15, 0.95]} radius={0.16} />
      <RB s={[3.38, 0.78, 0.06]} p={[0, 0.12, 0.465]} radius={0.05} c="#e9f0f7" rough={0.25} clear={0.9} />
      <B s={[3.1, 0.14, 0.55]} p={[0, -0.5, 0.2]} c={DARK} rough={0.9} />
      <group ref={flap} position={[0, -0.5, 0.42]}>
        <B s={[3.05, 0.03, 0.36]} p={[0, 0, 0.18]} c="#dbe4ee" metal={0.35} rough={0.35} />
      </group>
      <mesh position={[1.25, 0.2, 0.5]}>
        <boxGeometry args={[0.42, 0.12, 0.02]} />
        <meshStandardMaterial ref={led} color="#06101e" emissive="#4fb0ff" emissiveIntensity={0.9} />
      </mesh>
      <Ball r={0.027} p={[1.6, 0.2, 0.5]} c="#7dffb2" e="#7dffb2" ei={1} sc={[1, 1, 0.3]} />
      <B s={[0.9, 0.012, 0.01]} p={[-0.9, 0.2, 0.5]} c="#8ccbff" e="#8ccbff" ei={0.6} />
      {/* copper + insulated refrigerant pipes going into the wall */}
      <Cyl a={[0.05, 0.05, 1.1]} r={[0, 0, Math.PI / 2]} p={[2.3, -0.1, -0.45]} c="#d97706" metal={0.8} rough={0.3} />
      <Cyl a={[0.085, 0.085, 1.1]} r={[0, 0, Math.PI / 2]} p={[2.3, -0.28, -0.45]} c="#e5e7eb" rough={0.8} />
      <Particles count={170} origin={[0, -0.9, 0.7]} area={[3.0, 0.15, 0.3]} vel={[0, -0.55, 0.4]} life={2.4} reduce={reduce} />
    </group>
  );
}

/* ===================================== 3. DEEP FREEZER ====================================== */
const FREEZER_ITEMS = [[-1.0, -0.2, 0.55, 0.36, 0.5, "#f97316"], [-0.4, 0.3, 0.5, 0.3, 0.45, "#22c55e"], [0.2, -0.3, 0.6, 0.34, 0.5, "#ef4444"],
  [0.8, 0.25, 0.5, 0.34, 0.4, "#a78bfa"], [1.15, -0.15, 0.4, 0.3, 0.4, "#fde047"], [-0.7, 0.35, 0.4, 0.26, 0.36, "#38bdf8"]];
const CRYSTALS = Array.from({ length: 16 }, (_, i) => [Math.sin(i * 12.9898) * 1.3, -1.0 + (i % 3) * 0.05, Math.cos(i * 78.233) * 0.5, 0.04 + (i % 4) * 0.015]);

function DeepFreezer({ reduce }) {
  const W = 3.1, D = 1.5, t = 0.08, topY = -0.4, floorY = -1.3;
  const lid = useRef(), open = useRef(0);
  useFrame((s) => {
    const x = s.clock.elapsedTime % 9;
    open.current = reduce ? 0.8 : sm(x, 2.0, 3.4) - sm(x, 6.4, 7.8);
    if (lid.current) lid.current.rotation.x = -open.current * 1.15;
  });
  return (
    <group>
      <RB s={[W, 1.2, t]} p={[0, -1.0, D / 2 - t / 2]} radius={0.02} />
      <RB s={[W, 1.2, t]} p={[0, -1.0, -D / 2 + t / 2]} radius={0.02} />
      <RB s={[t, 1.2, D]} p={[-W / 2 + t / 2, -1.0, 0]} radius={0.02} />
      <RB s={[t, 1.2, D]} p={[W / 2 - t / 2, -1.0, 0]} radius={0.02} />
      <B s={[W - 0.02, 0.04, D - 0.02]} p={[0, -1.58, 0]} c="#e2e8f0" />
      <B s={[W - 2 * t, 0.02, D - 2 * t]} p={[0, floorY, 0]} c="#d8efff" e="#9fd8ff" ei={0.4} />
      <B s={[W - 2 * t - 0.02, 0.9, 0.01]} p={[0, -0.85, -D / 2 + t + 0.01]} c="#e1f1ff" e="#b9e2ff" ei={0.3} />
      <B s={[0.01, 0.9, D - 2 * t - 0.02]} p={[-W / 2 + t + 0.01, -0.85, 0]} c="#e1f1ff" e="#b9e2ff" ei={0.3} />
      <B s={[0.01, 0.9, D - 2 * t - 0.02]} p={[W / 2 - t - 0.01, -0.85, 0]} c="#e1f1ff" e="#b9e2ff" ei={0.3} />
      {FREEZER_ITEMS.map(([x, z, sx, sy, sz, c], i) => <B key={i} s={[sx, sy, sz]} p={[x, floorY + sy / 2 + 0.01, z]} c={c} rough={0.65} />)}
      {CRYSTALS.map(([x, y, z, r], i) => <mesh key={i} position={[x, y + 0.2, z]}><icosahedronGeometry args={[r, 0]} /><Mat c="#ffffff" e="#bfe3ff" ei={0.6} o={0.9} /></mesh>)}
      <pointLight position={[0, -0.7, 0]} color="#bfe9ff" intensity={4} distance={3} />

      {/* hinged lid */}
      <group ref={lid} position={[0, topY, -D / 2]}>
        <RB s={[W + 0.04, 0.14, D + 0.04]} p={[0, 0.07, (D + 0.04) / 2]} radius={0.05} />
        <B s={[W - 0.2, 0.03, D - 0.2]} p={[0, -0.005, D / 2]} c="#e5e7eb" rough={0.9} />
        <Cyl a={[0.035, 0.035, 0.95]} r={[0, 0, Math.PI / 2]} p={[0, 0.17, D - 0.12]} c={STEEL} metal={0.85} rough={0.22} />
      </group>
      {/* front controls */}
      <Cyl a={[0.11, 0.11, 0.05]} r={[Math.PI / 2, 0, 0]} p={[-1.15, -0.75, D / 2 + 0.03]} c={DARK} metal={0.4} />
      <B s={[0.5, 0.05, 0.01]} p={[-0.7, -0.75, D / 2 + 0.01]} c="#94a3b8" metal={0.8} />
      <Ball r={0.035} p={[-0.45, -0.75, D / 2 + 0.03]} c="#ef4444" e="#ef4444" ei={1.2} />
      {[-1.3, 1.3].map((x) => <B key={x} s={[0.25, 0.1, 0.25]} p={[x, -1.65, 0.5]} c={DARK} />)}
      {[-1.3, 1.3].map((x) => <B key={"b" + x} s={[0.25, 0.1, 0.25]} p={[x, -1.65, -0.5]} c={DARK} />)}
      <Particles count={90} origin={[0, -0.5, 0.1]} area={[W - 0.6, 0.2, D - 0.5]} vel={[0, 0.35, 0.3]} life={2.3} power={() => open.current} reduce={reduce} />
    </group>
  );
}

/* ================================== 4. FLOOR STANDING AC ===================================== */
function FloorAC({ reduce }) {
  const W = 1.25, H = 3.2, D = 0.85;
  const flaps = useRef([]), led = useRef();
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    flaps.current.forEach((g, i) => { if (g) g.rotation.x = reduce ? -0.45 : -0.5 + Math.sin(t * 0.9 + i * 0.35) * 0.4; });
    if (led.current) led.current.emissiveIntensity = reduce ? 1 : 0.9 + Math.sin(t * 3) * 0.6;
  });
  return (
    <group position={[0, -0.02, 0]}>
      <RB s={[W, H, D]} radius={0.14} />
      <B s={[W - 0.1, 0.02, D - 0.1]} p={[0, H / 2 + 0.005, 0]} c={STEEL} metal={0.7} rough={0.3} />
      <B s={[0.95, 0.44, 0.1]} p={[0, 1.2, D / 2 - 0.03]} c={DARK} rough={0.9} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group key={i} ref={(el) => { flaps.current[i] = el; }} position={[0, 1.02 + i * 0.07, D / 2 + 0.01]}>
          <B s={[0.9, 0.03, 0.14]} p={[0, 0, 0.05]} c="#dbe4ee" metal={0.4} rough={0.35} />
        </group>
      ))}
      <mesh position={[0, 0.7, D / 2 + 0.012]}>
        <boxGeometry args={[0.72, 0.24, 0.02]} />
        <meshStandardMaterial ref={led} color="#06101e" emissive="#4fb0ff" emissiveIntensity={1} />
      </mesh>
      <Ball r={0.03} p={[0.45, 0.45, D / 2 + 0.02]} c="#7dffb2" e="#7dffb2" ei={1} sc={[1, 1, 0.3]} />
      <B s={[0.55, 0.012, 0.01]} p={[-0.1, 0.45, D / 2 + 0.012]} c="#8ccbff" e="#8ccbff" ei={0.6} />
      <B s={[0.98, 1.4, 0.02]} p={[0, -0.6, D / 2 + 0.005]} c={DARK} rough={0.9} />
      {Array.from({ length: 16 }, (_, i) => <B key={i} s={[0.9, 0.025, 0.035]} p={[0, -1.22 + i * 0.085, D / 2 + 0.025]} c="#cbd5e1" metal={0.5} rough={0.35} />)}
      {[-0.45, 0.45].map((x) => <B key={x} s={[0.2, 0.08, 0.5]} p={[x, -H / 2 - 0.04, 0]} c={DARK} />)}
      <Particles count={110} origin={[0, 1.15, D / 2 + 0.15]} area={[0.9, 0.2, 0.2]} vel={[0, -0.28, 0.75]} life={2.3} reduce={reduce} />
    </group>
  );
}

/* ================================== 5. WATER DISPENSER ======================================= */
function Dispenser({ reduce }) {
  const bubbles = useRef([]), stream = useRef(), hot = useRef(), cold = useRef();
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    bubbles.current.forEach((b, i) => {
      if (!b) return;
      const u = reduce ? (i + 1) / 8 : (t * 0.35 + i / 7) % 1;
      b.position.set(Math.sin(i * 2.3 + t * 1.3) * 0.16 * (0.4 + u), 0.75 + u * 1.3, Math.cos(i * 1.7 + t) * 0.12 * (0.4 + u));
      b.visible = u > 0.02;
    });
    const x = s.clock.elapsedTime % 6;
    const pour = reduce ? 0.8 : sm(x, 1, 1.4) - sm(x, 3.2, 3.5);
    if (stream.current) { stream.current.visible = pour > 0.03; stream.current.scale.y = Math.max(pour, 0.001); stream.current.position.y = 0.14 - 0.13 * pour; }
    if (hot.current) hot.current.emissiveIntensity = reduce ? 1.2 : 0.9 + Math.sin(t * 2.5) * 0.5;
    if (cold.current) cold.current.emissiveIntensity = reduce ? 1.2 : 0.9 + Math.sin(t * 2.5 + 1.5) * 0.5;
  });
  return (
    <group>
      <RB s={[1.25, 2.15, 1.0]} p={[0, -0.575, 0]} radius={0.1} />
      <B s={[1.1, 0.06, 0.9]} p={[0, -1.67, 0]} c={DARK} />
      <Cyl a={[0.3, 0.34, 0.1]} p={[0, 0.55, 0]} c="#1e3a5f" rough={0.5} />
      {/* upside-down bottle */}
      <group>
        <Cyl a={[0.17, 0.17, 0.25]} p={[0, 0.7, 0]} c="#7cc4ff" o={0.4} rough={0.15} />
        <Cyl a={[0.46, 0.17, 0.35]} p={[0, 0.995, 0]} c="#7cc4ff" o={0.35} rough={0.15} />
        <Cyl a={[0.46, 0.46, 0.9]} p={[0, 1.62, 0]} c="#7cc4ff" o={0.35} rough={0.15} />
        <Ball r={0.46} p={[0, 2.07, 0]} sc={[1, 0.45, 1]} c="#7cc4ff" o={0.35} rough={0.15} />
        <Cyl a={[0.43, 0.15, 0.3]} p={[0, 0.99, 0]} c="#38bdf8" o={0.6} rough={0.1} />
        <Cyl a={[0.43, 0.43, 0.8]} p={[0, 1.54, 0]} c="#38bdf8" o={0.6} rough={0.1} />
        {Array.from({ length: 8 }, (_, i) => (
          <group key={i} ref={(el) => { bubbles.current[i] = el; }}><Ball r={0.032 + (i % 3) * 0.008} c="#ffffff" o={0.85} e="#ffffff" ei={0.4} /></group>
        ))}
      </group>
      {/* control panel, taps, tray */}
      <RB s={[0.98, 0.82, 0.05]} p={[0, 0.07, 0.5]} radius={0.05} c="#1e293b" rough={0.4} clear={0.3} />
      {[[-0.25, "#ef4444"], [0.25, "#38bdf8"]].map(([x, c]) => (
        <group key={x} position={[x, 0.2, 0.56]}>
          <Cyl a={[0.045, 0.045, 0.22]} r={[Math.PI / 2, 0, 0]} p={[0, 0, 0.1]} c={STEEL} metal={0.8} rough={0.25} />
          <B s={[0.07, 0.08, 0.1]} p={[0, 0.07, 0.03]} c={c} />
          <Cyl a={[0.03, 0.025, 0.07]} p={[0, -0.04, 0.2]} c={STEEL} metal={0.8} rough={0.25} />
        </group>
      ))}
      <mesh position={[-0.25, 0.39, 0.54]}><sphereGeometry args={[0.028, 16, 12]} /><meshStandardMaterial ref={hot} color="#7f1d1d" emissive="#ef4444" emissiveIntensity={1} /></mesh>
      <mesh position={[0.25, 0.39, 0.54]}><sphereGeometry args={[0.028, 16, 12]} /><meshStandardMaterial ref={cold} color="#0c4a6e" emissive="#38bdf8" emissiveIntensity={1} /></mesh>
      <B s={[0.9, 0.04, 0.4]} p={[0, -0.45, 0.68]} c={DARK} />
      {Array.from({ length: 7 }, (_, i) => <B key={i} s={[0.8, 0.012, 0.025]} p={[0, -0.42, 0.52 + i * 0.045]} c="#94a3b8" metal={0.6} />)}
      <Cyl a={[0.1, 0.075, 0.3]} p={[0.25, -0.27, 0.76]} c="#e2e8f0" o={0.55} rough={0.2} />
      <mesh ref={stream} position={[0.25, 0.01, 0.76]}><cylinderGeometry args={[0.012, 0.012, 0.26, 10]} /><Mat c="#7cc4ff" o={0.8} e="#7cc4ff" ei={0.5} /></mesh>
      <RB s={[1.08, 0.85, 0.03]} p={[0, -1.15, 0.5]} radius={0.03} c="#e2e8f0" clear={0.3} />
      <B s={[0.32, 0.05, 0.04]} p={[0, -0.82, 0.53]} c="#94a3b8" metal={0.7} />
    </group>
  );
}

/* =================================== 6. WATER COOLER ========================================= */
function WaterCooler({ reduce }) {
  const stream = useRef([]), ripple = useRef([]), level = useRef(), led = useRef();
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    [0, 1].forEach((i) => {
      const x = (t + i * 2.2) % 5;
      const pour = reduce ? 0.8 : sm(x, 0.8, 1.2) - sm(x, 2.6, 3.0);
      const st = stream.current[i], rp = ripple.current[i];
      if (st) { st.visible = pour > 0.03; st.scale.y = Math.max(pour, 0.001); st.position.y = 0.33 - 0.225 * pour; }
      if (rp) { const k = reduce ? 0.5 : (t * 1.2 + i * 0.5) % 1; rp.visible = pour > 0.3; rp.scale.setScalar(0.5 + k * 1.6); rp.material.opacity = (1 - k) * 0.7; }
    });
    const lv = reduce ? 0.7 : 0.65 + Math.sin(t * 0.5) * 0.2;
    if (level.current) { level.current.scale.y = lv; level.current.position.y = -0.95 + 0.6 * lv; }
    if (led.current) led.current.emissiveIntensity = reduce ? 1 : 0.9 + Math.sin(t * 2.4) * 0.5;
  });
  return (
    <group>
      <RB s={[1.55, 2.3, 1.05]} p={[0, -0.47, 0]} radius={0.06} c={STEEL} metal={0.65} rough={0.28} clear={0.2} />
      <RB s={[1.63, 0.08, 1.13]} p={[0, 0.72, 0]} radius={0.04} c="#dde4ec" metal={0.7} rough={0.25} clear={0.2} />
      <Cyl a={[0.17, 0.2, 0.07]} p={[-0.45, 0.78, -0.1]} c="#94a3b8" metal={0.8} rough={0.25} />
      <B s={[1.32, 0.72, 0.02]} p={[0, 0.25, 0.53]} c="#334155" metal={0.6} rough={0.35} />
      <mesh position={[0, 0.58, 0.545]}><boxGeometry args={[0.42, 0.06, 0.012]} /><meshStandardMaterial ref={led} color="#06101e" emissive="#4fb0ff" emissiveIntensity={1} /></mesh>
      {[-0.35, 0.35].map((x, i) => (
        <group key={x} position={[x, 0.36, 0.55]}>
          <Cyl a={[0.045, 0.045, 0.24]} r={[Math.PI / 2, 0, 0]} p={[0, 0, 0.11]} c="#e5e7eb" metal={0.85} rough={0.2} />
          <Cyl a={[0.055, 0.055, 0.05]} p={[0, 0.06, 0.03]} c={i ? "#22c55e" : "#38bdf8"} rough={0.4} />
          <Cyl a={[0.03, 0.026, 0.06]} p={[0, -0.04, 0.22]} c="#e5e7eb" metal={0.85} rough={0.2} />
        </group>
      ))}
      <B s={[1.25, 0.05, 0.42]} p={[0, -0.15, 0.72]} c="#cbd5e1" metal={0.8} rough={0.22} />
      {Array.from({ length: 9 }, (_, i) => <B key={i} s={[1.1, 0.012, 0.02]} p={[0, -0.12, 0.56 + i * 0.045]} c="#64748b" metal={0.8} rough={0.3} />)}
      {[-0.35, 0.35].map((x, i) => (
        <group key={x}>
          <mesh ref={(el) => { stream.current[i] = el; }} position={[x, 0.1, 0.77]}><cylinderGeometry args={[0.013, 0.013, 0.45, 10]} /><Mat c="#9ad6ff" o={0.8} e="#7cc4ff" ei={0.5} /></mesh>
          <mesh ref={(el) => { ripple.current[i] = el; }} position={[x, -0.115, 0.77]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.06, 0.006, 8, 28]} /><meshBasicMaterial color="#c8e8ff" transparent opacity={0.6} depthWrite={false} />
          </mesh>
        </group>
      ))}
      <B s={[1.22, 0.7, 0.02]} p={[0, -1.1, 0.53]} c={DARK} rough={0.8} />
      {Array.from({ length: 9 }, (_, i) => <B key={i} s={[1.15, 0.03, 0.025]} p={[0, -1.38 + i * 0.07, 0.545]} c="#94a3b8" metal={0.8} rough={0.3} />)}
      {/* water-level tube on the side */}
      <Cyl a={[0.05, 0.05, 1.3]} p={[0.84, -0.35, 0.2]} c="#cfe8ff" o={0.35} rough={0.1} />
      <mesh ref={level} position={[0.84, -0.4, 0.2]}><cylinderGeometry args={[0.034, 0.034, 1.2, 14]} /><Mat c="#38bdf8" o={0.85} e="#38bdf8" ei={0.4} /></mesh>
      {[-0.6, 0.6].map((x) => <B key={x} s={[0.25, 0.08, 0.25]} p={[x, -1.66, 0.35]} c={DARK} />)}
      {[-0.6, 0.6].map((x) => <B key={"b" + x} s={[0.25, 0.08, 0.25]} p={[x, -1.66, -0.35]} c={DARK} />)}
      <Particles count={60} origin={[0, -1.2, 0.8]} area={[1.4, 0.2, 0.3]} vel={[0, -0.12, 0.3]} life={2.6} size={0.12} reduce={reduce} />
    </group>
  );
}

/* ----- registry ------------------------------------------------------------------------------ */
const SCENES = {
  fridge: { C: Fridge, scale: 0.95, tilt: 0.1, yaw: -0.45 },
  "split-ac": { C: SplitAC, scale: 0.78, tilt: 0.12, yaw: -0.35, floor: false },
  "deep-freezer": { C: DeepFreezer, scale: 0.98, tilt: 0.38, yaw: -0.4 },
  "floor-ac": { C: FloorAC, scale: 1.0, tilt: 0.1, yaw: -0.45 },
  dispenser: { C: Dispenser, scale: 0.84, tilt: 0.1, yaw: -0.45 },
  "water-cooler": { C: WaterCooler, scale: 1.0, tilt: 0.1, yaw: -0.45 }
};

function Stage({ kind, reduce }) {
  const M = SCENES[kind] || SCENES.fridge;
  const outer = useRef(), inner = useRef(), born = useRef(0);
  useFrame((s, dt) => {
    if (!outer.current) return;
    born.current = reduce ? 1 : Math.min(1, born.current + dt * 1.8);
    const e = 1 - Math.pow(1 - born.current, 3);
    outer.current.scale.setScalar(M.scale * (0.55 + 0.45 * e));
    outer.current.position.y = (1 - e) * -0.6;
    if (inner.current) inner.current.rotation.y = M.yaw + (reduce ? 0 : Math.sin(s.clock.elapsedTime * 0.45) * 0.4);
  });
  return (
    <>
      <group ref={outer}>
        <group rotation={[M.tilt, 0, 0]}>
          <group ref={inner} rotation={[0, M.yaw, 0]}><M.C reduce={reduce} /></group>
        </group>
      </group>
      {M.floor !== false && <ContactShadows position={[0, -1.7 * M.scale - 0.02, 0]} opacity={0.4} scale={9} blur={2.6} far={4} color="#02060d" />}
    </>
  );
}

function Controls() {
  const ref = useRef();
  useEffect(() => {
    // Let the page scroll vertically on phones; horizontal drags still rotate the model.
    const el = ref.current?.domElement;
    if (el) el.style.touchAction = "pan-y";
  }, []);
  return <OrbitControls ref={ref} enablePan={false} enableZoom={false} enableDamping minPolarAngle={Math.PI * 0.32} maxPolarAngle={Math.PI * 0.56}
    minAzimuthAngle={-1.1} maxAzimuthAngle={1.1} rotateSpeed={0.7} />;
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.warn("3D scene unavailable:", err?.message); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function Fallback({ kind }) {
  const Icon = (META[kind] || META.fridge).icon;
  return (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      <div className="absolute h-48 w-48 rounded-full bg-frost-500/30 blur-3xl" />
      <div className="relative grid h-32 w-32 place-items-center rounded-[2rem] border border-white/15 bg-white/10 text-frost-300 shadow-glow backdrop-blur"><Icon className="h-16 w-16" strokeWidth={1.3} /></div>
    </div>
  );
}

export default function Appliance3D({ kind = "fridge", label, className = "" }) {
  const reduce = useReducedMotion();
  const wrap = useRef(null);
  const [near, setNear] = useState(false);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") { setNear(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    const mq = window.matchMedia("(max-width: 640px)");
    const on = () => setSmall(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => { io.disconnect(); mq.removeEventListener("change", on); };
  }, []);

  return (
    <div ref={wrap} className={`relative isolate overflow-hidden ${className}`} role="img" aria-label={label || `Animated 3D model: ${kind}`}>
      <div className="pointer-events-none absolute inset-x-6 top-1/2 -z-10 h-40 -translate-y-1/2 rounded-full bg-frost-500/25 blur-[80px]" />
      {near && (
        <Boundary key={kind} fallback={<Fallback kind={kind} />}>
          <Canvas dpr={[1, small ? 1.5 : 1.8]} camera={{ position: [0, 1.5, small ? 10.5 : 9], fov: 34 }}
            frameloop={reduce ? "demand" : "always"} gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}>
            <ambientLight intensity={0.7} />
            <directionalLight position={[4, 6, 5]} intensity={2.3} />
            <pointLight position={[-4, 1, -2]} intensity={40} color="#4fb0ff" />
            <pointLight position={[0, -1.5, 4]} intensity={14} color="#9ad6ff" />
            <Suspense fallback={null}>
              <Stage key={kind} kind={kind} reduce={reduce} />
            </Suspense>
            <Controls />
          </Canvas>
        </Boundary>
      )}
      {!near && <Fallback kind={kind} />}
    </div>
  );
}
