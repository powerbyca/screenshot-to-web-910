import { lazy, Suspense, useState } from "react";
import { ClientOnly, useNavigate, useSearch } from "@tanstack/react-router";
import {
  BookOpen, Boxes, BrainCircuit, Briefcase, Bug, Clapperboard, Code2, Cpu, Github, Globe, Globe2, HardDrive, Heart, Landmark, ListTodo,
  MessagesSquare, MonitorPlay, Network, PackageCheck, RadioTower, ShieldCheck, ShoppingBag, Sigma, Smartphone, Sparkles, SplitSquareHorizontal, Wallet, ChevronDown,
  type LucideIcon,
} from "lucide-react";
import { useJarvis } from "@/store/jarvisStore";
import { CORE_GROUP_IDS, DOCK_GROUPS, findSpace, SPACE_FILTERS, spaceCategory, type DockGroup, type DockSpace } from "@/lib/catalog";
import type { SpaceState } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudioSpace } from "./spaces/StudioSpace";
import { VideoFlowSpace } from "./spaces/VideoFlowSpace";
import { ExplainerSpace } from "./spaces/ExplainerSpace";
import { BeforeAfterSpace, ColabSpace, EbooksSpace } from "./spaces/MediaSpaces";
import { OpsSpace } from "./spaces/OpsSpace";
import { BibleView } from "./BibleView";
import { Pill } from "./primitives";
import { activateModule } from "@/lib/moduleNavigation";
import { MediaCascadeSpace } from "./spaces/MediaCascadeSpace";
import { EyeGlobeSpace } from "./spaces/EyeGlobeSpace";
import { SnapshotBlock } from "./cockpit/Blocks";
import { Orb } from "./Orb";
import { deriveOrbState } from "@/store/jarvisStore";

const MesaDiretora = lazy(() => import("./MesaDiretora"));
const SecondBrain = lazy(() => import("./SecondBrain"));

export const SPACE_ICONS: Record<string, LucideIcon> = {
  MonitorPlay, Network, BrainCircuit, Globe2, Github, Bug, Briefcase, Heart, Code2, Clapperboard, Sigma, Cpu, BookOpen,
  SplitSquareHorizontal, ShoppingBag, Globe, RadioTower, Landmark, HardDrive, MessagesSquare, Smartphone, Sparkles,
  PackageCheck, Boxes, ListTodo, ShieldCheck, Wallet,
};

function GraphFallback() {
  return <div className="glass h-[70vh] min-h-[540px] w-full rounded-lg" />;
}

function SpaceSummaryGrid() {
  const spaces = useJarvis((s) => s.spaces);
  const { spaceFilter } = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const selected = SPACE_FILTERS.some((f) => f.id === spaceFilter) ? spaceFilter : "all";
  return (
    <div className="grid gap-3">
    <div aria-label="Filtros de espaços" className="space-filters scrollbar-none flex gap-1 overflow-x-auto">
      {SPACE_FILTERS.map((f) => <button type="button" key={f.id} aria-pressed={selected === f.id} onClick={() => void navigate({ search: (prev) => ({ ...prev, spaceFilter: f.id === "all" ? undefined : f.id }), replace: true, resetScroll: false })} className={cn("ctl h-8 rounded-full", selected === f.id && "border-amber/50 text-gold")}>{f.label}</button>)}
    </div>
    <div aria-label="Grade dos espaços" className="space-grid grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
      {DOCK_GROUPS.filter((g) => !CORE_GROUP_IDS.includes(g.id)).flatMap((g) => g.spaces).filter((sp) => selected === "all" || spaceCategory(sp.id) === selected).map((sp) => {
        const st = spaces[sp.id];
        const Icon = SPACE_ICONS[sp.icon] ?? Sparkles;
        const live = !!st && (!!st.frame || !!st.streamUrl);
        const cursors = st?.cursors.filter((c) => Date.now() - c.at < 15000).length ?? 0;
        return (
          <button
            key={sp.id}
            type="button"
            onClick={() => activateModule(sp.id, "dashboard")}
            data-space-category={spaceCategory(sp.id)}
            className="space-card glass grid min-w-0 gap-1 rounded-lg p-2 text-left hover:border-amber/40"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <Icon className="space-card-icon size-3.5 shrink-0 text-amber" />
              <span className="space-card-label truncate text-[11px] text-titanium">{sp.label}</span>
            </div>
            <div className="flex gap-1">
              <Pill tone={live ? "ok" : "muted"}>{live ? "STREAM" : "--"}</Pill>
              <Pill tone={cursors ? "amber" : "muted"}>{live ? cursors : "--"} cursores</Pill>
            </div>
          </button>
        );
      })}
    </div>
    </div>
  );
}

export function SpaceContent({ space }: { space: DockSpace }) {
  switch (space.kind) {
    case "media-cascade": return <MediaCascadeSpace />;
    case "eye-globe": return <EyeGlobeSpace />;
    case "snapshot":
      return space.block ? <SnapshotBlock id={space.block} /> : null;
    case "studio-hub":
      return (
        <div className="grid gap-3">
          <SpaceSummaryGrid />
          <StudioSpace spaceId="studio-hub" />
        </div>
      );
    case "mesa":
      return (
        <ClientOnly fallback={<GraphFallback />}>
          <Suspense fallback={<GraphFallback />}>
            <MesaDiretora />
          </Suspense>
        </ClientOnly>
      );
    case "brain":
      return (
        <ClientOnly fallback={<GraphFallback />}>
          <Suspense fallback={<GraphFallback />}>
            <SecondBrain />
          </Suspense>
        </ClientOnly>
      );
    case "bible":
      return <BibleView />;
    case "studio":
      return <StudioSpace spaceId={space.id} />;
    case "video-flow":
      return <VideoFlowSpace />;
    case "explainer":
      return <ExplainerSpace />;
    case "colab":
      return <ColabSpace />;
    case "ebooks":
      return <EbooksSpace />;
    case "before-after":
      return <BeforeAfterSpace />;
    case "ops":
      return <OpsSpace def={space} />;
  }
}

