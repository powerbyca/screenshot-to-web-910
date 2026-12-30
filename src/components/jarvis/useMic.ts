import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useJarvis } from "@/store/jarvisStore";
import { silenceSpeech, transcribe } from "@/lib/jarvisBridge";
import { handleMediaCommand } from "@/lib/mediaController";
import { handleStageCommand } from "@/lib/stageFeedback";

/** One microphone session; disposal never sends a partial recording. */
export function useMic(onText: (text: string) => void) {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(false);
  const generation = useRef(0);
  const starting = useRef(false);
  const setUI = useJarvis((s) => s.setUI);
  const listening = useJarvis((s) => s.ui.listening);

  const dispose = useCallback(() => {
    generation.current++;
    starting.current = false;
    const rec = recRef.current;
    recRef.current = null;
    if (rec) { rec.onstop = null; rec.ondataavailable = null; if (rec.state !== "inactive") rec.stop(); }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== "closed") void ctxRef.current.close();
    ctxRef.current = null;
    if (mounted.current) setAnalyser(null);
    setUI({ listening: false });
  }, [setUI]);
  useEffect(() => {
    mounted.current = true;
    window.addEventListener("jarvis-stop-audio", dispose);
    return () => { mounted.current = false; window.removeEventListener("jarvis-stop-audio", dispose); dispose(); };
  }, [dispose]);
  const stop = useCallback(() => {
    if (recRef.current?.state === "recording") recRef.current.stop();
  }, []);
  const start = useCallback(async () => {
    if (starting.current || recRef.current?.state === "recording") return;
    silenceSpeech();
    // User's microphone gesture also interrupts the system video voice immediately.
    setUI({ neuralTransition: null });
    const status = useJarvis.getState().connection.status;
    if (status === "offline" || status === "connecting") {
      toast("Voz indisponível", { description: "Ponte local offline — conecte ao Predator (Audio API :8643)." });
      return;
    }
    starting.current = true;
    const session = ++generation.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || session !== generation.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      setAnalyser(an);
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (ctx.state !== "closed") void ctx.close();
        recRef.current = null;
        streamRef.current = null;
        ctxRef.current = null;
        if (!mounted.current || session !== generation.current) return;
        setAnalyser(null);
        setUI({ listening: false });
        try {
          const { text, filtered } = await transcribe(new Blob(chunks, { type: rec.mimeType }));
          if (!mounted.current || session !== generation.current) return;
          if (filtered) toast("Transcrição filtrada pelo Hermes");
          if (text && !handleMediaCommand(text) && !handleStageCommand(text)) onText(text);
        } catch (e) {
          if (mounted.current && session === generation.current) toast("Falha na transcrição", { description: e instanceof Error ? e.message : String(e) });
        }
      };
      recRef.current = rec;
      rec.start();
      setUI({ listening: true });
    } catch (e) {
      if (session === generation.current) {
        dispose();
        if (mounted.current) toast("Microfone indisponível", { description: e instanceof Error ? e.message : String(e) });
      }
    } finally { if (session === generation.current) starting.current = false; }
  }, [dispose, onText, setUI]);
  return { analyser, listening, start, stop };
}
