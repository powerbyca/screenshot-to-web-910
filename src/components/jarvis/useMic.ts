import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { useJarvis } from "@/store/jarvisStore";
import { transcribe } from "@/lib/jarvisBridge";
import { handleMediaCommand } from "@/lib/mediaController";

/** Microfone real → Audio API :8643. Onda do Orbe usa o AnalyserNode deste stream. */
export function useMic(onText: (text: string) => void) {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const setUI = useJarvis((s) => s.setUI);
  const listening = useJarvis((s) => s.ui.listening);

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const start = useCallback(async () => {
    const status = useJarvis.getState().connection.status;
    if (status === "offline" || status === "connecting") {
      toast("Voz indisponível", { description: "Ponte local offline — conecte ao Predator (Audio API :8643)." });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      ctxRef.current = ctx;
      setAnalyser(an);
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
        setAnalyser(null);
        setUI({ listening: false });
        try {
          const { text, filtered } = await transcribe(new Blob(chunks, { type: rec.mimeType }));
          if (filtered) toast("Transcrição filtrada pelo Hermes", { description: "X-Hermes-Transcript-Filtered: true" });
          if (text && !handleMediaCommand(text)) onText(text);
        } catch (e) {
          toast("Falha na transcrição", { description: e instanceof Error ? e.message : String(e) });
        }
      };
      recRef.current = rec;
      rec.start();
      setUI({ listening: true });
    } catch (e) {
      toast("Microfone indisponível", { description: e instanceof Error ? e.message : String(e) });
    }
  }, [onText, setUI]);

  return { analyser, listening, start, stop };
}