/** Um espaço só sai do standby quando a ponte envia sinal real para ele. */
function spaceHasSignal(st: SpaceState | undefined): boolean {
  return (
    !!st &&
    (!!st.frame || !!st.streamUrl || st.activity.length > 0 || st.queue.length > 0 || st.deliveries.length > 0 || Object.keys(st.data).length > 0)
  );
}

/** Separa o menu em grupos ativos e a lista discreta de STANDBY. */
function useDockSections(): { groups: DockGroup[]; standby: DockSpace[] } {
  const spaces = useJarvis((s) => s.spaces);
  const groups: DockGroup[] = [];
  const standby: DockSpace[] = [];
  for (const g of DOCK_GROUPS) {
    if (CORE_GROUP_IDS.includes(g.id)) {
      groups.push(g);
      continue;
    }
    const liveSpaces = g.spaces.filter((sp) => spaceHasSignal(spaces[sp.id]));
    standby.push(...g.spaces.filter((sp) => !liveSpaces.includes(sp)));
    if (liveSpaces.length > 0) groups.push({ ...g, spaces: liveSpaces });
  }
  return { groups, standby };
}

function DockItem({ sp, muted }: { sp: DockSpace; muted?: boolean }) {
  const on = useJarvis((s) => s.ui.activeSpace === sp.id);
  const Icon = SPACE_ICONS[sp.icon] ?? Sparkles;
  return (
    <li>
      <button
        type="button"
        onClick={() => activateModule(sp.id, "dashboard")}
        aria-current={on ? "page" : undefined}
        className={cn(
          "flex w-full min-w-0 items-center gap-2 rounded px-2 py-1.5 text-left text-[12px]",
          on ? "bg-amber/15 text-gold" : muted ? "text-label hover:bg-accent hover:text-titanium" : "text-titanium/85 hover:bg-accent",
        )}
      >
        <Icon className={cn("size-3.5 shrink-0", on ? "text-amber" : "text-label")} />
        <span className="truncate">{sp.label}</span>
      </button>
    </li>
  );
}

function Dock() {
  const { groups, standby } = useDockSections();
  const [standbyOpen, setStandbyOpen] = useState(false);
  return (
    <nav aria-label="Dock de espaços dedicados" className="hud-dock hidden w-64 shrink-0 lg:block">
      <div className="glass sticky top-[150px] max-h-[calc(100dvh-162px)] overflow-y-auto rounded-lg p-2">
        {groups.map((g, gi) => (
          <div key={g.id} className={cn(gi > 0 && "mt-3 border-t border-hairline pt-3")}>
            <div className="telemetry px-2 pb-1 text-[9px] tracking-[0.2em] text-label uppercase">{g.label}</div>
            <ul className="grid gap-0.5">
              {g.spaces.map((sp) => (
                <DockItem key={sp.id} sp={sp} />
              ))}
            </ul>
          </div>
        ))}
        {standby.length > 0 && (
          <div className="mt-3 border-t border-hairline pt-2">
            <button
              type="button"
              onClick={() => setStandbyOpen((v) => !v)}
              aria-expanded={standbyOpen}
              className="telemetry flex w-full items-center justify-between rounded px-2 py-1 text-[9px] tracking-[0.2em] text-label uppercase hover:text-titanium"
            >
              <span>Standby · {standby.length}</span>
              <ChevronDown className={cn("size-3 transition-transform", standbyOpen && "rotate-180")} />
            </button>
            {standbyOpen && (
              <ul className="mt-1 grid gap-0.5">
                {standby.map((sp) => (
                  <DockItem key={sp.id} sp={sp} muted />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}

function MobileDock() {
  const active = useJarvis((s) => s.ui.activeSpace);
  const { groups, standby } = useDockSections();
  return (
    <div className="lg:hidden">
      <Select value={active} onValueChange={(v) => activateModule(v, "dashboard")}>
        <SelectTrigger className="w-full border-hairline" aria-label="Escolher espaço">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="border-hairline bg-card">
          {groups.map((g) => (
            <SelectGroup key={g.id}>
              <SelectLabel className="telemetry text-[10px] text-label">{g.label}</SelectLabel>
              {g.spaces.map((sp) => (
                <SelectItem key={sp.id} value={sp.id}>{sp.label}</SelectItem>
              ))}
            </SelectGroup>
          ))}
          {standby.length > 0 && (
            <SelectGroup>
              <SelectLabel className="telemetry text-[10px] text-label">STANDBY · {standby.length}</SelectLabel>
              {standby.map((sp) => (
                <SelectItem key={sp.id} value={sp.id} className="text-label">{sp.label}</SelectItem>
              ))}
            </SelectGroup>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

export function Dashboard() {
  const orbState = useJarvis(deriveOrbState);
  const activeId = useJarvis((s) => s.ui.activeSpace);
  const space = findSpace(activeId) ?? DOCK_GROUPS[0]!.spaces[0]!;
  return (
    <div className="hud-dashboard flex gap-3 p-3">
      <Dock />
      <main className="grid min-w-0 flex-1 content-start gap-3">
        <MobileDock />
        <div className="flex min-w-0 items-center justify-between gap-3"><h1 className="text-lg font-semibold tracking-wide text-titanium">{space.label}</h1><div className="hud-dashboard-core" aria-hidden><Orb state={orbState} size={76} /></div></div>
        <SpaceContent space={space} />
      </main>
    </div>
  );
}
