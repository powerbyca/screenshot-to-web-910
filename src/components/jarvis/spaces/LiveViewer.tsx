import { useEffect, useRef, useState } from "react";
import { Hand, MonitorX, Square } from "lucide-react";
import { toast } from "sonner";
import { emptySpace, useJarvis } from "@/store/jarvisStore";
import { addressSpaceFor, sendControlEvent, stopRun, type LnaRequestInit } from "@/lib/jarvisBridge";
import type { BotCursor } from "@/types/jarvis";
import { cn } from "@/lib/utils";

/** WHEP (WebRTC-HTTP Egress) mínimo para stream real do Predator. */
function useWhep(url: string | null, enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!enabled || !url || typeof RTCPeerConnection === "undefined") return;
    const pc = new RTCPeerConnection();
    pc.addTransceiver("video", { direction: "recvonly" });
    pc.ontrack = (e) => {
      if (videoRef.current && e.streams[0]) videoRef.current.srcObject = e.streams[0];
    };
    let cancelled = false;
    void (async () => {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const token = useJarvis.getState().connection.bearerToken;
        // LNA: o WHEP do Predator vive em loopback/rede local — declarar o espaço de endereço
        const space = addressSpaceFor(url);
        const init: LnaRequestInit = {
          method: "POST",
          headers: { "Content-Type": "application/sdp", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: offer.sdp ?? "",
        };
        if (space !== "public") init.targetAddressSpace = space;
        const res = await fetch(url, init);
        if (!cancelled && res.ok) await pc.setRemoteDescription({ type: "answer", sdp: await res.text() });
      } catch {
        /* stream indisponível → fallback honesto */
      }
    })();
    return () => {
      cancelled = true;
      pc.close();
    };
  }, [url, enabled]);
  return videoRef;
}

export const CURSOR_TTL_MS = 15000;

/** Cursores vivos do espaço: a cada 1s expira e remove do estado os sem evento há mais de 15s. */
export function useLiveCursors(spaceId: string): BotCursor[] {
  const cursors = useJarvis((s) => s.spaces[spaceId]?.cursors);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      const st = useJarvis.getState();
      const all = st.spaces[spaceId]?.cursors ?? [];
      const fresh = all.filter((c) => at - c.at <= CURSOR_TTL_MS);
      if (fresh.length !== all.length) st.patchSpace(spaceId, { cursors: fresh });
    }, 1000);
    return () => clearInterval(id);
  }, [spaceId]);
  return (cursors ?? []).filter((c) => now - c.at <= CURSOR_TTL_MS);
}

export function LiveViewer({ spaceId, className }: { spaceId: string; className?: string }) {
  const space = useJarvis((s) => s.spaces[spaceId]) ?? emptySpace();
  const patchSpace = useJarvis((s) => s.patchSpace);
  const runActive = useJarvis((s) => s.run.status === "streaming" || s.run.status === "stopping");
  const videoRef = useWhep(space.streamUrl, space.streamKind === "webrtc");
  const hasStream = !!space.frame || (space.streamKind === "webrtc" && !!space.streamUrl);
  const recentCursors = useLiveCursors(spaceId);

  const toggleTouch = () => {
    const next = !space.touchTaken;
    const ok = sendControlEvent(spaceId, { kind: next ? "take" : "release" });
    if (!ok) {
      toast("Assumir Toque indisponível", { description: "Sem WebSocket com a Jarvis OS Bridge." });
      return;
    }
    patchSpace(spaceId, { touchTaken: next });
  };

  const rel = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  return (
    <div className={cn("glass flex min-w-0 flex-col overflow-hidden rounded-lg", className)}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-hairline px-3 py-2">
        <div className="truncate text-[11px] font-semibold tracking-[0.14em] text-label uppercase">
          Visor ao vivo {space.streamKind ? `· ${space.streamKind === "cdp" ? "CDP Screencast" : "WebRTC"}` : ""}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={toggleTouch}
            className={cn("inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]", space.touchTaken ? "border-amber bg-amber text-obsidian" : "border-hairline text-label hover:text-gold")}
          >
            <Hand className="size-3.5" /> {space.touchTaken ? "Devolver Toque" : "Assumir Toque"}
          </button>
          <button
            type="button"
            onClick={() => void stopRun()}
            disabled={!runActive}
            className="inline-flex items-center gap-1 rounded bg-carmine px-2 py-1 text-[11px] font-bold text-titanium disabled:opacity-35"
          >
            <Square className="size-3 fill-current" /> STOP
          </button>
        </div>
      </div>
      <div
        className={cn("relative aspect-video w-full bg-obsidian", space.touchTaken && "cursor-crosshair")}
        tabIndex={space.touchTaken ? 0 : -1}
        onMouseDown={(e) => space.touchTaken && sendControlEvent(spaceId, { kind: "mouse", button: e.button, ...rel(e) })}
        onWheel={(e) => space.touchTaken && sendControlEvent(spaceId, { kind: "scroll", dy: e.deltaY })}
        onKeyDown={(e) => {
          if (!space.touchTaken) return;
          e.preventDefault();
          sendControlEvent(spaceId, { kind: "key", key: e.key });
        }}
      >
        {space.streamKind === "webrtc" && space.streamUrl ? (
          <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 size-full object-contain" />
        ) : space.frame ? (
          <img src={space.frame} alt="Frame ao vivo do Predator" className="absolute inset-0 size-full object-contain" />
        ) : null}
        {!hasStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-label">
            <MonitorX className="size-8" />
            <span className="telemetry text-[11px] tracking-[0.2em]">AGUARDANDO STREAM DO PREDATOR</span>
          </div>
        )}
        {recentCursors.map((c) => (
          <div key={c.botId} className="pointer-events-none absolute transition-all duration-150" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden style={{ color: c.color }}>
              <path d="M1 1 L1 13 L5 9 L8 15 L10 14 L7 8 L13 8 Z" fill="currentColor" stroke="var(--obsidian)" strokeWidth="1" />
            </svg>
            <span className="telemetry ml-3 rounded px-1 text-[10px] whitespace-nowrap text-obsidian" style={{ background: c.color }}>
              {c.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
