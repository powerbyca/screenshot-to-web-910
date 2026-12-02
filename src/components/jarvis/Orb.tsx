import { useEffect, useRef } from "react";
import type { OrbState } from "@/types/jarvis";
import { cn } from "@/lib/utils";

const LABEL: Record<OrbState, string> = {
  OFFLINE: "OFFLINE",
  STANDBY: "STANDBY",
  LISTENING: "OUVINDO",
  REASONING: "RACIOCINANDO",
  EXECUTING: "EXECUTANDO",
  STOPPING: "PARANDO",
  INTERRUPT: "AGUARDANDO APROVAÇÃO",
};

/**
 * Orbe Central Vivo. A onda só se move com áudio real do microfone (analyser);
 * sem stream, permanece plana.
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = size;
    const h = 48;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    const data = new Uint8Array(analyser ? analyser.fftSize : 0);
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (analyser) {
        analyser.getByteTimeDomainData(data);
        const step = data.length / w;
        for (let x = 0; x < w; x++) {
          const v = (data[Math.floor(x * step)] ?? 128) / 128 - 1;
          const y = h / 2 + v * (h / 2 - 2);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      } else {
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
      }
      ctx.stroke();
      if (analyser) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [analyser, size]);

  const active = state !== "OFFLINE" && state !== "STANDBY";
  const isStop = state === "STOPPING";
  return (
    <div className="flex flex-col items-center gap-3" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <radialGradient id="orb-core" cx="50%" cy="45%" r="50%">
              <stop offset="0%" stopColor="var(--gold)" stopOpacity={state === "OFFLINE" ? 0.35 : 0.95} />
              <stop offset="45%" stopColor="var(--amber)" stopOpacity={state === "OFFLINE" ? 0.2 : 0.75} />
              <stop offset="100%" stopColor="var(--amber)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className={cn("origin-center", active ? "animate-orb-spin-fast" : "animate-orb-spin")} style={{ transformBox: "fill-box" }}>
            <circle cx="100" cy="100" r="92" fill="none" stroke="var(--amber)" strokeOpacity="0.25" strokeDasharray="2 6" />
          </g>
          <circle cx="100" cy="100" r="78" fill="none" stroke="var(--amber)" strokeOpacity="0.35" />
          <circle
            cx="100"
            cy="100"
            r="64"
            fill="none"
            stroke={isStop || state === "INTERRUPT" ? "var(--carmine)" : "var(--gold)"}
            strokeOpacity={active ? 0.8 : 0.3}
            strokeWidth="1.5"
            strokeDasharray={state === "REASONING" || state === "EXECUTING" ? "40 12" : undefined}
            className={state === "REASONING" || state === "EXECUTING" ? "animate-orb-spin-fast origin-center" : undefined}
            style={{ transformBox: "fill-box" }}
          />
          <circle cx="100" cy="100" r="52" fill="url(#orb-core)" className="animate-orb-breathe origin-center" style={{ transformBox: "fill-box" }} />
          <circle cx="100" cy="100" r="6" fill="var(--titanium)" fillOpacity={state === "OFFLINE" ? 0.3 : 0.9} />
        </svg>
        {camOn && (
          <span className="telemetry absolute top-3 right-3 rounded border border-amber/50 bg-obsidian/70 px-1.5 py-0.5 text-[10px] text-gold">CAM ON</span>
        )}
      </div>
      <canvas ref={canvasRef} className="text-amber" style={{ width: size, height: 48 }} aria-hidden />
      <div
        className={cn(
          "telemetry text-[11px] font-semibold tracking-[0.3em]",
          state === "OFFLINE" && "text-label",
          (state === "STOPPING" || state === "INTERRUPT") && "text-carmine",
          state !== "OFFLINE" && state !== "STOPPING" && state !== "INTERRUPT" && "text-gold",
        )}
      >
        {LABEL[state]}
      </div>
    </div>
  );
}
