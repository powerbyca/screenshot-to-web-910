import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Archive, Focus, Layers, LayoutGrid, Sparkles, X, type LucideIcon } from "lucide-react";
import { useJarvis, deriveOrbState } from "@/store/jarvisStore";
import { startRun } from "@/lib/jarvisBridge";
import { DOCK_GROUPS, findSpace } from "@/lib/catalog";
import { closeBlade, focusBlade, openModule, resolveStage, stowBlade } from "@/lib/stage";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Orb } from "./Orb";
import { CommandBar } from "./CommandBar";
import { SurfaceBody, surfaceTitle } from "./A2UIMural";
import { SpaceContent, SPACE_ICONS } from "./Dashboard";
import { OfflineSeal, Pill } from "./primitives";
import { useMic } from "./useMic";

function Transcript() {
  const transcript = useJarvis((s) => s.run.transcript);
  const run = useJarvis((s) => s.run);
  const last = transcript.slice(-6);
  if (last.length === 0 && !run.lastError) return null;
  return (
    <div className="grid max-h-[32vh] w-full gap-2 overflow-y-auto">
      {last.map((m) => (
        <div key={m.id} className={cn("max-w-[85%] rounded-lg px-3 py-2 text-[13px]", m.role === "user" ? "justify-self-end bg-amber/15 text-titanium" : "justify-self-start border border-hairline bg-surface text-titanium")}>
          {m.image && <img src={m.image} alt="Frame enviado" className="mb-1 h-16 rounded" />}
          <span className="whitespace-pre-wrap">{m.text || (m.role === "assistant" ? "…" : "")}</span>
        </div>
      ))}
      {run.toolProgress && <div className="telemetry text-[11px] text-gold">⟳ {run.toolProgress}</div>}
      {run.finishReason && run.status !== "streaming" && <div className="telemetry text-[10px] text-label">finish_reason: {run.finishReason}</div>}
      {run.lastError && <div className="text-[12px] text-carmine">{run.lastError}</div>}
    </div>
  );
}

interface BladeMeta {
  title: string;
  Icon: LucideIcon;
  tag: string;
}

function useBladeMeta(key: string): BladeMeta {
  const isModule = key.startsWith("m:");
  const id = key.slice(2);
  const surface = useJarvis((s) => (isModule ? undefined : s.a2ui.surfaces[id]));
  if (isModule) {
    const sp = findSpace(id);
    return { title: sp?.label ?? id, Icon: (sp ? SPACE_ICONS[sp.icon] : undefined) ?? Sparkles, tag: "MÓDULO" };
  }
  return { title: surfaceTitle(surface), Icon: Layers, tag: "A2UI" };
}

function useBladeActions(key: string) {
  const updateStage = useJarvis((s) => s.updateStage);
  const applyA2UI = useJarvis((s) => s.applyA2UI);
  return useMemo(
    () => ({
      focus: () => updateStage((st) => focusBlade(st, key)),
      stow: () => updateStage((st) => stowBlade(st, key)),
      close: () => {
        if (key.startsWith("s:")) applyA2UI({ kind: "deleteSurface", surfaceId: key.slice(2) });
        else updateStage((st) => closeBlade(st, key));
      },
    }),
    [key, updateStage, applyA2UI],
  );
}

function BladeContent({ bladeKey }: { bladeKey: string }) {
  const id = bladeKey.slice(2);
  if (bladeKey.startsWith("s:")) return <SurfaceBody surfaceId={id} />;
  const space = findSpace(id);
  return space ? <SpaceContent space={space} /> : null;
}

function Ctl({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-full bg-obsidian/60 text-label hover:bg-amber/15 hover:text-gold"
    >
      {children}
    </button>
  );
}

/** Controles ocultos até o hover/foco; em telas de toque ficam sempre à mão. */
const HIDDEN_UNTIL_HOVER = "transition-opacity [@media(hover:hover)]:opacity-0";

