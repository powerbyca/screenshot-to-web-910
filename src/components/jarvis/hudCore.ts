/**
 * Núcleo Fotorrealista — única rotina de desenho do núcleo, compartilhada pelo Orbe,
 * pela Abertura e pela prévia Mini-Jarvis. A base visual é a fotografia real
 * (`src/assets/jarvis-core.webp`), cortada em 3 camadas concêntricas que giram em
 * sentidos opostos. Nenhuma geometria vetorial e nenhum texto são desenhados aqui.
 */
import coreUrl from "@/assets/jarvis-core.webp";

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

/** Raio do anel externo como fração da meia-largura da fotografia. */
const OUTER_RING = 0.816;
/** `R` (anel externo) que faz a fotografia inteira caber numa caixa quadrada de lado 1. */
export const CORE_FIT = OUTER_RING / 2;
/** Fronteiras radiais entre esfera, engrenagens e anel externo (vãos escuros da fotografia). */
const CUT_CORE = 0.383;
const CUT_MID = 0.645;
const FEATHER = 0.012;
const LAYER_PX = 1024;

interface CoreLayers {
  outer: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  core: HTMLCanvasElement;
}

let layers: CoreLayers | null = null;
let loading = false;

/** Recorta um anel da fotografia com bordas suaves (máscara radial, sem quadrado preto). */
function cutLayer(img: HTMLImageElement, stops: readonly (readonly [number, number])[]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = LAYER_PX;
  c.height = LAYER_PX;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const h = LAYER_PX / 2;
  ctx.drawImage(img, 0, 0, LAYER_PX, LAYER_PX);
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  for (const [at, a] of stops) g.addColorStop(clamp01(at), `rgba(0,0,0,${a})`);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LAYER_PX, LAYER_PX);
  return c;
}

/** Carrega a fotografia uma única vez (somente no navegador, chamado a partir de efeitos). */
export function ensureCoreLayers(): void {
  if (layers || loading) return;
  loading = true;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    layers = {
      core: cutLayer(img, [[0, 1], [CUT_CORE - FEATHER, 1], [CUT_CORE + FEATHER, 0]]),
      mid: cutLayer(img, [[CUT_CORE - FEATHER, 0], [CUT_CORE + FEATHER, 1], [CUT_MID - FEATHER, 1], [CUT_MID + FEATHER, 0]]),
      outer: cutLayer(img, [[CUT_MID - FEATHER, 0], [CUT_MID + FEATHER, 1], [0.88, 1], [1, 0]]),
    };
  };
  img.onerror = () => {
    loading = false;
  };
  img.src = coreUrl;
}

export interface HudFrame {
  pal: HudPalette;
  /** segundos (respiração e pulsos) */
  t: number;
  /** ângulo acumulado; anel externo gira no sentido horário, engrenagens no anti-horário */
  spin: number;
  /** 0..1 — brilho geral (OFFLINE contido, ativo cheio) */
  energy: number;
  /** 0..1 — nível real do microfone: só altera o brilho, nunca a forma */
  level?: number;
  /** 0..1 — revelação das camadas de fora para dentro (abertura) */
  reveal?: number;
  /** 0..1 — traçado do anel externo (abertura) */
  ringDraw?: number;
  alpha?: number;
  /** 0..1 — halo Esmeralda (raciocínio/execução) */
  accent?: number;
  /** fase 0..1 do pulso do halo */
  pulse?: number;
  /** 0..1 — alerta Carmim (STOP/interrupt) */
  alert?: number;
  /** true: desenha só halos (o vídeo `jarvis-core-loop.mp4` faz o papel da fotografia) */
  bare?: boolean;
}

function glow(ctx: CanvasRenderingContext2D, cx: number, cy: number, r0: number, r1: number, stops: readonly (readonly [number, string])[]) {
  const g = ctx.createRadialGradient(cx, cy, Math.max(0, r0), cx, cy, Math.max(1, r1));
  for (const [at, c] of stops) g.addColorStop(at, c);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, r1), 0, TAU);
  ctx.fill();
}

function layer(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, cx: number, cy: number, half: number, rot: number, alpha: number) {
  if (alpha <= 0.003) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha *= clamp01(alpha);
  ctx.drawImage(img, -half, -half, half * 2, half * 2);
  ctx.restore();
}

