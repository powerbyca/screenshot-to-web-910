import { activateModule } from "@/lib/moduleNavigation";
import { useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ChevronUp, Film, Music2, Navigation, Settings2, type LucideIcon } from "lucide-react";
import { deriveOrbState, useJarvis } from "@/store/jarvisStore";
import { startRun, stopRun } from "@/lib/jarvisBridge";
import { cn } from "@/lib/utils";
import { CommandBar } from "../CommandBar";
import { Orb } from "../Orb";
import { OfflineSeal, Pill } from "../primitives";
import { useMic } from "../useMic";
import { AuditBlock, BydCards, FinanceBlock, KanbanBlock, MesaBlock, RegistryBlock } from "./Blocks";
import { PauseButton, SnapshotLoader, VoiceButton } from "./Controls";

function subscribeResize(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}
/** Tamanho real da tela: gira junto quando o BYD gira fisicamente. */
function useViewport() {
  const w = useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1280);
  const h = useSyncExternalStore(subscribeResize, () => window.innerHeight, () => 800);
  return { w, h, portrait: h > w };
}

type Mic = ReturnType<typeof useMic>;

function StatusRow() {
  const offline = useJarvis((s) => s.connection.status === "offline");
  const snap = useJarvis((s) => s.snapshot);
  return (
    <div className="flex max-w-full min-w-0 flex-wrap items-center justify-center gap-1.5">
      {offline && <OfflineSeal />}
      {snap.data ? (
        <>
          <Pill tone="amber">SNAPSHOT REAL</Pill>
          {snap.fileName && <Pill tone="muted">{snap.fileName.length > 30 ? `${snap.fileName.slice(0, 29)}…` : snap.fileName}</Pill>}
          {snap.data.generatedAt && <Pill tone="muted">{snap.data.generatedAt.slice(0, 25)}</Pill>}
          {snap.data.mockDeclaredFalse && <Pill tone="muted">mock_data = false</Pill>}
        </>
      ) : (
        <>
          <Pill tone="muted">AGUARDANDO SNAPSHOT</Pill>
          <SnapshotLoader showLabel />
        </>
      )}
    </div>
  );
}

function CoreOrb({ size, mic }: { size: number; mic: Mic }) {
  const orb = useJarvis(deriveOrbState);
  const camOn = useJarvis((s) => !!s.ui.pendingImage);
  return <Orb state={orb} size={size} analyser={mic.analyser} camOn={camOn} />;
}

