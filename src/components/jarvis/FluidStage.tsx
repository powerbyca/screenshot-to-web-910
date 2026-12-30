import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Archive, Focus, Layers, LayoutGrid, Sparkles, X, Menu, MonitorPlay, Volume2, VolumeX, Minimize2, Maximize2, type LucideIcon } from "lucide-react";
import { useJarvis, deriveOrbState } from "@/store/jarvisStore";
import { startRun, stopRun } from "@/lib/jarvisBridge";
import { DOCK_GROUPS, STRUCTURAL_SPACES, findSpace } from "@/lib/catalog";
import { closeBlade, constrainBladePosition, focusBlade, resolveStage, stowBlade } from "@/lib/stage";
import { handleStageCommand, stageFeedback } from "@/lib/stageFeedback";
import { activateModule } from "@/lib/moduleNavigation";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Orb } from "./Orb";
import { CommandBar } from "./CommandBar";
import { SurfaceBody, surfaceTitle } from "./A2UIMural";
import { SpaceContent, SPACE_ICONS } from "./Dashboard";
import { OfflineSeal } from "./primitives";
import { useMic } from "./useMic";

function Transcript() {
  const transcript = useJarvis((s) => s.run.transcript);
  const run = useJarvis((s) => s.run);
  const last = transcript.slice(-6);
  if (last.length === 0 && !run.lastError) return null;
  return (
    <div className="grid max-h-[32vh] w-full gap-2 overflow-y-auto">
      {last.map((m) => (
        <div key={m.id} className={cn("max-w-[85%] rounded-lg px-3 py-2 text-[13px]", m.role === "user" ? "justify-self-end bg-amber/15 text-titanium" : "justify-self-start bg-surface/45 text-titanium")}>
          {m.image && <img src={m.image} alt="Frame enviado" className="mb-1 h-16 rounded" />}
          <span className="whitespace-pre-wrap">{m.text || (m.role === "assistant" ? "…" : "")}</span>
        </div>
      ))}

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
  const [leaving, setLeaving] = useState<"close" | "stow" | null>(null);
  const finish = useCallback((kind: "close" | "stow") => {
    const before = useJarvis.getState().ui.stage;
    if (kind === "stow") updateStage((st) => stowBlade(st, key));
    else if (key.startsWith("s:")) applyA2UI({ kind: "deleteSurface", surfaceId: key.slice(2) });
    else updateStage((st) => closeBlade(st, key));
    stageFeedback(kind === "stow" ? "Janela guardada no núcleo" : "Janela fechada", false, kind === "stow" || key.startsWith("m:") ? before : undefined);
  }, [key, updateStage, applyA2UI]);
  const leave = (kind: "close" | "stow") => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) finish(kind);
    else setLeaving(kind);
  };
  return {
    leaving,
    onAnimationEnd: () => { if (leaving) finish(leaving); },
    focus: () => { const before = useJarvis.getState().ui.stage; if (key.startsWith("m:")) activateModule(key.slice(2)); else updateStage((st) => focusBlade(st, key)); stageFeedback("Janela trazida à frente", true, before); },
    stow: () => leave("stow"),
    close: () => leave("close"),
  };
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
      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-obsidian/30 text-label hover:bg-amber/15 hover:text-gold"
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
  const maximized = useJarvis((s) => s.ui.stageMaximized);
  const presentation = useJarvis((s) => s.ui.presentation);
  const setUI = useJarvis((s) => s.setUI);
  useEffect(() => () => { useJarvis.getState().setUI({ stageMaximized: false }); }, []);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const blade = bladeRef.current;
    const orb = document.querySelector<HTMLElement>("[data-orb-core]")?.getBoundingClientRect();
    if (!wrap || !blade || !orb) return;
    const r = wrap.getBoundingClientRect();
    blade.style.transformOrigin = `${orb.left + orb.width / 2 - r.left}px ${orb.top + orb.height / 2 - r.top}px`;
  }, [pos, maximized, act.leaving]);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (maximized || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d && wrapRef.current) {
      const r = wrapRef.current.getBoundingClientRect();
      setPos(constrainBladePosition(d.x + e.clientX - d.px, d.y + e.clientY - d.py,
        { left: r.left - pos.x, top: r.top - pos.y, width: r.width },
        { width: window.innerWidth, height: window.innerHeight }));
    }
  };
  const onUp = () => {
    drag.current = null;
  };

  return (
    <div ref={wrapRef} className={cn("stage-focus-wrap min-w-0", maximized ? "stage-maximized" : "relative z-10")} style={maximized ? {} : { transform: `translate(${pos.x}px, ${pos.y}px)` }}>
      <section ref={bladeRef} aria-label={meta.title} onAnimationEnd={(e) => { if (e.target === e.currentTarget) act.onAnimationEnd(); }} className={cn("group/blade stage-crystal relative flex min-w-0 flex-col rounded-2xl", act.leaving ? "stage-blade-leave" : "animate-blade-born", maximized && "h-full rounded-none")}>

        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          title="Arraste para mover"
          className="flex min-w-0 cursor-grab touch-none items-center gap-2 px-4 pt-3 pr-48 pb-1 select-none active:cursor-grabbing"
        >
          <meta.Icon className="size-3.5 shrink-0 text-amber" />
          <h2 className="truncate text-[11px] font-semibold tracking-[0.16em] text-label uppercase">{meta.title}</h2>
        </div>
        <div className={cn("absolute top-2 right-2 z-10 flex gap-0 group-focus-within/blade:opacity-100 group-hover/blade:opacity-100", !presentation && HIDDEN_UNTIL_HOVER)}>
          <Ctl label="Guardar" onClick={act.stow}>
            <Archive className="size-4" />
          </Ctl>
          <Ctl label={maximized ? "Restaurar janela" : "Ampliar janela"} onClick={() => { setUI({ stageMaximized: !maximized }); stageFeedback(maximized ? "Janela restaurada" : "Janela ampliada"); }}>
            {maximized ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </Ctl>
          {!presentation && <Ctl label="Foco Frontal" onClick={() => setPos({ x: 0, y: 0 })}><Focus className="size-4" /></Ctl>}
          <Ctl label="Fechar" onClick={act.close}>
            <X className="size-4" />
          </Ctl>
        </div>
        <div className="stage-inner min-h-0 min-w-0 flex-1 overflow-auto p-4 pt-2">
          <BladeContent bladeKey={bladeKey} />
        </div>
      </section>
    </div>
  );
}

