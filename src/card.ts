import { drawWordmark } from './logo';
import { drawPrint } from './print';
import type { Scene } from './scenes';

const W = 1080;
const H = 1920;
const M = 84;

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** Draws a 1080×1920 image of a scene's headline over the viewer's own scrollprint. */
export async function drawCard(canvas: HTMLCanvasElement, scene: Scene, print: number[][], hide: boolean) {
  await Promise.all([document.fonts.load('900 100px "Anybody Variable"'), document.fonts.load('600 40px "Familjen Grotesk Variable"')]);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const { kicker, value, line } = scene.card(hide);
  const body = (px: number) => `600 ${px}px "Familjen Grotesk Variable", sans-serif`;
  ctx.fillStyle = scene.bg;
  ctx.fillRect(0, 0, W, H);
  drawPrint(ctx, print, { x: W / 2, y: 660, r: 560, color: scene.accent });

  ctx.fillStyle = scene.fg;
  ctx.textBaseline = 'alphabetic';
  // Several words go on separate lines; numbers with a unit stay together.
  const parts = /^[\d#]/.test(value) || value.length < 9 ? [value] : value.split(' ');
  const sizes = parts.map((p) => {
    ctx.font = '900 100px "Anybody Variable", sans-serif';
    return Math.min(parts.length > 1 ? 210 : 330, ((W - 2 * M) / ctx.measureText(p).width) * 100);
  });
  ctx.font = body(50);
  const lines = wrap(ctx, line, W - 2 * M).slice(0, 4);
  const kick = wrap(ctx, kicker, W - 2 * M);
  let y = H - 190 - (lines.length - 1) * 62;
  const lineTop = y;
  y -= 96;
  for (let i = parts.length - 1; i >= 0; i--) {
    ctx.font = `900 ${sizes[i]}px "Anybody Variable", sans-serif`;
    ctx.fillText(parts[i], M, y);
    y -= sizes[i] * 0.84;
  }
  ctx.font = body(50);
  y -= 14;
  for (let i = kick.length - 1; i >= 0; i--, y -= 60) ctx.fillText(kick[i], M, y);
  lines.forEach((l, i) => ctx.fillText(l, M, lineTop + i * 62));
  drawWordmark(ctx, M, H - 60, 250);
}

export const cardBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not create the image'))), 'image/png'));
