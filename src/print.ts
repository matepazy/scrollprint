import { PRINT_RINGS } from './stats';

const STEPS = 144;

/**
 * The scrollprint: a fingerprint drawn from watch history. Each ridge is two weeks
 * (January in the middle), each direction is an hour of the day (midnight at the top),
 * and a ridge gets thicker where more videos were watched.
 */
export function drawPrint(
  ctx: CanvasRenderingContext2D,
  print: number[][],
  o: { x: number; y: number; r: number; color: string; progress?: number; time?: number },
) {
  const { x, y, r, color, progress = 1, time = 0 } = o;
  const peak = Math.max(1, ...print.flat());
  const seed = print.flat().reduce((a, n, i) => (a + n * (i + 1)) % 997, 0) / 997;
  const gap = r / PRINT_RINGS;
  ctx.fillStyle = color;
  for (let i = 0; i < PRINT_RINGS; i++) {
    const p = Math.min(1, Math.max(0, progress * 1.6 - (i / PRINT_RINGS) * 0.6));
    if (p <= 0) continue;
    const outer: [number, number][] = [];
    const inner: [number, number][] = [];
    const base = (i + 0.7) * gap;
    for (let s = 0; s <= Math.round(STEPS * p); s++) {
      const f = s / STEPS;
      const h = f * 24;
      const h0 = Math.floor(h) % 24;
      const mix = h - Math.floor(h);
      const smooth = mix * mix * (3 - 2 * mix);
      const v = print[i][h0] * (1 - smooth) + print[i][(h0 + 1) % 24] * smooth;
      const thick = gap * (0.1 + 0.78 * Math.sqrt(v / peak));
      const a = f * Math.PI * 2 - Math.PI / 2;
      const warp =
        1 + 0.075 * Math.sin(2 * a + i * 0.13 + seed * 6 + time * 0.25) + 0.045 * Math.sin(3 * a - i * 0.09 + seed * 11 - time * 0.18);
      const at = (d: number): [number, number] => [
        x + Math.cos(a) * (base * warp + d) * 0.8,
        y + Math.sin(a) * (base * warp + d) * 1.06 + (1 - i / PRINT_RINGS) * r * 0.1,
      ];
      outer.push(at(thick / 2));
      inner.push(at(-thick / 2));
    }
    ctx.beginPath();
    [...outer, ...inner.reverse()].forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.fill();
  }
}

/** Keeps a canvas sized to its box and draws the print into it. Returns a stop function. */
export function mountPrint(
  canvas: HTMLCanvasElement,
  print: number[][],
  o: { color: string | (() => string); still: boolean; scale?: number; progress?: () => number },
): () => void {
  const { color, still, scale = 0.45 } = o;
  let drawn = 0;
  const ctx = canvas.getContext('2d')!;
  const t0 = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    if (!still || o.progress) raf = requestAnimationFrame(frame);
    // After the reveal it only sways, which needs half the frames and saves battery.
    if (now - t0 > 2800 && !o.progress && now - drawn < 30) return;
    drawn = now;
    const dpr = Math.min(2, devicePixelRatio);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);
    const t = (now - t0) / 1000;
    const eased = 1 - (1 - Math.min(1, t / 2.6)) ** 3;
    drawPrint(ctx, print, { x: w / 2, y: h / 2, r: Math.min(w / 0.86, h) * scale, color: typeof color === 'string' ? color : color(), progress: o.progress?.() ?? (still ? 1 : eased), time: still ? 0 : t });
  };
  frame(performance.now());
  const ro = new ResizeObserver(() => still && frame(0));
  ro.observe(canvas);
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}