/** Lâmina na Cascata Lateral: clique traz para o Foco Frontal. */
function CascadeCard({ bladeKey, index, spatial }: { bladeKey: string; index: number; spatial: boolean }) {
  const meta = useBladeMeta(bladeKey);
  const act = useBladeActions(bladeKey);
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const card = ref.current;
    const orb = document.querySelector<HTMLElement>("[data-orb-core]")?.getBoundingClientRect();
    if (card && orb) {
      const r = card.getBoundingClientRect();
      card.style.transformOrigin = `${orb.left + orb.width / 2 - r.left}px ${orb.top + orb.height / 2 - r.top}px`;
    }
  }, [act.leaving]);
  return (
    <li ref={ref} onAnimationEnd={(e) => { if (e.target === e.currentTarget) act.onAnimationEnd(); }}
      className={cn("group/card stage-cascade-card relative w-52 shrink-0 lg:w-auto", spatial && "stage-cascade-3d", act.leaving ? "stage-blade-leave" : "animate-blade-born")}
      style={{ "--i": Math.min(index, 5) } as CSSProperties}
    >
      <button type="button" onClick={act.focus} aria-label={`Trazer à frente: ${meta.title}`} className="stage-depth grid min-h-24 w-full min-w-0 gap-1.5 rounded-xl p-4 pr-14 text-left hover:bg-accent/50">
        <span className="flex min-w-0 items-center gap-2">
          <meta.Icon className="size-3.5 shrink-0 text-amber" />
          <span className="truncate text-[12px] text-titanium">{meta.title}</span>
        </span>
        <span className="telemetry text-[9px] tracking-[0.2em] text-label">{meta.tag}</span>
      </button>
      <div className={cn("absolute top-1 right-1 flex flex-col gap-0.5 group-focus-within/card:opacity-100 group-hover/card:opacity-100", HIDDEN_UNTIL_HOVER)}>
        <button type="button" aria-label={`Guardar ${meta.title}`} title="Guardar" onClick={act.stow} className="flex size-11 items-center justify-center rounded-full text-label hover:text-gold">
          <Archive className="size-3.5" />
        </button>
        <button type="button" aria-label={`Fechar ${meta.title}`} title="Fechar" onClick={act.close} className="flex size-11 items-center justify-center rounded-full text-label hover:text-gold">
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
        className="stage-depth flex size-11 items-center justify-center rounded-full text-amber hover:text-gold"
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
  const launch = (id: string) => {
    const before = useJarvis.getState().ui.stage;
    activateModule(id);
    stageFeedback(`Abrir ${findSpace(id)?.label ?? id}`, true, before);
    setOpen(false);
  };
  const btn = "flex size-11 items-center justify-center rounded-full text-label hover:bg-amber/15 hover:text-gold";
  return (
    <nav
      aria-label="Lançador de módulos"
      className="stage-depth absolute top-14 left-2 z-20 flex flex-col gap-1 rounded-full p-1 opacity-70 transition-opacity focus-within:opacity-100 hover:opacity-100 lg:top-1/2 lg:-translate-y-1/2"
    >
      {STRUCTURAL_SPACES.map((sp) => {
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
  const ui = useJarvis((s) => s.ui);
  const view = useMemo(() => resolveStage(order, stage), [order, stage]);
  const onText = useCallback((t: string) => {
    if (!handleStageCommand(t)) void startRun(t);
  }, []);
  const mic = useMic(onText);
  const hasFocus = view.focus !== null;
  const hasCascade = view.cascade.length > 0;

  return (
    <div data-testid="spatial-stage" data-aura={ui.presentation ? "cinema" : orb.toLowerCase()} data-profile={ui.profile} className={cn("spatial-stage relative flex flex-1 flex-col", ui.cascade3d && "stage-spatial")}>
      <StageControls />
      <div className="pointer-events-none absolute top-16 left-1/2 z-10 -translate-x-1/2">
        {status === "offline" && <OfflineSeal />}
      </div>
      {!ui.presentation && !ui.stageMaximized && <StageLauncher />}
      <div
        className={cn(
          "grid flex-1 gap-6 px-4 py-8 lg:pl-16",
          hasFocus ? "grid-cols-[minmax(0,1fr)] content-start items-start pt-28" : "grid-cols-1 items-center justify-items-center",
          hasFocus && (hasCascade ? "lg:grid-cols-[minmax(0,1fr)_220px]" : "lg:grid-cols-[minmax(0,1fr)]"),
        )}
      >
        <div className={cn("stage-core flex min-w-0 flex-col items-center", hasFocus && "stage-core-docked", ui.coreCorner && "stage-core-corner")}>
          <Orb state={orb} size={hasFocus || ui.coreCorner ? 112 : 280} analyser={mic.analyser} camOn={!!pendingImage} />
          <OrbitalTray keys={view.stowed} />
        </div>
        {view.focus !== null && <FocusBlade key={view.focus} bladeKey={view.focus} />}
        {hasCascade && (
          <ul aria-label={ui.cascade3d ? "Cascata 3D" : "Cascata lateral"} className="stage-cascade-list order-first flex min-w-0 gap-3 overflow-x-auto p-3 pl-12 lg:order-none lg:pl-3 lg:flex-col lg:overflow-visible">
            {view.cascade.map((k, i) => (
              <CascadeCard key={k} bladeKey={k} index={i} spatial={ui.cascade3d} />
            ))}
          </ul>
        )}
      </div>
      {!ui.presentation && !ui.stageMaximized && <div className={cn("bottom-0 z-20 mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-3 px-4 pb-4", view.focus === "m:media-cascade" ? "relative" : "sticky")}>
        <ExecutiveReceipt />
        <Transcript />
        <CommandBar mic={mic} />
      </div>}
    </div>
  );
}

function StageControls() {
  const ui = useJarvis((s) => s.ui);
  const setUI = useJarvis((s) => s.setUI);
  return <nav aria-label="Controles do palco" className={cn("stage-controls z-50 flex items-center gap-1 rounded-full p-1", ui.presentation || ui.stageMaximized ? "fixed bottom-3 left-3" : "absolute right-3 top-2")}>
    <Ctl label="Recolher interface" onClick={() => { setUI({ minimized: true, bubbleVisible: true }); stageFeedback("Interface recolhida"); }}><Menu className="size-4" /></Ctl>
    <Ctl label={ui.presentation ? "Sair do Modo Apresentação" : "Modo Apresentação"} onClick={() => setUI({ presentation: !ui.presentation })}><MonitorPlay className="size-4" /></Ctl>
    {!ui.presentation && <>
      <Ctl label={ui.cascade3d ? "Cascata lateral" : "Cascata 3D"} onClick={() => { setUI({ cascade3d: !ui.cascade3d }); stageFeedback(ui.cascade3d ? "Cascata lateral ativada" : "Cascata 3D ativada", true); }}><Layers className="size-4" /></Ctl>
      <Ctl label={ui.coreCorner ? "Expandir núcleo" : "Recolher núcleo"} onClick={() => setUI({ coreCorner: !ui.coreCorner })}><Minimize2 className="size-4" /></Ctl>
      <Ctl label={ui.tactileMuted ? "Ativar micro-som" : "Silenciar micro-som"} onClick={() => { setUI({ tactileMuted: !ui.tactileMuted }); if (ui.tactileMuted) stageFeedback("Micro-som ativado", true); }}>
        {ui.tactileMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </Ctl>
    </>}
  </nav>;
}

function ExecutiveReceipt() {
  const receipt = useJarvis((s) => s.ui.stageReceipt);
  const run = useJarvis((s) => s.run);
  const setUI = useJarvis((s) => s.setUI);
  const active = run.status === "streaming" || run.status === "stopping";
  if (!receipt && !run.toolProgress) return null;
  return <div role="status" aria-label="Recibo executivo" className="stage-depth flex min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-[12px]">
    <span className="min-w-0 flex-1 truncate text-titanium">{run.toolProgress ? "Ação em processamento" : receipt?.action}</span>
    {receipt && <time className="telemetry shrink-0 text-[10px] text-label" dateTime={new Date(receipt.at).toISOString()}>{new Date(receipt.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</time>}
    {receipt?.undoStage && !active && <button type="button" onClick={() => { if (receipt.undoStage) setUI({ stage: receipt.undoStage, stageReceipt: null }); }} className="ctl ctl-voice h-9 rounded-full">Desfazer</button>}
    {active ? <button type="button" onClick={() => void stopRun()} className="ctl ctl-pause h-9 rounded-full">Parar</button> : <button type="button" aria-label="Dispensar recibo" onClick={() => setUI({ stageReceipt: null })} className="flex size-11 shrink-0 items-center justify-center text-label"><X className="size-3" /></button>}
  </div>;
}