/** Lâmina em Foco Frontal: sem moldura de janela, nasce expandindo a partir do Orbe e pode ser arrastada. */
function FocusBlade({ bladeKey }: { bladeKey: string }) {
  const meta = useBladeMeta(bladeKey);
  const act = useBladeActions(bladeKey);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bladeRef = useRef<HTMLElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const blade = bladeRef.current;
    const orb = document.querySelector<HTMLElement>("[data-orb-core]")?.getBoundingClientRect();
    if (!wrap || !blade || !orb) return;
    const r = wrap.getBoundingClientRect();
    blade.style.transformOrigin = `${orb.left + orb.width / 2 - r.left}px ${orb.top + orb.height / 2 - r.top}px`;
  }, []);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) setPos({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py });
  };
  const onUp = () => {
    drag.current = null;
  };

  return (
    <div ref={wrapRef} className="relative z-10 min-w-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
      <section ref={bladeRef} aria-label={meta.title} className="group/blade blade animate-blade-born relative min-w-0 rounded-2xl">
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          title="Arraste para mover"
          className="flex min-w-0 cursor-grab touch-none items-center gap-2 px-4 pt-3 pr-32 pb-1 select-none active:cursor-grabbing"
        >
          <meta.Icon className="size-3.5 shrink-0 text-amber" />
          <h2 className="truncate text-[11px] font-semibold tracking-[0.16em] text-label uppercase">{meta.title}</h2>
        </div>
        <div className={cn("absolute top-2 right-2 z-10 flex gap-1 group-focus-within/blade:opacity-100 group-hover/blade:opacity-100", HIDDEN_UNTIL_HOVER)}>
          <Ctl label="Guardar" onClick={act.stow}>
            <Archive className="size-4" />
          </Ctl>
          <Ctl label="Foco Frontal" onClick={() => setPos({ x: 0, y: 0 })}>
            <Focus className="size-4" />
          </Ctl>
          <Ctl label="Fechar" onClick={act.close}>
            <X className="size-4" />
          </Ctl>
        </div>
        <div className="min-w-0 p-4 pt-2">
          <BladeContent bladeKey={bladeKey} />
        </div>
      </section>
    </div>
  );
}

/** Lâmina na Cascata Lateral: clique traz para o Foco Frontal. */
function CascadeCard({ bladeKey, index }: { bladeKey: string; index: number }) {
  const meta = useBladeMeta(bladeKey);
  const act = useBladeActions(bladeKey);
  return (
    <li
      className="group/card relative w-44 shrink-0 lg:w-auto lg:translate-x-[calc(var(--i)*8px)]"
      style={{ "--i": Math.min(index, 5), opacity: Math.max(0.55, 1 - index * 0.11) } as CSSProperties}
    >
      <button type="button" onClick={act.focus} aria-label={`Trazer à frente: ${meta.title}`} className="blade grid w-full min-w-0 gap-1.5 rounded-xl p-3 pr-10 text-left hover:bg-accent">
        <span className="flex min-w-0 items-center gap-2">
          <meta.Icon className="size-3.5 shrink-0 text-amber" />
          <span className="truncate text-[12px] text-titanium">{meta.title}</span>
        </span>
        <span className="telemetry text-[9px] tracking-[0.2em] text-label">{meta.tag}</span>
      </button>
      <div className={cn("absolute top-1 right-1 flex flex-col gap-0.5 group-focus-within/card:opacity-100 group-hover/card:opacity-100", HIDDEN_UNTIL_HOVER)}>
        <button type="button" aria-label={`Guardar ${meta.title}`} title="Guardar" onClick={act.stow} className="flex size-6 items-center justify-center rounded-full text-label hover:text-gold">
          <Archive className="size-3.5" />
        </button>
        <button type="button" aria-label={`Fechar ${meta.title}`} title="Fechar" onClick={act.close} className="flex size-6 items-center justify-center rounded-full text-label hover:text-gold">
          <X className="size-3.5" />
        </button>
      </div>
    </li>
  );
}

function TrayChip({ bladeKey, lift }: { bladeKey: string; lift: number }) {
  const meta = useBladeMeta(bladeKey);
  const act = useBladeActions(bladeKey);
  return (
    <li style={{ transform: `translateY(${-lift}px)` }}>
      <button
        type="button"
        onClick={act.focus}
        aria-label={`Restaurar ${meta.title}`}
        title={meta.title}
        className="blade flex size-9 items-center justify-center rounded-full text-amber hover:text-gold"
      >
        <meta.Icon className="size-4" />
      </button>
    </li>
  );
}

/** Bandeja orbital: lâminas guardadas repousam num arco discreto sob o Orbe. */
function OrbitalTray({ keys }: { keys: string[] }) {
  if (keys.length === 0) return null;
  const mid = (keys.length - 1) / 2;
  return (
    <ul aria-label="Bandeja orbital" className="mt-5 flex max-w-full flex-wrap justify-center gap-2">
      {keys.map((k, i) => (
        <TrayChip key={k} bladeKey={k} lift={Math.min(14, (i - mid) ** 2 * 3)} />
      ))}
    </ul>
  );
}

