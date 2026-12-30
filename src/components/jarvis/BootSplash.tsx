import { useEffect, useRef, useState } from "react";
import { useJarvis } from "@/store/jarvisStore";
import { playBootAudio } from "@/lib/bootAudio";
import coreUrl from "@/assets/jarvis-core.webp";
import { clamp01, CORE_FIT, drawHudCore, easeOut, frac, hash, lerp, readHudPalette, rgba, startHudLoop, TAU, type Rgb } from "./hudCore";

const TOTAL_S = 4.5;
const PREVIEW_MS = 3000;
const INTRO_MP4 = "/intro-powerbyca.mp4";
const VIDEO_FADE_S = 0.6;
/** Detectado em build (vite.config.ts): só tenta o vídeo quando o arquivo existe em public/. */
const HAS_INTRO_MP4 = typeof __INTRO_MP4__ !== "undefined" && __INTRO_MP4__ === true;

type NodeLight = "on" | "err" | "off";
interface PlexusNode {
  label: string;
  light: NodeLight;
  x: number;
  y: number;
}

/** Nós do plexo: acendem somente conforme o estado real de conexão. */
function usePlexusNodes(): PlexusNode[] {
  const status = useJarvis((s) => s.connection.status);
  const ports = useJarvis((s) => s.telemetry.ports);
  const agents = useJarvis((s) => s.fleet.agents.length);
  const live = status === "connected" || status === "degraded";
  const port = (p: 8642 | 20128 | 5432): NodeLight => (ports[p] === "open" ? "on" : ports[p] === "closed" ? "err" : "off");
  return [
    { label: ":8642", light: live ? "on" : port(8642), x: -0.55, y: -0.36 },
    { label: ":20128", light: port(20128), x: 0.55, y: -0.36 },
    { label: ":5432", light: port(5432), x: -0.55, y: 0.36 },
    { label: "FROTA", light: live && agents > 0 ? "on" : "off", x: 0.55, y: 0.36 },
  ];
}