/** `R` é o raio do anel externo; a fotografia ocupa `R / 0.816` de meia-largura. */
export function drawHudCore(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, f: HudFrame) {
  ensureCoreLayers();
  const { pal, t, spin } = f;
  const e = clamp01(f.energy);
  const level = clamp01(f.level ?? 0);
  const reveal = clamp01(f.reveal ?? 1);
  const accent = clamp01(f.accent ?? 0);
  const alert = clamp01(f.alert ?? 0);
  const half = R / OUTER_RING;
  const aOuter = clamp01(reveal * 3);
  const aMid = clamp01(reveal * 3 - 1);
  const aCore = clamp01(reveal * 3 - 2);
  const flash = 0.5 + 0.5 * Math.sin(t * 6.5);

  ctx.save();
  ctx.globalAlpha *= clamp01(f.alpha ?? 1);
  ctx.imageSmoothingQuality = "high";
  ctx.globalCompositeOperation = "lighter";

  // atmosfera âmbar em volta do núcleo
  glow(ctx, cx, cy, R * 0.2, R * 1.22, [[0, rgba(pal.amber, 0.16 * e * aOuter)], [1, rgba(pal.amber, 0)]]);

  // halo Esmeralda sutil — só com raciocínio/execução reais
  if (accent > 0.01) {
    const wob = 0.75 + 0.25 * Math.sin(t * 2.4);
    glow(ctx, cx, cy, R * 0.84, R * 1.22, [
      [0, rgba(pal.emerald, 0)],
      [0.45, rgba(pal.emerald, 0.3 * accent * wob)],
      [1, rgba(pal.emerald, 0)],
    ]);
    const ph = frac(f.pulse ?? 0);
    const pr = R * (0.9 + 0.3 * ph);
    glow(ctx, cx, cy, pr - R * 0.07, pr + R * 0.07, [
      [0, rgba(pal.emerald, 0)],
      [0.5, rgba(pal.emerald, 0.28 * accent * (1 - ph))],
      [1, rgba(pal.emerald, 0)],
    ]);
  }

  // pulso de alerta Carmim
  if (alert > 0.01) {
    glow(ctx, cx, cy, R * 0.78, R * 1.22, [
      [0, rgba(pal.carmine, 0)],
      [0.5, rgba(pal.carmine, 0.55 * alert * flash)],
      [1, rgba(pal.carmine, 0)],
    ]);
  }

  if (!f.bare) {
    const L = layers;
    if (!L) {
      // fotografia ainda carregando: brilho neutro, sem geometria
      glow(ctx, cx, cy, 0, R * 0.4, [[0, rgba(pal.gold, 0.5 * e * aCore)], [1, rgba(pal.amber, 0)]]);
    } else {
      ctx.globalCompositeOperation = "screen";
      const dim = 0.5 + 0.5 * e;
      const draw = clamp01(f.ringDraw ?? 1);
      if (draw < 1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, half * 1.5, -Math.PI / 2, -Math.PI / 2 + TAU * draw);
        ctx.closePath();
        ctx.clip();
        layer(ctx, L.outer, cx, cy, half, spin * 0.6, aOuter * dim);
        ctx.restore();
      } else {
        layer(ctx, L.outer, cx, cy, half, spin * 0.6, aOuter * dim);
      }
      layer(ctx, L.mid, cx, cy, half, -spin * 0.9, aMid * dim);
      // esfera central: geometria rígida, nunca escala nem ondula
      layer(ctx, L.core, cx, cy, half, 0, aCore * (0.62 + 0.38 * e));
      ctx.globalCompositeOperation = "lighter";
      const breathe = 0.5 + 0.5 * Math.sin(t * 1.9);
      layer(ctx, L.core, cx, cy, half, 0, aCore * (0.07 * breathe * e + 0.6 * level));
    }
  }

  // brilho do núcleo acompanha a voz real; alerta tinge o centro
  if (level > 0.01) glow(ctx, cx, cy, 0, R * 0.62, [[0, rgba(pal.gold, 0.32 * level * aCore)], [1, rgba(pal.amber, 0)]]);
  if (alert > 0.01) glow(ctx, cx, cy, 0, R * 0.46, [[0, rgba(pal.carmine, 0.32 * alert * flash)], [1, rgba(pal.carmine, 0)]]);
  ctx.restore();
}
