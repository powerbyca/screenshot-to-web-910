import { useEffect, useRef, useState } from "react";
import type { OrbState } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { CORE_FIT, drawHudCore, lerp, readHudPalette, startHudLoop } from "./hudCore";

const LABEL: Record<OrbState, string> = {
  OFFLINE: "OFFLINE",
  STANDBY: "STANDBY",
  LISTENING: "OUVINDO",
  REASONING: "RACIOCINANDO",
  EXECUTING: "EXECUTANDO",
  STOPPING: "PARANDO",
  INTERRUPT: "AGUARDANDO APROVAÇÃO",
};

/** Alvos por estado real do sistema: cadência do giro, brilho, halo Esmeralda e pulso Carmim. */
const TARGET: Record<OrbState, { speed: number; energy: number; accent: number; alert: number }> = {
  OFFLINE: { speed: 0.14, energy: 0.42, accent: 0, alert: 0 },
  STANDBY: { speed: 0.26, energy: 0.82, accent: 0, alert: 0 },
  LISTENING: { speed: 0.42, energy: 0.9, accent: 0, alert: 0 },
  REASONING: { speed: 0.95, energy: 1, accent: 1, alert: 0 },
  EXECUTING: { speed: 1.35, energy: 1, accent: 1, alert: 0 },
  STOPPING: { speed: 0.4, energy: 0.85, accent: 0, alert: 1 },
  INTERRUPT: { speed: 0.3, energy: 0.85, accent: 0, alert: 1 },
};

const CORE_LOOP_MP4 = "/jarvis-core-loop.mp4";
/** Detectado em build (vite.config.ts): só tenta o vídeo quando o arquivo existe em public/. */
const HAS_CORE_LOOP = typeof __CORE_LOOP_MP4__ !== "undefined" && __CORE_LOOP_MP4__ === true;
const EDGE_MASK = "radial-gradient(circle, black 56%, transparent 71%)";

/**
 * Núcleo Fotorrealista. Três camadas da fotografia real: anel externo no sentido horário,
 * engrenagens no anti-horário e esfera central rígida. Centro 100% limpo (sem texto).
 * O brilho só reage a áudio real do microfone (AnalyserNode); a forma nunca se deforma.
 */
export function Orb({
  state,
  size = 260,
  analyser,
  camOn,
}: {
  state: OrbState;
  size?: number;
  analyser?: AnalyserNode | null;
  camOn?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stateRef = useRef(state);
  const analyserRef = useRef<AnalyserNode | null>(analyser ?? null);
  const [video, setVideo] = useState(HAS_CORE_LOOP);

  useEffect(() => {
    stateRef.current = state;
    const v = videoRef.current;
    if (v) v.playbackRate = Math.max(0.5, Math.min(2, 0.6 + TARGET[state].speed));
  }, [state, video]);
  useEffect(() => {
    analyserRef.current = analyser ?? null;
  }, [analyser]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pal = readHudPalette(canvas);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const first = TARGET[stateRef.current];
    let spin = 0;
    let speed = first.speed;
    let energy = first.energy;
    let accent = first.accent;
    let alert = first.alert;
    let level = 0;
    let pulse = 0;
    let buf: Uint8Array<ArrayBuffer> | null = null;
    return startHudLoop(canvas, size, size, (ctx, t, dt) => {
      const target = TARGET[stateRef.current];
      const k = Math.min(1, dt * 4);
      speed = lerp(speed, reduced ? 0 : target.speed, k);
      energy = lerp(energy, target.energy, k);
      accent = lerp(accent, target.accent, k);
      alert = lerp(alert, target.alert, k);
      spin += speed * dt;
      pulse = (pulse + dt * (reduced ? 0 : 0.5)) % 1;

      const an = analyserRef.current;
      let rms = 0;
      if (an) {
        if (!buf || buf.length !== an.fftSize) buf = new Uint8Array(an.fftSize);
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = ((buf[i] ?? 128) - 128) / 128;
          sum += v * v;
        }
        rms = Math.min(1, Math.sqrt(sum / buf.length) * 3.2);
      }
      level = lerp(level, rms, Math.min(1, dt * 14));

      ctx.clearRect(0, 0, size, size);
      drawHudCore(ctx, size / 2, size / 2, size * CORE_FIT, {
        pal,
        t: reduced ? 0 : t,
        spin,
        energy,
        level,
        accent,
        pulse,
        alert,
        bare: video,
      });
    });
  }, [size, video]);

  return (
    <div className="flex flex-col items-center gap-3" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: size }}>
        {video && (
          <video
            ref={videoRef}
            src={CORE_LOOP_MP4}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setVideo(false)}
            className="absolute inset-0 size-full object-cover mix-blend-screen"
            style={{ maskImage: EDGE_MASK }}
            aria-hidden
          />
        )}
        <canvas ref={canvasRef} data-orb-core className="absolute inset-0 text-amber mix-blend-screen" style={{ width: size, height: size }} aria-hidden />
        {camOn && (
          <span className="telemetry absolute top-3 right-3 rounded border border-amber/50 bg-obsidian/70 px-1.5 py-0.5 text-[10px] text-gold">CAM ON</span>
        )}
      </div>
      <div
        role="status"
        className={cn(
          "telemetry text-[11px] font-semibold tracking-[0.3em]",
          state === "OFFLINE" && "text-label",
          (state === "STOPPING" || state === "INTERRUPT") && "text-carmine",
          (state === "REASONING" || state === "EXECUTING") && "text-emerald",
          (state === "STANDBY" || state === "LISTENING") && "text-gold",
        )}
      >
        {LABEL[state]}
      </div>
    </div>
  );
}
