import { useEffect, useRef } from "react";
import type { OrbState } from "@/types/jarvis";
import { deriveOrbState, useJarvis } from "@/store/jarvisStore";
import { readHudPalette, rgba, TAU } from "./hudCore";

/** Emissão por estado real: suave em OFFLINE/STANDBY, mais viva ao ouvir e executar. */
const FLOW: Record<OrbState, { rate: number; speed: number }> = {
  OFFLINE: { rate: 5, speed: 0.7 },
  STANDBY: { rate: 9, speed: 1 },
  LISTENING: { rate: 20, speed: 1.5 },
  REASONING: { rate: 22, speed: 1.6 },
  EXECUTING: { rate: 30, speed: 2 },
  STOPPING: { rate: 7, speed: 0.8 },
  INTERRUPT: { rate: 7, speed: 0.8 },
};
const MAX_PARTICLES = 150;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  curl: number;
  age: number;
  life: number;
  size: number;
  alpha: number;
  gold: boolean;
  spark: boolean;
}

/**
 * Fundo atmosférico vivo: névoas radiais lentas em Cobre/Âmbar/Ouro e partículas que nascem
 * do centro do Orbe e se espalham pela tela. Decorativo (não representa nenhuma leitura).
 */
export function Atmosphere({ gpu = false }: { gpu?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cinema = useJarvis((s) => s.ui.presentation);

  useEffect(() => {
    if (gpu) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pal = readHudPalette(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const parts: Particle[] = [];
    let origin: { x: number; y: number; r: number } | null = null;
    let flow = FLOW.OFFLINE;
    let rate = flow.rate;
    let speed = flow.speed;
    let probe = 0;
    let carry = 0;
    let last = -1;
    let raf = 0;

    const tick = (now: number) => {
      const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      probe -= dt;
      if (probe <= 0) {
        probe = 0.25;
        const rect = document.querySelector<HTMLElement>("[data-orb-core]")?.getBoundingClientRect();
        origin = rect && rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width / 2 } : null;
        flow = FLOW[deriveOrbState(useJarvis.getState())];
      }
      if (origin) {
        rate += (flow.rate - rate) * Math.min(1, dt * 2);
        speed += (flow.speed - speed) * Math.min(1, dt * 2);
        carry = Math.min(4, carry + rate * dt);
        while (carry >= 1 && parts.length < MAX_PARTICLES) {
          carry -= 1;
          const a = Math.random() * TAU;
          const r0 = origin.r * (0.12 + Math.random() * 0.6);
          const v = (10 + Math.random() * 30) * speed;
          parts.push({
            x: origin.x + Math.cos(a) * r0,
            y: origin.y + Math.sin(a) * r0,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            curl: (Math.random() - 0.5) * 0.5,
            age: 0,
            life: 5 + Math.random() * 7,
            size: 0.5 + Math.random() * 1.3,
            alpha: 0.25 + Math.random() * 0.5,
            gold: Math.random() < 0.4,
            spark: Math.random() < 0.22,
          });
        }
      }
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]!;
        p.age += dt;
        if (p.age >= p.life || p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) {
          parts[i] = parts[parts.length - 1]!;
          parts.pop();
          continue;
        }
        const c = Math.cos(p.curl * dt);
        const s = Math.sin(p.curl * dt);
        const vx = p.vx * c - p.vy * s;
        p.vy = p.vx * s + p.vy * c;
        p.vx = vx;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = Math.sin((Math.PI * p.age) / p.life) * p.alpha;
        const col = rgba(p.gold ? pal.gold : pal.amber, a);
        if (p.spark) {
          ctx.strokeStyle = col;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.14, p.y - p.vy * 0.14);
          ctx.stroke();
        } else {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [gpu]);

  return (
    <div aria-hidden className="jarvis-atmosphere pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-opacity duration-700" style={{ opacity: cinema ? 0.6 : 1 }}>
      <div className="jarvis-mist jarvis-mist-a" />
      <div className="jarvis-mist jarvis-mist-b" />
      <div className="jarvis-mist jarvis-mist-c" />
      {gpu ? <div className="hud-sparks">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 100}%`, animationDelay: `${-i * 0.7}s`, animationDuration: `${12 + i % 7}s` }} />)}</div> : <canvas ref={canvasRef} className="absolute inset-0 size-full" />}
    </div>
  );
}
