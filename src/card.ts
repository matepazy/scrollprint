import { drawWordmark } from './logo';
import { drawPrint } from './print';
import { INK, type Scene } from './scenes';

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

const SITE = 'scrollprint.matepazy.com';
const DISPLAY = '"Anybody Variable", sans-serif';
const body = (px: number) => `600 ${px}px "Familjen Grotesk Variable", sans-serif`;

export interface Colours { bg: string; fg: string; accent: string }
export const PALETTES: (Colours & { name: string })[] = [
  { name: 'Blue', bg: INK.cobalt, fg: INK.blush, accent: INK.tomato },
  { name: 'Pink', bg: INK.flamingo, fg: INK.oxblood, accent: INK.cobalt },
  { name: 'Orange', bg: INK.tomato, fg: INK.oxblood, accent: INK.butter },
  { name: 'Yellow', bg: INK.butter, fg: INK.cobalt, accent: INK.tomato },
  { name: 'Green', bg: INK.pine, fg: INK.butter, accent: INK.flamingo },
  { name: 'Plum', bg: INK.oxblood, fg: INK.butter, accent: INK.tomato },
];
export const STYLES = ['Print', 'Close-up', 'Repeat', 'Frame'] as const;
export type CardStyle = (typeof STYLES)[number];

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** A scene's own colours. Some scenes use a barely visible accent, which is too faint for a still image. */
export function coloursOf(scene: Scene): Colours {
  const strong = PALETTES.find((p) => p.bg === scene.bg)?.accent;
  return { bg: scene.bg, fg: scene.fg, accent: strong && contrast(scene.bg, scene.accent) < 1.5 ? strong : scene.accent };
}
/** Readable text and print colours for any background the viewer picks. */
export function coloursFor(bg: string): Colours {
  const fg = contrast(bg, INK.oxblood) > contrast(bg, '#ffffff') ? INK.oxblood : '#ffffff';
  const [from, to] = [channels(bg), channels(fg)];
  return { bg, fg, accent: `#${from.map((v, i) => Math.round(v + (to[i] - v) * 0.35).toString(16).padStart(2, '0')).join('')}` };
}

/** Draws a 1080×1920 image of a scene's headline over the viewer's own scrollprint. */
export async function drawCard(
  canvas: HTMLCanvasElement,
  scene: Scene,
  print: number[][],
  o: { hide: boolean; style: CardStyle; colours: Colours },
) {
  await Promise.all([document.fonts.load('900 100px "Anybody Variable"'), document.fonts.load('600 40px "Familjen Grotesk Variable"')]);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const { bg, fg, accent } = o.colours;
  const { kicker, value, line } = scene.card(o.hide);

  // The text is measured from the bottom up first, so the artwork knows how much room it has.
  const parts = /^[\d#]/.test(value) || value.length < 9 ? [value] : value.split(' ');
  const fitted = (text: string, width: number, max: number) => {
    ctx.font = `900 100px ${DISPLAY}`;
    return Math.min(max, (width / ctx.measureText(text).width) * 100);
  };
  const texts: { text: string; font: string; y: number }[] = [];
  ctx.font = body(50);
  const lines = wrap(ctx, line, W - 2 * M).slice(0, 4);
  const kick = wrap(ctx, kicker, W - 2 * M);
  let y = H - 270 - (lines.length - 1) * 62;
  lines.forEach((text, i) => texts.push({ text, font: body(50), y: y + i * 62 }));
  y -= 96;
  for (const text of [...parts].reverse()) {
    const size = fitted(text, W - 2 * M, parts.length > 1 ? 210 : 330);
    texts.push({ text, font: `900 ${size}px ${DISPLAY}`, y });
    y -= size * 0.84;
  }
  y -= 14;
  for (const text of [...kick].reverse()) {
    texts.push({ text, font: body(50), y });
    y -= 60;
  }
  const room = y - 10;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // A print is about 2.5 times its radius tall and 1.95 times wide.
  if (o.style === 'Print') {
    drawPrint(ctx, print, { x: W / 2, y: 70 + (room - 70) / 2, r: Math.min(520, (room - 70) / 2.5), color: accent });
  } else if (o.style === 'Close-up') {
    ctx.globalAlpha = 0.3;
    drawPrint(ctx, print, { x: W * 0.72, y: 640, r: 1500, color: accent });
    ctx.globalAlpha = 1;
  } else if (o.style === 'Repeat') {
    const size = fitted(value, W - 2 * M, 330);
    ctx.fillStyle = accent;
    ctx.font = `900 ${size}px ${DISPLAY}`;
    for (let row = 110 + size * 0.74; row < room - 20; row += size * 0.86) ctx.fillText(value, M, row);
  } else {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(M, 110, W - 2 * M, room - 130, 70);
    ctx.fill();
    drawPrint(ctx, print, { x: W / 2, y: 110 + (room - 130) / 2, r: Math.min(420, (room - 210) / 2.5), color: bg });
  }

  ctx.fillStyle = fg;
  for (const t of texts) {
    ctx.font = t.font;
    ctx.fillText(t.text, M, t.y);
  }
  // Kept clear of the bottom edge, where story apps put their own buttons.
  drawWordmark(ctx, M, H - 110, 270);
  ctx.font = body(38);
  ctx.textAlign = 'right';
  ctx.fillText(SITE, W - M, H - 123);
}

export const cardBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not create the image'))), 'image/png'));