function SidePanel({ side, label, children }: { side: "left" | "right"; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const Icon = (side === "left") === open ? ChevronLeft : ChevronRight;
  return (
    <aside className={cn("min-w-0 shrink-0 transition-[width] duration-300", open ? "lg:w-[340px] 2xl:w-[400px]" : "lg:w-9")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`${open ? "Recolher" : "Expandir"} ${label}`}
        className={cn(
          "glass flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-[10px] tracking-[0.16em] text-label uppercase transition-colors hover:text-gold",
          !open && "lg:h-44 lg:flex-col lg:justify-center lg:px-0",
        )}
      >
        <Icon className="size-3.5 shrink-0" />
        <span className={cn("truncate", !open && "lg:[writing-mode:vertical-rl]")}>{label}</span>
      </button>
      {open && <div className="mt-2 grid gap-3">{children}</div>}
    </aside>
  );
}

/** Predator 16:10 — grade executiva, núcleo central, painéis laterais recolhíveis. */
function PredatorLayout({ mic }: { mic: Mic }) {
  return (
    <div className="mx-auto flex w-full max-w-[1760px] flex-1 flex-col gap-3 p-3 lg:flex-row lg:items-start">
      <SidePanel side="left" label="Inventário & Kanban">
        <RegistryBlock />
        <KanbanBlock />
      </SidePanel>
      <section className="order-first flex min-w-0 flex-1 flex-col items-center gap-3 lg:order-none">
        <CoreOrb size={200} mic={mic} />
        <StatusRow />
        <div className="w-full">
          <MesaBlock hero />
        </div>
        <details className="w-full"><summary className="cursor-pointer text-xs text-label">Tarefas, última execução e serviços</summary><div className="mt-2 grid gap-3"><BydCards /></div></details>
        <div className="sticky bottom-3 z-20 w-full max-w-3xl">
          <CommandBar mic={mic} />
        </div>
      </section>
      <SidePanel side="right" label="Auditoria & Financeiro">
        <AuditBlock />
        <FinanceBlock />
      </SidePanel>
    </div>
  );
}

/** S23 Ultra — pilha vertical com barra inferior fixa para o polegar. */
function S23Layout({ mic }: { mic: Mic }) {
  return (
    <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-3 px-3 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <div className="flex flex-col items-center gap-2">
        <CoreOrb size={150} mic={mic} />
        <StatusRow />
      </div>
      <MesaBlock />
      <RegistryBlock />
      <KanbanBlock />
      <AuditBlock />
      <FinanceBlock />
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[430px] border-t border-hairline bg-obsidian/85 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <CommandBar mic={mic} compact />
      </div>
    </div>
  );
}

/** Gaveta retrátil do rodapé do BYD: alça de 3 risquinhos sobe/oculta os atalhos do carro. */
function CarDrawer() {
  const [open, setOpen] = useState(false);
  const startY = useRef<number | null>(null);
  const dragged = useRef(false);
  const setUI = useJarvis((s) => s.setUI);
  const items: { label: string; icon: LucideIcon; go: () => void }[] = [
    { label: "Mídia", icon: Music2, go: () => activateModule("media-cascade") },
    { label: "Vídeo homologado", icon: Film, go: () => setUI({ mode: "dashboard", activeSpace: "snap-mesa" }) },
    { label: "Navegação", icon: Navigation, go: () => activateModule("eye-globe") },
    { label: "Configurações rápidas", icon: Settings2, go: () => setUI({ connectionModalOpen: true }) },
  ];
  return (
    <div className="sticky bottom-0 z-30 mt-auto">
      <div
        id="byd-car-drawer"
        inert={!open}
        className={cn(
          "absolute inset-x-3 bottom-full transition-all duration-300 ease-out",
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
        )}
      >
        <div className="glass mx-auto grid max-w-3xl grid-cols-2 gap-2 rounded-2xl p-3 @xl:grid-cols-4">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={() => {
                setOpen(false);
                it.go();
              }}
              className="flex h-12 min-w-0 items-center gap-2 rounded-xl border border-hairline px-3 text-left text-[12px] text-titanium/90 transition-colors hover:border-amber/40 hover:text-gold"
            >
              <it.icon className="size-4 shrink-0 text-amber" strokeWidth={1.75} />
              <span className="min-w-0 leading-tight">{it.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-center pt-2 pb-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="byd-car-drawer"
          aria-label={open ? "Recolher programas do carro" : "Mostrar programas do carro"}
          onPointerDown={(e) => {
            startY.current = e.clientY;
          }}
          onPointerUp={(e) => {
            const dy = startY.current === null ? 0 : e.clientY - startY.current;
            startY.current = null;
            if (Math.abs(dy) > 16) {
              dragged.current = true;
              setOpen(dy < 0);
            }
          }}
          onClick={() => {
            if (dragged.current) dragged.current = false;
            else setOpen((v) => !v);
          }}
          className="flex h-9 w-28 touch-none flex-col items-center justify-center gap-[3px] rounded-full border border-hairline bg-obsidian/70 text-label backdrop-blur-md transition-colors hover:border-amber/40 hover:text-gold"
        >
          <ChevronUp className={cn("size-3 transition-transform duration-300", open && "rotate-180")} />
          <span className="h-px w-7 bg-current" />
          <span className="h-px w-7 bg-current" />
          <span className="h-px w-7 bg-current" />
        </button>
      </div>
    </div>
  );
}

/** BYD DiLink: núcleo e comando, sem cartões inferiores, com margem segura. */
function BydLayout({ mic, landscape, viewportH }: { mic: Mic; landscape: boolean; viewportH: number }) {
  const orbSize = landscape ? Math.max(160, Math.min(280, Math.round(viewportH * 0.4))) : 220;
  return (
    <div data-byd-orientation={landscape ? "landscape" : "portrait"} className={cn("@container relative mx-auto flex w-full flex-1 flex-col pb-[max(2rem,env(safe-area-inset-bottom))]", landscape ? "max-w-[1600px]" : "max-w-[620px]")}>
      <div className={cn("flex flex-1 flex-col items-center justify-center gap-5 px-5 py-5", landscape && "@3xl:flex-row")}>
        <div className={cn("flex min-w-0 flex-col items-center gap-2", landscape && "@3xl:w-[340px] @3xl:shrink-0")}>
          <CoreOrb size={orbSize} mic={mic} />
          <StatusRow />
        </div>
        <div className={cn("grid w-full min-w-0 content-center gap-4", landscape && "@3xl:flex-1")}>
          <CommandBar mic={mic} compact tall />
        </div>
      </div>
      <CarDrawer />
    </div>
  );
}

function Focusable({ children }: { children: ReactNode }) {
  return (
    <div tabIndex={0} className="rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-amber">
      {children}
    </div>
  );
}

/** Smart TV — painel de parede: leitura à distância, cards focáveis por controle. */
function TvLayout({ mic, viewportW }: { mic: Mic; viewportW: number }) {
  const zoom = Math.min(2.4, Math.max(1, viewportW / 1280));
    return (
    <div style={{ zoom }} className="grid flex-1 content-start gap-3 p-4 md:grid-cols-3">
      <div className="grid content-start gap-3">
        <div className="glass grid min-w-0 gap-3 rounded-lg p-3">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
            <CoreOrb size={110} mic={mic} />
            <div className="flex flex-wrap gap-2">
              <VoiceButton listening={mic.listening} onToggle={mic.listening ? mic.stop : mic.start} tall />
              <PauseButton onPause={() => void stopRun()} tall />
            </div>
          </div>
          <StatusRow />
        </div>
        <Focusable><AuditBlock /></Focusable>
        <Focusable><RegistryBlock /></Focusable>
      </div>
      <Focusable><KanbanBlock /></Focusable>
      <div className="grid content-start gap-3">
        <Focusable><FinanceBlock /></Focusable>
        <Focusable><MesaBlock /></Focusable>
      </div>
    </div>
  );
}

/** Cockpit proporcional: 4 perfis sobre os mesmos 5 blocos reais. */
export function Cockpit() {
  const profile = useJarvis((s) => s.ui.profile);
  const bydOrientation = useJarvis((s) => s.ui.bydOrientation);
  const vp = useViewport();
  const onText = useCallback((t: string) => void startRun(t), []);
  const mic = useMic(onText);

  if (profile === "s23") return <S23Layout mic={mic} />;
  if (profile === "tv") return <TvLayout mic={mic} viewportW={vp.w} />;
  if (profile === "byd") {
    const landscape = bydOrientation === "auto" ? !vp.portrait : bydOrientation === "landscape";
    return <BydLayout mic={mic} landscape={landscape} viewportH={vp.h} />;
  }
  return <PredatorLayout mic={mic} />;
}
