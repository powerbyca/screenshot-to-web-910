import { useEffect, useRef, useState } from "react";
import { useJarvis } from "@/store/jarvisStore";
import { findSpace } from "@/lib/catalog";
import coreUrl from "@/assets/jarvis-core.webp";

const HAS_NEURAL = typeof __NEURAL_MP4__ !== "undefined" && __NEURAL_MP4__ === true;
export function NeuralTransition() {
  const transition = useJarvis((s) => s.ui.neuralTransition);
  const setUI = useJarvis((s) => s.setUI);
  const video = useRef<HTMLVideoElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const finish = () => setUI({ neuralTransition: null });
  useEffect(() => {
    if (!transition) return;
    setUnavailable(false);
    const currentVideo = video.current;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Stop" || e.key === "MediaStop") setUI({ neuralTransition: null }); };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); currentVideo?.pause(); };
  }, [transition?.id, setUI]);
  useEffect(() => {
    if (!transition) return;
    if (HAS_NEURAL && !unavailable) return;
    const timer = window.setTimeout(() => setUI({ neuralTransition: null }), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
    return () => window.clearTimeout(timer);
  }, [transition?.id, unavailable, setUI]);
  if (!transition) return null;
  return <div role="dialog" aria-label="Transição Motor Neural" className="neural-transition fixed inset-0 z-[90] flex items-center justify-center bg-obsidian/75">
    {HAS_NEURAL && !unavailable ? <video key={transition.id} ref={video} src="/media/motor_neural_oficial_hd_voz_sistema.mp4" autoPlay playsInline preload="auto" onEnded={finish} onError={() => setUnavailable(true)} controls className="size-full object-contain" />
      : <div className="neural-radial pointer-events-none"><img src={coreUrl} alt="" width={180} height={180} className="size-44 object-contain" /></div>}
    <span className="absolute bottom-20 text-sm text-gold">{findSpace(transition.moduleId)?.label}</span>
    <div className="absolute bottom-4 right-4 flex gap-2">
      <button type="button" onClick={finish} className="ctl ctl-voice h-11 rounded-full">Pular</button>
      <button type="button" onClick={finish} className="ctl ctl-pause h-11 rounded-full">STOP</button>
    </div>
  </div>;
}
