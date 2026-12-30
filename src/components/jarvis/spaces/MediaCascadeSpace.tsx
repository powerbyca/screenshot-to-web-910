import { useLayoutEffect, useRef, useState } from "react";
import { useJarvis } from "@/store/jarvisStore";
import { formatDuration } from "@/lib/mediaContract";
import { searchMedia, selectMedia } from "@/lib/mediaController";

export function MediaCascadeSpace() {
  const media = useJarvis((s) => s.media);
  const ready = useJarvis((s) => s.connection.wsConnected && (s.connection.status === "connected" || s.connection.status === "degraded"));
  const [query, setQuery] = useState(media.query);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const orb = document.querySelector<HTMLElement>("[data-orb-core]")?.getBoundingClientRect();
    if (!orb || !root.current) return;
    for (const card of root.current.querySelectorAll<HTMLElement>("[data-media-card]")) {
      const r = card.getBoundingClientRect();
      card.style.transformOrigin = `${orb.left + orb.width / 2 - r.left}px ${orb.top + orb.height / 2 - r.top}px`;
    }
  }, [media.results]);
  return <div ref={root} className={`grid gap-4 ${media.selected ? "media-cascade-retract" : ""}`}>
    <form onSubmit={(e) => { e.preventDefault(); searchMedia(query); }} className="flex min-w-0 items-center gap-2">
      <input aria-label="Artista ou tema de vídeo" placeholder="Artista ou tema…" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-hairline bg-transparent px-3 py-2 text-sm text-titanium" />
      <button type="submit" className="ctl ctl-voice h-11 rounded-full">Buscar vídeos</button>
    </form>
    {!ready || media.status === "waiting" ? <p role="status" className="telemetry py-8 text-center text-xs text-label">AGUARDANDO PONTE DE MÍDIA</p>
      : media.status === "searching" ? <p role="status" className="telemetry py-8 text-center text-xs text-gold">Buscando vídeos incorporáveis…</p>
      : media.results.length === 0 ? <p role="status" className="py-8 text-center text-sm text-label">Nenhum vídeo incorporável recebido.</p>
      : <ol aria-label="Resultados de vídeos" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {media.results.map((v, i) => <li key={v.id} data-media-card className="animate-blade-born">
          <button type="button" aria-label={`Reproduzir ${i + 1}: ${v.title}`} onClick={() => selectMedia(v)} className="stage-depth grid h-full w-full gap-2 overflow-hidden rounded-xl p-3 text-left">
            {v.thumbnail ? <img src={v.thumbnail} alt="" width={320} height={180} loading="lazy" className="aspect-video w-full rounded-lg object-cover" /> : <span className="flex aspect-video items-center justify-center rounded-lg text-xs text-label">Capa não enviada pela ponte</span>}
            <span className="flex min-w-0 items-start gap-2"><span className="telemetry shrink-0 text-gold">{i + 1}</span><span className="text-sm text-titanium">{v.title}</span></span>
            <span className="telemetry text-xs text-label">{formatDuration(v.durationSeconds)}</span>
          </button>
        </li>)}
      </ol>}
    {media.error && <p role="alert" className="text-sm text-label">{media.error}</p>}
  </div>;
}