/** Lançador lateral discreto: abre módulos reais como lâminas do palco. */
function StageLauncher() {
  const [open, setOpen] = useState(false);
  const updateStage = useJarvis((s) => s.updateStage);
  const launch = (id: string) => {
    updateStage((st) => openModule(st, id));
    setOpen(false);
  };
  const btn = "flex size-9 items-center justify-center rounded-full text-label hover:bg-amber/15 hover:text-gold";
  return (
    <nav
      aria-label="Lançador de módulos"
      className="blade absolute top-14 left-2 z-20 flex flex-col gap-1 rounded-full p-1 opacity-70 transition-opacity focus-within:opacity-100 hover:opacity-100 lg:top-1/2 lg:-translate-y-1/2"
    >
      {(DOCK_GROUPS[0]?.spaces ?? []).map((sp) => {
        const Icon = SPACE_ICONS[sp.icon] ?? Sparkles;
        return (
          <button key={sp.id} type="button" onClick={() => launch(sp.id)} aria-label={`Abrir ${sp.label}`} title={sp.label} className={cn(btn, "hidden lg:flex")}>
            <Icon className="size-4" />
          </button>
        );
      })}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="Todos os módulos" title="Todos os módulos" className={btn}>
            <LayoutGrid className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="right" align="start" className="max-h-[70dvh] w-72 overflow-y-auto p-2">
          {DOCK_GROUPS.map((g, gi) => (
            <div key={g.id} className={cn(gi > 0 && "mt-2 border-t border-hairline pt-2")}>
              <div className="telemetry px-2 pb-1 text-[9px] tracking-[0.2em] text-label uppercase">{g.label}</div>
              <ul className="grid gap-0.5">
                {g.spaces.map((sp) => {
                  const Icon = SPACE_ICONS[sp.icon] ?? Sparkles;
                  return (
                    <li key={sp.id}>
                      <button type="button" onClick={() => launch(sp.id)} className="flex w-full min-w-0 items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-titanium/85 hover:bg-accent">
                        <Icon className="size-3.5 shrink-0 text-label" />
                        <span className="truncate">{sp.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </PopoverContent>
      </Popover>
    </nav>
  );
}

export function FluidStage() {
  const orb = useJarvis(deriveOrbState);
  const order = useJarvis((s) => s.a2ui.order);
  const stage = useJarvis((s) => s.ui.stage);
  const status = useJarvis((s) => s.connection.status);
  const pendingImage = useJarvis((s) => s.ui.pendingImage);
  const runId = useJarvis((s) => s.run.runId);
  const view = useMemo(() => resolveStage(order, stage), [order, stage]);
  const [, force] = useState(0);
  const onText = useCallback((t: string) => {
    void startRun(t);
    force((x) => x + 1);
  }, []);
  const mic = useMic(onText);
  const hasFocus = view.focus !== null;
  const hasCascade = view.cascade.length > 0;

  return (
    <div className="relative flex min-h-[calc(100dvh-104px)] flex-col">
      <div className="pointer-events-none absolute top-4 left-1/2 z-10 -translate-x-1/2">
        {status === "offline" && <OfflineSeal />}
      </div>
      <StageLauncher />
      <div
        className={cn(
          "grid flex-1 gap-6 px-4 py-8 transition-all duration-500 lg:pl-16",
          hasFocus ? "grid-cols-[minmax(0,1fr)] content-start items-start pt-14" : "grid-cols-1 items-center justify-items-center",
          hasFocus && (hasCascade ? "lg:grid-cols-[220px_minmax(0,1fr)_200px]" : "lg:grid-cols-[220px_minmax(0,1fr)]"),
        )}
      >
        <div className={cn("flex min-w-0 flex-col items-center transition-all duration-500", hasFocus && "lg:sticky lg:top-24")}>
          <Orb state={orb} size={hasFocus ? 180 : 280} analyser={mic.analyser} camOn={!!pendingImage} />
          {runId && <Pill tone="muted" className="mt-2">run {runId.slice(0, 12)}</Pill>}
          <OrbitalTray keys={view.stowed} />
        </div>
        {view.focus !== null && <FocusBlade key={view.focus} bladeKey={view.focus} />}
        {hasCascade && (
          <ul aria-label="Cascata lateral" className="order-first flex min-w-0 gap-2 overflow-x-auto pb-1 pl-12 lg:order-none lg:pl-0 lg:flex-col lg:overflow-visible lg:pr-10">
            {view.cascade.map((k, i) => (
              <CascadeCard key={k} bladeKey={k} index={i} />
            ))}
          </ul>
        )}
      </div>
      <div className="sticky bottom-0 z-20 mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-3 px-4 pb-4">
        <Transcript />
        <CommandBar mic={mic} />
      </div>
    </div>
  );
}
