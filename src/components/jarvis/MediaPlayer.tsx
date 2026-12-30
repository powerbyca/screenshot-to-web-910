import { useEffect, useRef, useState } from "react";
import coreUrl from "@/assets/jarvis-core.webp";
import { useJarvis } from "@/store/jarvisStore";
import { explainMedia, handleMediaCommand, returnMediaCascade, watchQuietly } from "@/lib/mediaController";
import { cn } from "@/lib/utils";
import { useMic } from "./useMic";
import { VoiceButton } from "./cockpit/Controls";

export function MediaPlayer() {
  const media = useJarvis((s) => s.media);
  const patch = useJarvis((s) => s.patchMedia);
  const connected = useJarvis((s) => s.connection.wsConnected);
  const video = useRef<HTMLVideoElement>(null);
  const root = useRef<HTMLElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [command, setCommand] = useState("");
  const mic = useMic(handleMediaCommand);
  const selected = media.selected;
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  useEffect(() => {
    const orb = document.querySelector<HTMLElement>("[data-orb-core]")?.getBoundingClientRect();
    const el = root.current;
    if (orb && el) {
      const r = el.getBoundingClientRect();
      el.style.transformOrigin = `${orb.left + orb.width / 2 - r.left}px ${orb.top + orb.height / 2 - r.top}px`;
    }
  }, [selected?.id]);
  const sendYoutube = (func: string, args: unknown[] = []) => {
    if (!selected || selected.kind !== "youtube") return;
    iframe.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), new URL(selected.url).origin);
  };
  useEffect(() => {
    const el = video.current;
    if (el) {
      if (media.paused || !connected) el.pause();
      else void el.play().catch(() => patch({ paused: true, error: "Toque em Reproduzir para iniciar o vídeo." }));
    }
    sendYoutube(media.paused || !connected ? "pauseVideo" : "playVideo");
    // The selected URL is validated and only changes when choosing a real result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.paused, connected, selected?.id, patch]);
  useEffect(() => {
    if (!selected || selected.kind !== "youtube") return;
    const receive = (event: MessageEvent) => {
      if (event.source !== iframe.current?.contentWindow || event.origin !== new URL(selected.url).origin) return;
      try {
        const value: unknown = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (typeof value !== "object" || !value) return;
        const d = value as Record<string, unknown>;
        const info = d["info"];
        if (d["event"] === "infoDelivery" && typeof info === "object" && info !== null) {
          const t = (info as Record<string, unknown>)["currentTime"];
          if (typeof t === "number" && Number.isFinite(t)) patch({ currentTime: t });
        }
      } catch { /* Ignore unrelated player messages. */ }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [selected, patch]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") patch({ view: "floating" }); };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); video.current?.pause(); };
  }, [patch]);
  if (!selected || media.view === "cascade") return null;
  const floating = media.view === "floating";
  const youtubeUrl = selected.kind === "youtube" ? `${selected.url}${selected.url.includes("?") ? "&" : "?"}enablejsapi=1&autoplay=1&playsinline=1` : null;
  return <section ref={root} aria-label="Player interno de vídeos" style={floating ? { transform: `translate(${position.x}px, ${position.y}px)` } : {}} className={cn("media-player", floating && "media-player-floating", media.quiet && "media-player-quiet")}>
    {floating && <div aria-label="Mover vídeo flutuante" title="Arraste para mover" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { ...position, px: e.clientX, py: e.clientY }; }} onPointerMove={(e) => {
      if (!drag.current || !root.current) return;
      const r = root.current.getBoundingClientRect();
      const left = r.left - position.x, top = r.top - position.y;
      setPosition({ x: Math.max(-left, Math.min(window.innerWidth - r.width - left, drag.current.x + e.clientX - drag.current.px)), y: Math.max(-top, Math.min(window.innerHeight - 48 - top, drag.current.y + e.clientY - drag.current.py)) });
    }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} className="cursor-grab touch-none px-3 py-2 text-xs text-label">Vídeo · arraste para mover</div>}
    <div className="media-screen">
      {youtubeUrl ? <iframe ref={iframe} title={selected.title} src={youtubeUrl} allow="autoplay; encrypted-media; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="size-full border-0" onLoad={() => {
        iframe.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: selected.id }), new URL(selected.url).origin);
        sendYoutube(media.paused ? "pauseVideo" : "playVideo");
      }} />
        : <video ref={video} src={selected.url} controls playsInline preload="metadata" onTimeUpdate={(e) => patch({ currentTime: e.currentTarget.currentTime })} onPause={() => patch({ paused: true })} onPlay={() => patch({ paused: false, error: null })} onError={() => patch({ error: "O vídeo não pôde ser reproduzido pela ponte.", paused: true })} className="size-full object-contain" />}
    </div>
    <div className="media-player-controls flex flex-wrap items-center gap-2 p-3">
      <h2 className="min-w-0 basis-full text-sm text-titanium">{selected.title}</h2>
      <button type="button" onClick={() => patch({ paused: !media.paused })} className="ctl ctl-voice h-11 rounded-full">{media.paused ? "Reproduzir" : "Pausar vídeo"}</button>
      <button type="button" onClick={watchQuietly} className="ctl h-11 rounded-full text-label">Assistir</button>
      <button type="button" onClick={explainMedia} className="ctl h-11 rounded-full text-label">Explica o que está passando</button>
      <button type="button" onClick={() => patch({ view: floating ? "fullscreen" : "floating" })} className="ctl h-11 rounded-full text-label">{floating ? "Ampliar vídeo" : "Minimizar vídeo"}</button>
      <button type="button" onClick={returnMediaCascade} className="ctl h-11 rounded-full text-label">Nova busca</button>
      {!floating && <form onSubmit={(e) => { e.preventDefault(); handleMediaCommand(command); setCommand(""); }} className="flex w-full min-w-0 items-center gap-2">
        <input aria-label="Comando do vídeo" value={command} onChange={(e) => setCommand(e.target.value)} placeholder="Assistir, explica, minimiza, nova busca…" className="min-w-0 flex-1 bg-transparent p-2 text-sm text-titanium" />
        <VoiceButton listening={mic.listening} onToggle={mic.listening ? mic.stop : mic.start} />
        <button type="submit" className="ctl h-11 rounded-full text-label">Enviar comando</button>
      </form>}
    </div>
    {!floating && <img src={coreUrl} alt="Núcleo Jarvis" width={56} height={56} className="pointer-events-none absolute right-4 top-4 size-14 rounded-full opacity-70" />}
    {media.explaining && !floating && <aside aria-label="Explicação do vídeo" className="media-explanation stage-crystal rounded-2xl p-4">
      <h3 className="mb-3 text-sm text-gold">Interlocução viva</h3>
      <p role="status" className="whitespace-pre-wrap text-sm leading-relaxed text-titanium">{!connected ? "AGUARDANDO PONTE DE MÍDIA" : media.explanation ?? "Aguardando explicação real da ponte…"}</p>
      <button type="button" onClick={() => patch({ explaining: false, paused: false })} className="ctl ctl-voice mt-4 h-11 rounded-full">Voltar a assistir</button>
    </aside>}
    {media.error && <p role="alert" className="px-3 pb-2 text-xs text-label">{media.error}</p>}
  </section>;
}
