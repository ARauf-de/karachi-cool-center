import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Float, RoundedBox } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";

/* Procedural AC unit (no external model files => tiny payload, no loading waterfall). */

function Louvres() {
  const slats = useMemo(() => Array.from({ length: 15 }, (_, i) => -1.4 + i * 0.2), []);
  return (
    <group position={[0, -0.47, 0.34]} rotation={[-0.55, 0, 0]}>
      {slats.map((x) => (
        <mesh key={x} position={[x, 0, 0]} castShadow>
          <boxGeometry args={[0.035, 0.34, 0.015]} />
          <meshStandardMaterial color="#c7d4e2" roughness={0.4} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function ACUnit({ reduce }) {
  const group = useRef();
  useFrame((state, dt) => {
    if (reduce || !group.current) return;
    const t = state.clock.elapsedTime;
    const k = 1 - Math.pow(0.001, dt); // frame-rate independent smoothing
    group.current.rotation.y += ((-0.42 + state.pointer.x * 0.38 + Math.sin(t * 0.4) * 0.04) - group.current.rotation.y) * k * 0.8;
    group.current.rotation.x += ((0.1 - state.pointer.y * 0.18) - group.current.rotation.x) * k * 0.8;
  });
  return (
    <group ref={group} rotation={[0.1, -0.42, 0]}>
      <RoundedBox args={[3.5, 1.15, 0.95]} radius={0.16} smoothness={5} castShadow>
        <meshPhysicalMaterial color="#f3f7fb" roughness={0.32} metalness={0.08} clearcoat={0.7} clearcoatRoughness={0.25} />
      </RoundedBox>
      {/* front fascia */}
      <RoundedBox args={[3.38, 0.78, 0.06]} radius={0.05} smoothness={3} position={[0, 0.12, 0.465]}>
        <meshPhysicalMaterial color="#e9f0f7" roughness={0.25} clearcoat={0.9} />
      </RoundedBox>
      {/* dark outlet cavity */}
      <mesh position={[0, -0.47, 0.3]}>
        <boxGeometry args={[3.1, 0.2, 0.5]} />
        <meshStandardMaterial color="#0b1627" roughness={0.9} />
      </mesh>
      <Louvres />
      {/* status display + LEDs */}
      <mesh position={[1.25, 0.2, 0.5]}>
        <boxGeometry args={[0.42, 0.12, 0.02]} />
        <meshStandardMaterial color="#06101e" emissive="#4fb0ff" emissiveIntensity={0.9} />
      </mesh>
      <mesh position={[1.58, 0.2, 0.5]}>
        <circleGeometry args={[0.025, 16]} />
        <meshBasicMaterial color="#7dffb2" />
      </mesh>
      {/* accent line */}
      <mesh position={[-0.9, 0.2, 0.5]}>
        <boxGeometry args={[0.9, 0.012, 0.01]} />
        <meshBasicMaterial color="#8ccbff" />
      </mesh>
    </group>
  );
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(160,215,255,.55)");
  grd.addColorStop(1, "rgba(160,215,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function CoolAir({ count, reduce }) {
  const ref = useRef();
  const tex = useMemo(glowTexture, []);
  const data = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3;
      pos[i * 3 + 1] = -0.6 - Math.random() * 2.2;
      pos[i * 3 + 2] = 0.2 + Math.random() * 1.2;
      vel[i * 3] = (Math.random() - 0.5) * 0.12;
      vel[i * 3 + 1] = -(0.35 + Math.random() * 0.55);
      vel[i * 3 + 2] = 0.15 + Math.random() * 0.35;
    }
    return { pos, vel };
  }, [count]);

  useFrame((_, dt) => {
    if (reduce || !ref.current) return;
    const p = ref.current.geometry.attributes.position;
    const a = p.array, v = data.vel, d = Math.min(dt, 0.05);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      a[j] += v[j] * d; a[j + 1] += v[j + 1] * d; a[j + 2] += v[j + 2] * d;
      if (a[j + 1] < -2.5) { a[j] = (Math.random() - 0.5) * 3; a[j + 1] = -0.6; a[j + 2] = 0.25 + Math.random() * 0.3; }
    }
    p.needsUpdate = true;
  });

  return (
    <points ref={ref} position={[0, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={data.pos} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial map={tex} size={0.16} transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#9ad6ff" opacity={0.7} sizeAttenuation />
    </points>
  );
}

function Ring() {
  const ref = useRef();
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.z += dt * 0.12; });
  return (
    <mesh ref={ref} position={[0, 0.1, -1.1]} rotation={[0, 0, 0]}>
      <torusGeometry args={[2.9, 0.012, 8, 120]} />
      <meshBasicMaterial color="#4fb0ff" transparent opacity={0.45} />
    </mesh>
  );
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const Fallback = () => (
  <div className="absolute inset-0 grid place-items-center" aria-hidden>
    <div className="h-56 w-56 rounded-full bg-frost-500/30 blur-3xl" />
  </div>
);

export default function HeroScene() {
  const reduce = useReducedMotion();
  const wrap = useRef(null);
  const [visible, setVisible] = useState(true);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    if (wrap.current) io.observe(wrap.current);
    const mq = window.matchMedia("(max-width: 640px)");
    const on = () => setSmall(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => { io.disconnect(); mq.removeEventListener("change", on); };
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0" role="img" aria-label="Interactive 3D air conditioner with cool air flowing out">
      <SceneBoundary fallback={<Fallback />}>
        <Canvas dpr={[1, small ? 1.5 : 1.8]} shadows camera={{ position: [0, 0.35, small ? 9.2 : 7.2], fov: 34 }}
          frameloop={visible && !reduce ? "always" : "demand"} gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}>
          <ambientLight intensity={0.55} />
          <directionalLight position={[4, 5, 5]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} />
          <pointLight position={[-4, 1, -2]} intensity={40} color="#4fb0ff" />
          <pointLight position={[0, -1.5, 3]} intensity={12} color="#9ad6ff" />
          <Suspense fallback={null}>
            <Float speed={reduce ? 0 : 1.2} rotationIntensity={0.05} floatIntensity={reduce ? 0 : 0.5}>
              <ACUnit reduce={reduce} />
              <CoolAir count={small ? 140 : 320} reduce={reduce} />
            </Float>
            <Ring />
            <ContactShadows position={[0, -2.2, 0]} opacity={0.35} scale={9} blur={2.8} far={4} color="#02060d" />
          </Suspense>
        </Canvas>
      </SceneBoundary>
    </div>
  );
}