const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/** Abertura vetorial 60fps em 5 fases (~4,5s). */
function VectorIntro({ onDone }: { onDone: () => void }) {
  const nodes = usePlexusNodes();
  const nodesRef = useRef(nodes);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const pal = readHudPalette(root);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w / 2;
    const cy = h / 2;
    const R0 = Math.min(Math.min(w, h) * 0.36, 300);
    const audio = reduced ? null : playBootAudio(TOTAL_S);
    let spin = 0;
    let target: { x: number; y: number; r: number } | null = null;
    let finished = false;

    const stopLoop = startHudLoop(canvas, w, h, (ctx, time, dt) => {
      // movimento reduzido: quadro estático curto com a marca, sem voo nem túnel
      const t = reduced ? 1.9 : time;
      const total = reduced ? 1.4 : TOTAL_S;
      if (time >= total) {
        finished = true;
        onDone();
        return false;
      }
      ctx.clearRect(0, 0, w, h);

      const speed = t < 0.6 ? 0.4 : t < 2 ? 0.9 : t < 2.7 ? 0.9 + (t - 2) * 4 : t < 3.7 ? 1.2 : lerp(1.2, 0.22, easeOut(seg(t, 3.7, 4.5)));
      spin += (reduced ? 0 : speed) * dt;

      // Fase 1 · clarão óptico + flare anamórfico
      if (t < 1.7) {
        const flash = 1 - seg(t, 0, 0.7);
        if (flash > 0) {
          const fr = R0 * (0.2 + 1.3 * easeOut(t / 0.6));
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
          g.addColorStop(0, rgba(pal.titanium, 0.95 * flash));
          g.addColorStop(0.25, rgba(pal.gold, 0.6 * flash));
          g.addColorStop(1, rgba(pal.amber, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, fr, 0, TAU);
          ctx.fill();
        }
        const fa = t < 0.25 ? t / 0.25 : 1 - seg(t, 0.5, 1.7);
        const fl = w * 0.55 * easeOut(seg(t, 0, 0.35));
        for (const [sy, a] of [[0.012, 1], [0.07, 0.3]] as const) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, sy);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, fl));
          g.addColorStop(0, rgba(pal.titanium, fa * a));
          g.addColorStop(0.18, rgba(pal.gold, 0.8 * fa * a));
          g.addColorStop(0.55, rgba(pal.amber, 0.25 * fa * a));
          g.addColorStop(1, rgba(pal.amber, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, fl), 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      // Fase 3 · túnel radial de anéis tracejados
      if (t >= 2 && t < 2.85) {
        const envT = Math.sin(Math.PI * seg(t, 2, 2.85));
        for (let i = 0; i < 12; i++) {
          const ph = frac(i / 12 + (t - 2) * 1.4);
          const r = R0 * 0.25 * Math.exp(ph * 3.4);
          ctx.setLineDash([r * 0.12, r * 0.08]);
          ctx.lineDashOffset = spin * r * (i % 2 ? 1 : -1);
          ctx.lineWidth = 1 + ph * 3;
          ctx.strokeStyle = rgba(i % 3 === 0 ? pal.gold : pal.amber, envT * Math.min(1, ph * 10) * (1 - ph * 0.6));
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, TAU);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Fase 4 · voo 3D pelo plexo neural + 4 nós reais
      if (t >= 2.6 && t < 3.95) {
        const envP = Math.min(seg(t, 2.6, 3.0), 1 - seg(t, 3.6, 3.95));
        const q = seg(t, 2.7, 3.7);
        const f = Math.min(w, h) * 0.55;
        const pts: { x: number; y: number; z: number; a: number }[] = [];
        for (let i = 0; i < 130; i++) {
          const z = frac(hash(i, 3) - q * 1.3 + 2);
          const depth = 0.15 + z * 2.6;
          const x = cx + ((hash(i, 1) * 2 - 1) * 1.6 * f) / depth;
          const y = cy + ((hash(i, 2) * 2 - 1) * 1.1 * f) / depth;
          const a = envP * clamp01(1.4 - z * 1.2) * clamp01(z * 8);
          pts.push({ x, y, z, a });
          ctx.fillStyle = rgba(i % 4 === 0 ? pal.gold : pal.amber, a);
          ctx.beginPath();
          ctx.arc(x, y, Math.min(6, 2.8 / depth), 0, TAU);
          ctx.fill();
        }
        ctx.lineWidth = 1;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i]!;
          for (let j = i + 1; j < pts.length; j++) {
            const o = pts[j]!;
            if (Math.abs(p.z - o.z) > 0.16) continue;
            const d = Math.hypot(p.x - o.x, p.y - o.y);
            if (d > 210) continue;
            ctx.strokeStyle = rgba(pal.amber, Math.min(p.a, o.a) * (1 - d / 210) * 0.9);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(o.x, o.y);
            ctx.stroke();
          }
        }
        const nd = lerp(3.2, 1, easeOut(q));
        ctx.font = "500 11px 'Geist Mono', ui-monospace, monospace";
        ctx.textAlign = "center";
        nodesRef.current.forEach((n, i) => {
          const x = cx + (n.x * f * 0.9) / nd;
          const y = cy + (n.y * f * 0.9) / nd;
          const lit = q > 0.25 + i * 0.15 ? n.light : "off";
          const col: Rgb = lit === "on" ? pal.emerald : lit === "err" ? pal.carmine : pal.label;
          ctx.strokeStyle = rgba(lit === "off" ? pal.label : pal.gold, envP * (lit === "off" ? 0.4 : 0.75));
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x, y);
          ctx.stroke();
          const r = 3 + 6 / nd;
          if (lit !== "off") {
            const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
            g.addColorStop(0, rgba(col, 0.5 * envP));
            g.addColorStop(1, rgba(col, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y, r * 4, 0, TAU);
            ctx.fill();
            ctx.fillStyle = rgba(col, envP);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, TAU);
            ctx.fill();
          }
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = rgba(col, envP * (lit === "off" ? 0.8 : 1));
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = rgba(lit === "off" ? pal.label : pal.titanium, envP * (lit === "off" ? 0.9 : 0.95));
          ctx.fillText(n.label, x, y + (n.y < 0 ? -r - 8 : r + 16));
        });
        const hub = ctx.createRadialGradient(cx, cy, 0, cx, cy, 22);
        hub.addColorStop(0, rgba(pal.gold, 0.9 * envP));
        hub.addColorStop(1, rgba(pal.amber, 0));
        ctx.fillStyle = hub;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, TAU);
        ctx.fill();
      }

      // Fases 1, 2, 3 e 5 · disco HUD mecânico
      let dx = cx;
      let dy = cy;
      let R = R0;
      let alpha = 0;
      let reveal = 1;
      let ringDraw = 1;
      if (t < 0.6) {
        alpha = 1;
        ringDraw = easeOut(t / 0.6);
        reveal = ringDraw / 3;
      } else if (t < 2) {
        alpha = 1;
        reveal = 1 / 3 + (2 / 3) * easeOut(seg(t, 0.6, 1.4));
      } else if (t < 2.7) {
        const q = seg(t, 2, 2.7);
        R = R0 * (1 + q * q * 5);
        alpha = 1 - easeOut(q * 1.3);
      } else if (t >= 3.7) {
        if (!target) {
          const el = document.querySelector<HTMLElement>("[data-orb-core]");
          const rect = el?.getBoundingClientRect();
          target = rect && rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width * CORE_FIT } : { x: cx, y: cy, r: R0 * 0.5 };
        }
        const e = easeOut(seg(t, 3.7, 4.5));
        R = lerp(R0 * 1.3, target.r, e);
        dx = lerp(cx, target.x, e);
        dy = lerp(cy, target.y, e);
        alpha = clamp01(seg(t, 3.7, 3.9));
      }
      if (alpha > 0) drawHudCore(ctx, dx, dy, R, { pal, t, spin, energy: 1, reveal, ringDraw, alpha });

      // POWER BY CA — somente na abertura; recolhe antes do Orbe limpo
      const title = titleRef.current;
      const sub = subRef.current;
      if (title) {
        let a = 0;
        let scale = 1;
        let track = 0.28;
        if (t < 2) {
          const k = easeOut(seg(t, 0.9, 1.4));
          a = k;
          track = lerp(0.7, 0.28, k);
        } else if (t < 2.35) {
          const q = seg(t, 2, 2.35);
          a = 1 - q;
          scale = 1 + q * 1.6;
        } else if (t >= 3.45 && t < 3.75) {
          a = seg(t, 3.45, 3.75);
        } else if (t >= 3.75) {
          const q = easeOut(seg(t, 3.75, 4.2));
          a = 1 - q;
          scale = 1 - q * 0.22;
          track = lerp(0.28, 0.02, q);
        }
        // faixa escura atrás da marca (legibilidade sobre as engrenagens)
        if (a > 0.01 && alpha > 0) {
          const bh = R * 0.3 * scale;
          ctx.save();
          ctx.beginPath();
          ctx.arc(dx, dy, R * 0.99, 0, TAU);
          ctx.clip();
          const band = ctx.createLinearGradient(0, dy - bh, 0, dy + bh);
          band.addColorStop(0, rgba(pal.obsidian, 0));
          band.addColorStop(0.3, rgba(pal.obsidian, 0.82 * a));
          band.addColorStop(0.7, rgba(pal.obsidian, 0.82 * a));
          band.addColorStop(1, rgba(pal.obsidian, 0));
          ctx.fillStyle = band;
          ctx.fillRect(dx - R, dy - bh, R * 2, bh * 2);
          ctx.restore();
        }
        title.style.opacity = String(a);
        title.style.letterSpacing = `${track}em`;
        title.style.transform = `translate(calc(-50% + ${dx - cx}px), calc(-50% + ${dy - cy}px)) scale(${scale})`;
      }
      if (sub) sub.style.opacity = String(t < 2 ? seg(t, 1.25, 1.55) : 1 - seg(t, 2, 2.2));

      root.style.opacity = String(reduced ? 1 - seg(time, 1.0, 1.4) : 1 - seg(t, 4.05, 4.5));
      return true;
    });

    return () => {
      stopLoop();
      audio?.stop(!finished);
    };
  }, [onDone]);

  return (
    <div ref={rootRef} className="jarvis-atmosphere absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
      <div
        ref={titleRef}
        className="absolute top-1/2 left-1/2 bg-linear-to-b from-titanium via-gold to-amber bg-clip-text pl-[0.28em] text-[clamp(1.35rem,5.4vw,3.5rem)] font-semibold whitespace-nowrap text-transparent opacity-0"
        style={{ transform: "translate(-50%, -50%)" }}
      >
        POWER BY CA
      </div>
      <div
        ref={subRef}
        className="telemetry absolute top-1/2 left-1/2 mt-[clamp(1.4rem,4.4vw,2.9rem)] -translate-x-1/2 text-[clamp(8px,1.5vw,11px)] tracking-[0.34em] whitespace-nowrap text-gold opacity-0"
      >
        LNA · SECURED · OMNIROUTE
      </div>
    </div>
  );
}

