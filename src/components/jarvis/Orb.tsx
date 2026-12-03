import { useEffect, useRef } from "react";
import type { OrbState } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { drawHudCore, lerp, readHudPalette, startHudLoop } from "./hudCore";

const LABEL: Record<OrbState, string> = {
  OFFLINE: "OFFLINE",
  STANDBY: "STANDBY",
  LISTENING: "OUVINDO",
  REASONING: "RACIOCINANDO",
  EXECUTING: "EXECUTANDO",
  STOPPING: "PARANDO",
  INTERRUPT: "AGUARDANDO APROVAÇÃO",
};

/** Alvos por estado real do sistema: velocidade dos anéis, brilho, Esmeralda e Carmim. */
const TARGET: Record<OrbState, { speed: number; energy: number; accent: number; alert: number }> = {
  OFFLINE: { speed: 0.1, energy: 0.28, accent: 0, alert: 0 },
  STANDBY: { speed: 0.22, energy: 0.7, accent: 0, alert: 0 },
  LISTENING: { speed: 0.45, energy: 0.9, accent: 0, alert: 0 },
  REASONING: { speed: 1.3, energy: 1, accent: 1, alert: 0 },
  EXECUTING: { speed: 1.9, energy: 1, accent: 1, alert: 0 },
  STOPPING: { speed: 0.5, energy: 0.85, accent: 0, alert: 1 },
  INTERRUPT: { speed: 0.3, energy: 0.85, accent: 0, alert: 1 },
};

/**
 * Orbe Mecânico HUD. Centro 100% limpo (sem texto). Os anéis giram em sentidos opostos
 * e a pulsação só reage a áudio real do microfone (AnalyserNode); sem stream, não há onda.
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
  const stateRef = useRef(state);
  const analyserRef = useRef<AnalyserNode | null>(analyser ?? null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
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
      pulse = (pulse + dt * (reduced ? 0 : 0.7)) % 1;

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
      drawHudCore(ctx, size / 2, size / 2, size * 0.46, {
        pal,
        t: reduced ? 0 : t,
        spin,
        energy,
        level,
        wave: an ? buf : null,
        accent,
        pulse,
        alert,
      });
    });
  }, [size]);

  return (
    <div className="flex flex-col items-center gap-3" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: size }}>
        <canvas ref={canvasRef} data-orb-core className="absolute inset-0 text-amber" style={{ width: size, height: size }} aria-hidden />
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
