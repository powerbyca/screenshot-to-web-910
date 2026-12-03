/**
 * Trilha da Abertura — sintetizada na hora com Web Audio API (nenhum arquivo externo).
 * Só toca depois de um gesto humano (política de autoplay); sem gesto, fica muda e não
 * cria AudioContext. O encerramento sempre usa release suave (sem clique).
 */
export interface BootAudioHandle {
  stop: (fast?: boolean) => void;
}

type ActivationNavigator = Navigator & { userActivation?: { hasBeenActive: boolean } };

export function playBootAudio(total = 4.5): BootAudioHandle | null {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return null;
  const activation = (navigator as ActivationNavigator).userActivation;
  if (activation && !activation.hasBeenActive) return null;

  const ctx = new AudioContext();
  if (ctx.state !== "running") {
    void ctx.resume().catch(() => undefined);
    if (!activation) {
      void ctx.close().catch(() => undefined);
      return null;
    }
  }

  const t0 = ctx.currentTime + 0.03;
  const end = t0 + total;
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.exponentialRampToValueAtTime(0.5, t0 + 0.08);
  master.gain.setValueAtTime(0.5, end - 0.9);
  master.gain.exponentialRampToValueAtTime(0.0001, end);
  master.connect(comp).connect(ctx.destination);

  // eco curto para dar espaço
  const delay = ctx.createDelay(1);
  const fb = ctx.createGain();
  delay.delayTime.value = 0.23;
  fb.gain.value = 0.32;
  delay.connect(fb).connect(delay);
  delay.connect(master);

  const sources: AudioScheduledSourceNode[] = [];
  const osc = (type: OscillatorType, freq: number, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    o.detune.value = detune;
    sources.push(o);
    return o;
  };
  const env = (points: [number, number][]) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    for (const [at, v] of points) g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t0 + at);
    return g;
  };

  // drone grave com filtro que abre e fecha
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 4;
  lp.frequency.setValueAtTime(110, t0);
  lp.frequency.exponentialRampToValueAtTime(950, t0 + total * 0.45);
  lp.frequency.exponentialRampToValueAtTime(260, end);
  const droneGain = env([[0.6, 0.2], [total * 0.45, 0.26], [total * 0.82, 0.12], [total, 0]]);
  osc("sawtooth", 55, -7).connect(lp);
  osc("sawtooth", 55, 7).connect(lp);
  osc("sawtooth", 110, 3).connect(lp);
  lp.connect(droneGain).connect(master);
  osc("sine", 41.2).connect(env([[0.5, 0.3], [total * 0.8, 0.22], [total, 0]])).connect(master);

  // clarão inicial
  const hit = osc("sine", 180);
  hit.frequency.exponentialRampToValueAtTime(48, t0 + 0.5);
  hit.connect(env([[0.02, 0.5], [0.7, 0]])).connect(master);

  // acorde da revelação
  [220, 329.63, 440, 554.37].forEach((f, i) => {
    const g = env([[0.65, 0], [1.1 + i * 0.06, 0.05], [2.0, 0.045], [2.7, 0]]);
    osc("sine", f, i % 2 ? 5 : -5).connect(g);
    g.connect(master);
    g.connect(delay);
  });

  // subida do túnel (ruído filtrado)
  const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0);
  let seed = 1337;
  for (let i = 0; i < ch.length; i++) {
    seed = (seed * 16807) % 2147483647;
    ch[i] = (seed / 2147483647) * 2 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  sources.push(noise);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(280, t0 + 1.9);
  bp.frequency.exponentialRampToValueAtTime(6200, t0 + 2.7);
  noise.connect(bp).connect(env([[1.95, 0], [2.6, 0.2], [2.85, 0]])).connect(master);

  // impacto de entrada no plexo
  const impact = osc("sine", 120);
  impact.frequency.setValueAtTime(120, t0 + 2.7);
  impact.frequency.exponentialRampToValueAtTime(38, t0 + 3.3);
  impact.connect(env([[2.69, 0], [2.72, 0.55], [3.6, 0]])).connect(master);

  // quatro nós acendendo
  [1318.5, 1760, 1975.5, 2637].forEach((f, i) => {
    const at = 2.95 + i * 0.15;
    const g = env([[at, 0], [at + 0.01, 0.045], [at + 0.22, 0]]);
    osc("sine", f).connect(g);
    g.connect(master);
    g.connect(delay);
  });

  sources.forEach((s) => {
    s.start(s === noise ? t0 + 1.9 : t0);
    s.stop(end + 0.15);
  });

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    void ctx.close().catch(() => undefined);
  };
  const timer = window.setTimeout(close, (total + 0.6) * 1000);

  return {
    stop: (fast = true) => {
      if (closed) return;
      window.clearTimeout(timer);
      const now = ctx.currentTime;
      const rel = fast ? 0.18 : 0.6;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + rel);
      window.setTimeout(close, (rel + 0.1) * 1000);
    },
  };
}
