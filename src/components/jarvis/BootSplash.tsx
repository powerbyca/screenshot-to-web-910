import { useEffect, useState } from "react";
import { useJarvis } from "@/store/jarvisStore";

const COLD_MS = 2400;
const PREVIEW_MS = 3000;

/** Nós do plexo: acendem somente conforme o estado real de conexão. */
function usePlexusNodes() {
  const status = useJarvis((s) => s.connection.status);
  const ports = useJarvis((s) => s.telemetry.ports);
  const agents = useJarvis((s) => s.fleet.agents.length);
  const live = status === "connected" || status === "degraded";
  return [
    { label: ":8642", on: live, x: 40, y: 60 },
    { label: ":20128", on: ports[20128] === "open", x: 160, y: 60 },
    { label: ":5432", on: ports[5432] === "open", x: 40, y: 140 },
    { label: "FROTA", on: agents > 0, x: 160, y: 140 },
  ];
}

export function BootSplash({ onDone }: { onDone: () => void }) {
  const nodes = usePlexusNodes();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setLeaving(true), COLD_MS - 450);
    const t2 = setTimeout(onDone, COLD_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDone]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Pular abertura (clique ou ESC)"
      onClick={onDone}
      onKeyDown={(e) => e.key === "Enter" && onDone()}
      className="tech-grid fixed inset-0 z-[100] flex cursor-pointer items-center justify-center"
    >
      <svg
        viewBox="0 0 200 200"
        className="size-[min(70vw,420px)]"
        style={leaving ? { animation: "boot-morph-out 450ms ease-in forwards" } : undefined}
        aria-hidden
      >
        <defs>
          <radialGradient id="boot-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--gold)" />
            <stop offset="50%" stopColor="var(--amber)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--amber)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="30" fill="url(#boot-core)" style={{ animation: "boot-fade-in 400ms ease-out both", transformOrigin: "100px 100px" }} />
        {[44, 60, 76].map((r, i) => (
          <circle
            key={r}
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke="var(--amber)"
            strokeOpacity={0.6 - i * 0.15}
            strokeWidth="0.8"
            strokeDasharray={2 * Math.PI * r}
            style={{
              ["--len" as string]: `${2 * Math.PI * r}`,
              strokeDashoffset: 2 * Math.PI * r,
              animation: `boot-draw 700ms ${300 + i * 180}ms cubic-bezier(.6,.1,.2,1) forwards`,
            }}
          />
        ))}
        {nodes.map((n, i) => (
          <g key={n.label} style={{ animation: `boot-fade-in 300ms ${1000 + i * 140}ms both`, transformOrigin: `${n.x}px ${n.y}px` }}>
            <line x1="100" y1="100" x2={n.x} y2={n.y} stroke={n.on ? "var(--gold)" : "var(--label)"} strokeOpacity={n.on ? 0.8 : 0.25} strokeWidth="0.6" />
            <circle cx={n.x} cy={n.y} r="3.2" fill={n.on ? "var(--emerald)" : "var(--obsidian)"} stroke={n.on ? "var(--emerald)" : "var(--label)"} strokeWidth="0.6" />
            <text x={n.x} y={n.y + (n.y < 100 ? -7 : 11)} textAnchor="middle" fontSize="6" fill="var(--label)" fontFamily="var(--font-mono)">
              {n.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="telemetry pointer-events-none absolute bottom-8 text-[10px] tracking-[0.3em] text-label">CLIQUE OU ESC PARA PULAR</div>
    </div>
  );
}

const INSTALL_STEPS = ["Agente RMM", "Permissões", "Rede LibreSpeed"];

/** Prévia da Abertura Comercial Mini-Jarvis (Power by CA): 3s → encolhe para a bolinha. */
export function MiniJarvisPreview({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [shrinking, setShrinking] = useState(false);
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
  const C = 2 * Math.PI * 54;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-obsidian">
      <div
        className="flex flex-col items-center gap-6"
        style={shrinking ? { animation: "bubble-shrink 600ms cubic-bezier(.7,0,.3,1) forwards" } : undefined}
      >
        <svg viewBox="0 0 120 120" className="size-48" aria-hidden>
          <circle cx="60" cy="60" r="54" fill="none" stroke="var(--hairline)" strokeWidth="3" />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="var(--amber)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C - (C * step) / INSTALL_STEPS.length}
            transform="rotate(-90 60 60)"
            style={{ transition: "stroke-dashoffset 600ms ease" }}
          />
          <circle cx="60" cy="60" r="26" fill="var(--amber)" fillOpacity="0.85" />
        </svg>
        {!shrinking && (
          <>
            <div className="text-center">
              <div className="text-3xl font-semibold tracking-[0.2em] text-titanium">POWER BY CA</div>
              <div className="telemetry mt-1 text-[10px] tracking-[0.3em] text-label">PRÉVIA DA ABERTURA</div>
            </div>
            <ol className="telemetry flex gap-4 text-[11px]">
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
  const setUI = useJarvis((s) => s.setUI);
  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={() => setUI({ bubbleVisible: false })}
      aria-label="Fechar bolinha Mini-Jarvis"
      title="Mini-Jarvis (Power by CA) — clique para fechar a prévia"
      className="glow-amber fixed right-5 bottom-24 z-50 flex size-12 items-center justify-center rounded-full border border-amber/60 bg-surface"
    >
      <span className="size-5 rounded-full bg-amber animate-orb-breathe" />
    </button>
  );
}