/** Slot opcional: `public/intro-powerbyca.mp4`, com fade visual e de volume nos últimos 600 ms. */
function VideoIntro({ onDone, onUnavailable }: { onDone: () => void; onUnavailable: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    const wrap = wrapRef.current;
    if (!v || !wrap) return;
    let raf = 0;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true; // sem gesto humano: toca mudo
      return v.play();
    }).catch(onUnavailable);
    const tick = () => {
      const left = v.duration - v.currentTime;
      if (Number.isFinite(left) && left <= VIDEO_FADE_S) {
        const k = clamp01(left / VIDEO_FADE_S);
        v.volume = k;
        wrap.style.opacity = String(k);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      v.pause();
    };
  }, [onUnavailable]);

  return (
    <div ref={wrapRef} className="absolute inset-0 bg-obsidian">
      <video ref={videoRef} src={INTRO_MP4} playsInline preload="auto" onEnded={onDone} onError={onUnavailable} className="size-full object-cover" />
    </div>
  );
}

export function BootSplash({ onDone }: { onDone: () => void }) {
  const [useVideo, setUseVideo] = useState(HAS_INTRO_MP4);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Pular abertura (clique ou ESC)"
      onClick={onDone}
      onKeyDown={(e) => e.key === "Enter" && onDone()}
      className="fixed inset-0 z-[100] cursor-pointer overflow-hidden"
    >
      {useVideo ? <VideoIntro onDone={onDone} onUnavailable={() => setUseVideo(false)} /> : <VectorIntro onDone={onDone} />}
      <div className="telemetry pointer-events-none absolute inset-x-0 bottom-8 text-center text-[10px] tracking-[0.3em] text-label">CLIQUE OU ESC PARA PULAR</div>
    </div>
  );
}

