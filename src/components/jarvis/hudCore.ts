/**
 * Núcleo HUD Mecânico (Canvas 2D, 60fps) — desenho único compartilhado pelo Orbe,
 * pela Abertura e pela prévia Mini-Jarvis. Cores vêm dos tokens de `src/styles.css`.
 * O centro permanece sempre limpo: nenhum texto é desenhado aqui.
 */
export type Rgb = readonly [number, number, number];

export interface HudPalette {
  amber: Rgb;
  gold: Rgb;
  emerald: Rgb;
  carmine: Rgb;
  titanium: Rgb;
  label: Rgb;
  obsidian: Rgb;
}

/** Usado apenas se o navegador não conseguir resolver o token CSS. */
const FALLBACK: HudPalette = {
  amber: [230, 159, 56],
  gold: [246, 196, 109],
  emerald: [16, 185, 129],
  carmine: [239, 68, 68],
  titanium: [241, 244, 249],
  label: [139, 149, 167],
  obsidian: [8, 9, 13],
};

export const TAU = Math.PI * 2;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
export const frac = (v: number) => v - Math.floor(v);
/** Pseudo-aleatório determinístico (layout estável, sem Math.random). */
export const hash = (i: number, k: number) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);
export const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${clamp01(a).toFixed(3)})`;

export function readHudPalette(el: Element): HudPalette {
  const cs = getComputedStyle(el);
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  const read = (name: keyof HudPalette): Rgb => {
    const fb = FALLBACK[name];
    const v = cs.getPropertyValue(`--${name}`).trim();
    if (!pctx || !v) return fb;
    try {
      pctx.clearRect(0, 0, 1, 1);
      pctx.fillStyle = `rgb(${fb[0]},${fb[1]},${fb[2]})`;
      pctx.fillStyle = v;
      pctx.fillRect(0, 0, 1, 1);
      const d = pctx.getImageData(0, 0, 1, 1).data;
      return [d[0] ?? fb[0], d[1] ?? fb[1], d[2] ?? fb[2]];
    } catch {
      return fb;
    }
  };
  return {
    amber: read("amber"),
    gold: read("gold"),
    emerald: read("emerald"),
    carmine: read("carmine"),
    titanium: read("titanium"),
    label: read("label"),
    obsidian: read("obsidian"),
  };
}

/** Prepara o canvas (DPR ≤ 2) e roda `frame` a cada quadro até ele retornar `false`. */
export function startHudLoop(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  frame: (ctx: CanvasRenderingContext2D, t: number, dt: number) => boolean | void,
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => undefined;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let raf = 0;
  let t0 = -1;
  let last = 0;
  const tick = (now: number) => {
    if (t0 < 0) {
      t0 = now;
      last = now;
    }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    if (frame(ctx, (now - t0) / 1000, dt) !== false) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

export interface HudFrame {
  pal: HudPalette;
  /** segundos (respiração e faíscas) */
  t: number;
  /** ângulo acumulado; cada anel usa um múltiplo com sinal próprio */
  spin: number;
  /** 0..1 — brilho geral (OFFLINE contido, ativo cheio) */
  energy: number;
  /** 0..1 — nível real do microfone */
  level?: number;
  /** forma de onda real do AnalyserNode (desenhada em anel) */
  wave?: Uint8Array | null;
  /** 0..1 — revelação das camadas de fora para dentro */
  reveal?: number;
  /** 0..1 — traçado do anel externo */
  ringDraw?: number;
  alpha?: number;
  /** 0..1 — pulsos Esmeralda (raciocínio/execução) */
  accent?: number;
  /** fase 0..1 dos pulsos */
  pulse?: number;
  /** 0..1 — alerta Carmim (STOP/interrupt) */
  alert?: number;
}

function ring(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, a0 = 0, a1 = TAU) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, a0, a1);
  ctx.stroke();
}

function ticks(ctx: CanvasRenderingContext2D, cx: number, cy: number, rIn: number, rOut: number, n: number, rot: number, every = 0, rLong = rIn) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const inner = every > 0 && i % every === 0 ? rLong : rIn;
    ctx.moveTo(cx + c * inner, cy + s * inner);
    ctx.lineTo(cx + c * rOut, cy + s * rOut);
  }
  ctx.stroke();
}

function gearPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rOut: number, rIn: number, teeth: number, rot: number) {
  const step = TAU / teeth;
  const p = (r: number, a: number, move = false) => {
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (move) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  };
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * step;
    p(rIn, a, i === 0);
    p(rIn, a + step * 0.24);
    p(rOut, a + step * 0.34);
    p(rOut, a + step * 0.66);
    p(rIn, a + step * 0.76);
  }
  ctx.closePath();
}

const SEGMENTS = [0.42, 0.16, 0.7, 0.22, 0.5, 0.12, 0.34, 0.6, 0.26, 0.48];

function segmentedArcs(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number, gap: number) {
  let a = 0;
  let i = 0;
  while (a < TAU - gap) {
    const len = Math.min((SEGMENTS[i % SEGMENTS.length] ?? 0.3) * 0.9, TAU - gap - a);
    ring(ctx, cx, cy, r, rot + a, rot + a + len);
    a += len + gap;
    i++;
  }
}

export function drawHudCore(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, f: HudFrame) {
  const { pal, t, spin } = f;
  const e = clamp01(f.energy);
  const level = clamp01(f.level ?? 0);
  const reveal = f.reveal ?? 1;
  const accent = clamp01(f.accent ?? 0);
  const alert = clamp01(f.alert ?? 0);
  const la = (i: number) => clamp01(reveal * 9 - i);
  const px = Math.max(1, R / 150);

  ctx.save();
  ctx.globalAlpha *= clamp01(f.alpha ?? 1);
  ctx.lineCap = "butt";

  // halo
  const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.25);
  halo.addColorStop(0, rgba(pal.amber, 0.2 * e * la(0)));
  halo.addColorStop(1, rgba(pal.amber, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.25, 0, TAU);
  ctx.fill();

  // 0 · anel externo de precisão
  ctx.lineWidth = px * 1.4;
  ctx.strokeStyle = rgba(pal.gold, (0.35 + 0.45 * e) * la(0));
  ring(ctx, cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(f.ringDraw ?? 1));

  // 1 · escala de precisão
  ctx.lineWidth = px;
  ctx.strokeStyle = rgba(pal.amber, (0.25 + 0.4 * e) * la(1));
  ticks(ctx, cx, cy, R * 0.945, R * 0.97, 180, spin * 0.15, 5, R * 0.925);
  ctx.strokeStyle = rgba(pal.gold, (0.4 + 0.5 * e) * la(1));
  ctx.lineWidth = px * 1.6;
  ticks(ctx, cx, cy, R * 0.91, R * 0.97, 12, spin * 0.15);

  // 2 · micro-pontos
  ctx.fillStyle = rgba(pal.gold, (0.3 + 0.5 * e) * la(2));
  for (let i = 0; i < 72; i++) {
    const a = -spin * 0.3 + (i / 72) * TAU;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * R * 0.885, cy + Math.sin(a) * R * 0.885, i % 6 === 0 ? px * 1.5 : px * 0.8, 0, TAU);
    ctx.fill();
  }

  // 3 · arcos segmentados
  ctx.lineWidth = R * 0.034;
  ctx.strokeStyle = rgba(pal.amber, (0.3 + 0.5 * e) * la(3));
  segmentedArcs(ctx, cx, cy, R * 0.835, spin * 0.6, 0.09);
  ctx.lineWidth = px;
  ctx.strokeStyle = rgba(pal.gold, (0.25 + 0.35 * e) * la(3));
  ring(ctx, cx, cy, R * 0.8);

  // 4 · engrenagem maior (sentido oposto)
  gearPath(ctx, cx, cy, R * 0.765, R * 0.71, 48, -spin * 0.8);
  ctx.arc(cx, cy, R * 0.685, 0, TAU);
  ctx.fillStyle = rgba(pal.amber, (0.08 + 0.14 * e) * la(4));
  ctx.fill("evenodd");
  gearPath(ctx, cx, cy, R * 0.765, R * 0.71, 48, -spin * 0.8);
  ctx.lineWidth = px * 1.2;
  ctx.strokeStyle = rgba(pal.gold, (0.35 + 0.5 * e) * la(4));
  ctx.stroke();

  // 5 · anel tracejado + colchetes espessos
  ctx.setLineDash([R * 0.03, R * 0.022]);
  ctx.lineDashOffset = -spin * R * 0.5;
  ctx.lineWidth = px;
  ctx.strokeStyle = rgba(pal.gold, (0.3 + 0.4 * e) * la(5));
  ring(ctx, cx, cy, R * 0.655);
  ctx.setLineDash([]);
  ctx.lineWidth = R * 0.05;
  ctx.strokeStyle = rgba(pal.amber, (0.22 + 0.4 * e) * la(5));
  for (let k = 0; k < 3; k++) {
    const a = -spin * 1.2 + (k / 3) * TAU;
    ring(ctx, cx, cy, R * 0.6, a, a + 1.45);
  }

  // 6 · engrenagem menor
  gearPath(ctx, cx, cy, R * 0.525, R * 0.475, 28, spin * 1.4);
  ctx.arc(cx, cy, R * 0.455, 0, TAU);
  ctx.fillStyle = rgba(pal.amber, (0.1 + 0.16 * e) * la(6));
  ctx.fill("evenodd");
  gearPath(ctx, cx, cy, R * 0.525, R * 0.475, 28, spin * 1.4);
  ctx.lineWidth = px * 1.2;
  ctx.strokeStyle = rgba(pal.gold, (0.4 + 0.5 * e) * la(6));
  ctx.stroke();

  // 7 · escala interna + entalhes rápidos
  ctx.lineWidth = px;
  ctx.strokeStyle = rgba(pal.amber, (0.3 + 0.4 * e) * la(7));
  ticks(ctx, cx, cy, R * 0.405, R * 0.435, 60, -spin * 0.5, 5, R * 0.39);
  ctx.lineWidth = px * 1.6;
  ctx.strokeStyle = rgba(alert > 0.5 ? pal.carmine : pal.gold, (0.45 + 0.5 * e) * la(7));
  ring(ctx, cx, cy, R * 0.36);
  ctx.lineWidth = R * 0.018;
  ctx.strokeStyle = rgba(pal.gold, (0.4 + 0.5 * e) * la(7));
  for (let k = 0; k < 4; k++) {
    const a = spin * 2 + (k / 4) * TAU;
    ring(ctx, cx, cy, R * 0.325, a, a + 0.5);
  }

  // onda circular real do microfone
  if (f.wave && f.wave.length > 0) {
    const n = 128;
    const stepW = f.wave.length / n;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const v = ((f.wave[Math.floor((i % n) * stepW)] ?? 128) - 128) / 128;
      const a = (i / n) * TAU - Math.PI / 2;
      const r = R * (0.285 + v * 0.07);
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.lineWidth = px * 1.5;
    ctx.strokeStyle = rgba(pal.gold, 0.9);
    ctx.stroke();
  }

  // 8 · núcleo óptico vivo (centro limpo)
  const breathe = 0.5 + 0.5 * Math.sin(t * 1.9);
  const cr = R * (0.27 + 0.02 * breathe + 0.07 * level);
  const coreTint = alert > 0.5 ? pal.carmine : pal.amber;
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
  core.addColorStop(0, rgba(pal.titanium, (0.55 + 0.4 * e) * la(8)));
  core.addColorStop(0.16, rgba(pal.gold, (0.5 + 0.45 * e) * la(8)));
  core.addColorStop(0.5, rgba(coreTint, (0.2 + 0.3 * e + 0.15 * level) * la(8)));
  core.addColorStop(1, rgba(coreTint, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, cr, 0, TAU);
  ctx.fill();
  ctx.lineWidth = px;
  ctx.strokeStyle = rgba(pal.titanium, (0.2 + 0.3 * e) * la(8));
  ring(ctx, cx, cy, R * 0.1);

  // pulsos Esmeralda
  if (accent > 0.01) {
    const ph0 = f.pulse ?? 0;
    for (let k = 0; k < 2; k++) {
      const ph = frac(ph0 + k * 0.5);
      ctx.lineWidth = px * 1.6;
      ctx.strokeStyle = rgba(pal.emerald, (1 - ph) * 0.75 * accent);
      ring(ctx, cx, cy, R * (0.36 + ph * 0.64));
    }
    ctx.fillStyle = rgba(pal.emerald, 0.9 * accent);
    for (let k = 0; k < 3; k++) {
      const a = spin * 0.9 + (k / 3) * TAU;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * R * 0.885, cy + Math.sin(a) * R * 0.885, px * 2.6, 0, TAU);
      ctx.fill();
    }
  }

  // alerta Carmim
  if (alert > 0.01) {
    const fl = 0.55 + 0.45 * Math.sin(t * 9);
    ctx.lineWidth = px * 2;
    ctx.strokeStyle = rgba(pal.carmine, fl * alert);
    ring(ctx, cx, cy, R);
    ctx.lineWidth = R * 0.034;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU - 0.26;
      ring(ctx, cx, cy, R * 0.835, a, a + 0.52);
    }
  }

  // faíscas sutis
  ctx.lineWidth = px * 1.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const ph = frac(t * (0.1 + hash(i, 1) * 0.18) + hash(i, 2));
    const a = hash(i, 3) * TAU + t * 0.04;
    const r = R * (0.4 + ph * 0.78);
    const al = Math.sin(Math.PI * ph) * e * 0.75 * la(3);
    if (al < 0.02) continue;
    ctx.strokeStyle = rgba(pal.gold, al);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a) * (r + R * 0.022), cy + Math.sin(a) * (r + R * 0.022));
    ctx.stroke();
  }
  ctx.restore();
}