const INSTALL_STEPS = ["Agente RMM", "Permissões", "Rede LibreSpeed"];
const PREVIEW_SIZE = 192;

/** Prévia da Abertura Comercial Mini-Jarvis: 3s → encolhe para a bolinha. */
export function MiniJarvisPreview({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [shrinking, setShrinking] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(0);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(1), 800),
      setTimeout(() => setStep(2), 1600),
      setTimeout(() => setStep(3), 2300),
      setTimeout(() => setShrinking(true), 2400),
      setTimeout(onDone, PREVIEW_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pal = readHudPalette(canvas);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let spin = 0;
    let progress = 0;
    const c = PREVIEW_SIZE / 2;
    return startHudLoop(canvas, PREVIEW_SIZE, PREVIEW_SIZE, (ctx, t, dt) => {
      spin += (reduced ? 0 : 0.7) * dt;
      progress = lerp(progress, stepRef.current / INSTALL_STEPS.length, Math.min(1, dt * 6));
      ctx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
      drawHudCore(ctx, c, c, PREVIEW_SIZE * CORE_FIT, { pal, t, spin, energy: 0.95 });
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.strokeStyle = rgba(pal.gold, 1);
      ctx.beginPath();
      ctx.arc(c, c, PREVIEW_SIZE * 0.48, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      ctx.stroke();
    });
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-obsidian">
      <div
        className="flex flex-col items-center gap-6"
        style={shrinking ? { animation: "bubble-shrink 600ms cubic-bezier(.7,0,.3,1) forwards" } : undefined}
      >
        <canvas ref={canvasRef} className="text-amber mix-blend-screen" style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }} aria-hidden />
        {!shrinking && (
          <>
            <div className="text-center">
              <div className="bg-linear-to-b from-titanium via-gold to-amber bg-clip-text text-3xl font-semibold tracking-[0.2em] text-transparent">POWER BY CA</div>
              <div className="telemetry mt-1 text-[10px] tracking-[0.3em] text-label">PRÉVIA DA ABERTURA · MINI-JARVIS</div>
            </div>
            <ol className="telemetry flex flex-wrap justify-center gap-x-4 gap-y-1 px-4 text-[11px]">
              {INSTALL_STEPS.map((s, i) => (
                <li key={s} className={i < step ? "text-gold" : "text-label"}>
                  {i + 1}. {s}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

export function FloatingBubble() {
  const visible = useJarvis((s) => s.ui.bubbleVisible);
  const minimized = useJarvis((s) => s.ui.minimized);
  const setUI = useJarvis((s) => s.setUI);
  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={() => setUI({ bubbleVisible: false, minimized: false })}
      aria-label={minimized ? "Restaurar interface Jarvis" : "Fechar bolinha Mini-Jarvis"}
      title={minimized ? "Restaurar interface Jarvis" : "Mini-Jarvis — clique para fechar a prévia"}
      className="glow-amber fixed right-5 bottom-5 z-50 flex size-16 items-center justify-center rounded-full bg-obsidian/40"
    >
      <img src={coreUrl} alt="" width={64} height={64} className="size-16 rounded-full object-contain" />
    </button>
  );
}
