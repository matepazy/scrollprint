import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/familjen-grotesk';
import './style.css';
import { Soundtrack } from './audio';
import { cardBlob, coloursFor, coloursOf, drawCard, PALETTES, STYLES, type CardStyle } from './card';
import { demoExport } from './demo';
import { computeDetails } from './details';
import { parseExport, type TikTokData } from './parse';
import { buzz, Effects } from './fx';
import { mountPrint } from './print';
import { buildScenes, INK, type Scene, type Stage } from './scenes';
import { computeStats, yearsIn, type Stats } from './stats';
import { renderStats } from './statspage';
import type { WorkerReply } from './worker';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new Soundtrack();
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const reel = $('reel');
const sheet = $<HTMLDialogElement>('sheet');

let data: TikTokData | null = null;
let stats: Stats;
let scenes: Scene[] = [];
let slots: HTMLElement[] = [];
let current = -1;
let leave: (() => void) | void;
let hideWords = false;
let counting = 0;
let playing: () => void = () => {};
let source: TikTokData;
const stage: Stage = {
  still,
  sound,
  fx: new Effects($<HTMLCanvasElement>('fx'), still),
  next: () => go(current + 1),
  memo: { guess: null, hearts: 0, startedAt: 0, revealed: false },
};

/** Keeps the phone's screen from dimming during the show. */
let awake: WakeLockSentinel | undefined;
async function stayAwake(on: boolean) {
  await awake?.release().catch(() => {});
  awake = undefined;
  if (on) awake = await navigator.wakeLock?.request('screen').catch(() => undefined);
}

/* ---------- Screens ---------- */

let stopHero: (() => void) | undefined;
function screen(name: 'landing' | 'ready' | 'show') {
  for (const id of ['landing', 'ready', 'show']) $(id).hidden = id !== name;
  document.body.dataset.screen = name;
  stopHero?.();
  stopHero = name === 'landing' ? mountPrint($<HTMLCanvasElement>('hero-print'), heroPrint, { color: INK.cobalt, still, scale: 0.4 }) : undefined;
  if (name !== 'show') {
    leave?.();
    leave = undefined;
    cancelAnimationFrame(counting);
    current = -1;
    reel.replaceChildren();
    slots = [];
    stage.fx.clear();
    void stayAwake(false);
    sound.stop();
    theme(name === 'landing' ? INK.flamingo : INK.cobalt);
  }
  scrollTo(0, 0);
  paintNav();
}
const theme = (c: string) => document.querySelector('meta[name=theme-color]')!.setAttribute('content', c);

const demoData = parseExport(demoExport());
const heroPrint = computeStats(demoData, yearsIn(demoData)[0].year).print;

/* ---------- Navbar ---------- */

const navbar = document.querySelector<HTMLElement>('.nav')!;
const FADE = 22;
/** Paints the navbar with the colours of the sections behind it, so it never shows as a stripe. */
function paintNav() {
  if ($('landing').hidden) return;
  const bar = navbar.getBoundingClientRect();
  const how = $('how').getBoundingClientRect();
  const colour = (y: number) => (y >= how.top && y < how.bottom ? 'var(--cobalt)' : 'var(--flamingo)');
  const edge = [how.top, how.bottom].find((y) => y > bar.top && y < bar.bottom);
  navbar.style.setProperty('--above', colour(bar.top));
  navbar.style.setProperty('--below', colour(bar.bottom));
  navbar.style.setProperty('--edge', edge === undefined ? '100%' : `${edge - bar.top}px`);
  const seam = [how.top, how.bottom].some((y) => y >= bar.bottom && y < bar.bottom + FADE);
  navbar.style.setProperty('--fade', seam ? '0' : '1');
  // The logo and links switch when the edge passes their middle, 34px above the bar's bottom.
  navbar.classList.toggle('on-blue', colour(bar.bottom - 34) === 'var(--cobalt)');
}
addEventListener('scroll', paintNav, { passive: true });
addEventListener('resize', paintNav);

/* ---------- Opening a file ---------- */

function fail(m: string) {
  $('error').textContent = m;
  // The file may have been chosen from the tutorial, further down the page.
  if (m) $('error').scrollIntoView({ block: 'center' });
}
let busy = false;
function open(file: File) {
  if (busy) return;
  busy = true;
  fail('');
  $('pick').classList.add('busy');
  $('pick').querySelector('span')!.textContent = 'Reading your year…';
  worker.postMessage(file);
}
function settled() {
  busy = false;
  $('pick').classList.remove('busy');
  $('pick').querySelector('span')!.textContent = 'Open my TikTok file';
  $<HTMLInputElement>('file').value = '';
}
worker.onmessage = (e: MessageEvent<WorkerReply>) => {
  settled();
  if (!e.data.ok) return fail(e.data.message);
  data = e.data.data;
  showYears();
};
worker.onerror = () => {
  settled();
  fail('This browser could not read the file. Update the browser or try another one.');
};

function showYears() {
  const years = yearsIn(data!);
  $('ready-kicker').textContent = data!.user ? `Got it, @${data!.user}.` : 'Got it.';
  $('ready-title').textContent = years.length > 1 ? 'Which year?' : 'Ready?';
  $('years').replaceChildren(
    ...years.map(({ year, videos }) => {
      const b = document.createElement('button');
      b.innerHTML = `<b>${year}</b><span>${videos.toLocaleString('en-US')} videos</span>`;
      b.onclick = () => play(data!, year);
      return b;
    }),
  );
  const first = new Date(data!.watches[0].t);
  $('ready-note').textContent = `Sound on. Your file starts on ${first.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}, so anything earlier is missing.`;
  screen('ready');
  $('years').querySelector('button')!.focus();
}

$<HTMLInputElement>('file').onchange = (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) open(f);
};
$('pick-again').onclick = () => $('file').click();
$('demo').onclick = () => {
  data = null;
  play(demoData, yearsIn(demoData)[0].year);
};
$('back').onclick = () => screen('landing');
addEventListener('dragover', (e) => {
  e.preventDefault();
  if (!$('landing').hidden) document.body.classList.add('drop');
});
addEventListener('dragleave', (e) => !e.relatedTarget && document.body.classList.remove('drop'));
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('drop');
  const f = e.dataTransfer?.files[0];
  if (f && !$('landing').hidden) open(f);
});

/* ---------- The show ---------- */

function play(d: TikTokData, year: number) {
  source = d;
  playing = () => play(d, year);
  stage.memo = { guess: null, hearts: 0, startedAt: Date.now(), revealed: false };
  stats = computeStats(d, year);
  scenes = buildScenes(stats, innerHeight > innerWidth);
  setHidden(false);
  screen('show');
  reel.innerHTML = scenes
    .map(
      (s, i) => `<section class="slot" style="z-index:${i}" aria-label="${s.label}"><div class="scene ${s.bleed ? 'bleed' : ''}" id="s-${s.id}"
        style="--bg:${s.bg};--fg:${s.fg};--accent:${s.accent}"><div class="visual">${s.visual}</div><div class="copy">${s.copy}</div></div></section>`,
    )
    .join('');
  slots = [...reel.children] as HTMLElement[];
  slots.forEach((s) => (s.inert = true));
  reel.scrollTop = 0;
  fit();
  void document.fonts.ready.then(fit);
  sound.start();
  void stayAwake(true);
  current = -1;
  activate(0);
  reel.focus();
}

/** Sizes each headline to fill its column. */
function fit() {
  for (const el of reel.querySelectorAll<HTMLElement>('[data-fit]')) {
    const span = el.firstElementChild as HTMLElement;
    el.style.fontSize = '100px';
    const cap = innerHeight * (el.closest('.persona') ? 0.17 : 0.27);
    el.style.fontSize = `${Math.min(cap, (el.clientWidth / span.offsetWidth) * 98)}px`;
  }
}

function activate(i: number) {
  if (i === current || !scenes[i]) return;
  const prev = slots[current];
  leave?.();
  cancelAnimationFrame(counting);
  if (prev) {
    prev.inert = true;
    prev.querySelectorAll<HTMLElement>('[data-count]').forEach((n) => (n.textContent = (+n.dataset.count!).toLocaleString('en-US')));
    prev.querySelector('.player')?.remove();
    prev.classList.remove('playing');
    setTimeout(() => slots[current] !== prev && prev.classList.remove('on'), 500);
    sound.swoosh();
    buzz(10);
  }
  current = i;
  const scene = scenes[i];
  const el = slots[i];
  el.inert = false;
  el.classList.add('on');
  $('r-share').hidden = scene.id === 'persona' && !stage.memo.revealed;
  leave = scene.enter?.(el, stage);
  sound.setMood(scene.mood);
  countUp(el.querySelector('[data-count]'));
  $('live').textContent = scene.label;
  $('show').style.setProperty('--fg', scene.fg);
  $('show').style.setProperty('--bg', scene.bg);
  $('show').style.setProperty('--p', String((i + 1) / scenes.length));
  $('r-hide').hidden = !scene.personal;
  theme(scene.bg);
}

function countUp(el: HTMLElement | null) {
  if (!el || still) return;
  const end = +el.dataset.count!;
  const t0 = performance.now();
  let last = 0;
  const frame = (now: number) => {
    const p = Math.min(1, Math.max(0, (now - t0) / 1900));
    el.textContent = Math.round(end * (1 - (1 - p) ** 4)).toLocaleString('en-US');
    if (now - last > 80 && p < 0.8) {
      sound.tick(p);
      last = now;
    }
    if (p < 1) counting = requestAnimationFrame(frame);
  };
  frame(t0);
}

reel.addEventListener(
  'scroll',
  () => {
    if (!slots.length) return;
    const pos = reel.scrollTop / reel.clientHeight;
    // The scene being covered sinks back while the next one slides over it.
    if (!still) slots.forEach((s, i) => s.style.setProperty('--out', String(Math.min(1, Math.max(0, pos - i)))));
    activate(Math.round(pos));
  },
  { passive: true },
);
const go = (i: number) =>
  slots[i] && reel.scrollTo({ top: i * reel.clientHeight, behavior: still || Math.abs(i - current) > 1 ? 'instant' : 'smooth' });

// Scroll snapping alone sends short flicks back to where they started, so a quick flick always moves one scene.
let touch = { x: 0, y: 0, t: 0, scene: 0 };
reel.addEventListener('touchstart', (e) => (touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, scene: current }), { passive: true });
reel.addEventListener(
  'touchend',
  (e) => {
    if ((e.target as HTMLElement).closest('.scan')) return;
    const dy = touch.y - e.changedTouches[0].clientY;
    const dx = touch.x - e.changedTouches[0].clientX;
    if (Math.abs(dy) < 40 || Math.abs(dy) < Math.abs(dx) || Math.abs(dy) / (e.timeStamp - touch.t) < 0.3) return;
    const to = touch.scene + Math.sign(dy);
    if (slots[to]) reel.scrollTo({ top: to * reel.clientHeight, behavior: still ? 'instant' : 'smooth' });
  },
  { passive: true },
);

addEventListener('resize', () => {
  if ($('show').hidden) return;
  fit();
  reel.scrollTo({ top: current * reel.clientHeight, behavior: 'instant' });
});
addEventListener('keydown', (e) => {
  // Handled here so that one Escape closes only the stats page, not the show under it as well.
  if (!$('stats').hidden) return void (e.key === 'Escape' && closeStats());
  if ($('show').hidden || sheet.open || e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = (e.target as HTMLElement).closest?.('button');
  if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !onButton)) go(current + 1);
  else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) go(current - 1);
  else if (e.key === 'Escape') return exit();
  else if (e.key === 'm') return toggleSound();
  else return;
  e.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  if ($('show').hidden) return;
  sound.pause(document.hidden);
  // The browser drops the wake lock whenever the page is hidden.
  if (!document.hidden) void stayAwake(true);
});

const exit = () => (data ? showYears() : screen('landing'));
function toggleSound() {
  sound.setMuted(!sound.muted);
  $('r-sound').setAttribute('aria-pressed', String(sound.muted));
}
function setHidden(h: boolean) {
  hideWords = h;
  for (const id of ['show', 'stats']) $(id).classList.toggle('hide-words', h);
  $('stats-hide').setAttribute('aria-pressed', String(h));
  $('stats-hide').textContent = h ? 'Show my words' : 'Hide my words';
  $('r-hide').setAttribute('aria-pressed', String(h));
  $('sheet-hide').textContent = h ? 'Show my words' : 'Hide my words';
}
$('r-exit').onclick = exit;
$('r-sound').onclick = toggleSound;
$('r-hide').onclick = () => setHidden(!hideWords);
$('r-share').onclick = () => void openSheet();

/* The stats page lies over the finished show, so going back returns to the ending. */
function openStats() {
  leave?.();
  leave = undefined;
  renderStats($('stats-body'), stats, computeDetails(source, stats.year));
  $('stats-hide').hidden = !$('stats-body').querySelector('.typed');
  $('stats').hidden = false;
  $('show').inert = true;
  $('stats').scrollTop = 0;
  sound.setMood({ level: 0, cutoff: 900, shift: 0 });
  theme(INK.flamingo);
  $('stats-body').querySelector('h1')!.focus();
}
function closeStats() {
  $('stats').hidden = true;
  $('show').inert = false;
  const scene = scenes[current];
  leave = scene.enter?.(slots[current], stage);
  sound.setMood(scene.mood);
  theme(scene.bg);
  slots[current].querySelector<HTMLElement>('[data-act=stats]')?.focus({ preventScroll: true });
}
$('stats-back').onclick = closeStats;
$('stats-hide').onclick = () => setHidden(!hideWords);

reel.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (b?.dataset.act === 'share') void openSheet();
  if (b?.dataset.act === 'replay') {
    leave?.();
    leave = undefined;
    playing();
  }
  if (b?.dataset.act === 'stats') openStats();
  if (b?.dataset.video) {
    const f = document.createElement('iframe');
    f.className = 'player';
    f.title = 'Your most replayed video on TikTok';
    f.allow = 'autoplay; fullscreen';
    f.src = `https://www.tiktok.com/player/v1/${b.dataset.video}?description=1&music_info=1`;
    slots[current].querySelector('.visual')!.append(f);
    slots[current].classList.add('playing');
    // TikTok limits how often its player loads, so there is always a direct way to the video.
    const link = document.createElement('a');
    link.className = 'btn';
    link.href = `https://www.tiktok.com/@/video/${b.dataset.video}`;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = 'Open it on TikTok';
    b.parentElement!.replaceChildren(link);
  }
});

/* Double-tap leaves a heart, like on TikTok. Scenes with an emoji throw it on every tap. */
let down = { x: 0, y: 0, t: 0 };
let lastTap = { x: 0, y: 0, t: 0 };
reel.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY, t: e.timeStamp }));
reel.addEventListener('pointerup', (e) => {
  const near = (a: typeof down, px: number, ms: number) => Math.hypot(e.clientX - a.x, e.clientY - a.y) < px && e.timeStamp - a.t < ms;
  if ((e.target as HTMLElement).closest('button, input, iframe') || !near(down, 12, 350)) return;
  const scene = scenes[current];
  if (scene.tapEmoji && !hideWords) {
    stage.fx.burst(e.clientX, e.clientY, scene.tapEmoji, 9);
    sound.pop();
    buzz(8);
  } else if (near(lastTap, 60, 320)) {
    stage.memo.hearts++;
    // Hearts stay visible on every background.
    stage.fx.heart(e.clientX, e.clientY, scene.bg === INK.tomato ? INK.blush : INK.tomato);
    sound.pop();
    buzz(18);
  }
  lastTap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
});

/* ---------- Share card ---------- */

const canvas = $<HTMLCanvasElement>('card');
// Made as soon as the card is drawn: iPhones only open the share menu straight after a tap.
let file: File;
// The viewer's choices carry over from card to card. 'scene' keeps the colours of the scene itself.
let cardColour = 'scene';
let cardStyle: CardStyle = 'Print';
let making = 0;
async function makeCard() {
  const turn = ++making;
  const scene = scenes[current];
  const colours = cardColour === 'scene' ? coloursOf(scene) : (PALETTES.find((p) => p.name === cardColour) ?? coloursFor(cardColour));
  await drawCard(canvas, scene, stats.print, { hide: hideWords, style: cardStyle, colours });
  const blob = await cardBlob(canvas);
  // A quicker, later choice may already have redrawn the card.
  if (turn === making) file = new File([blob], `scrollprint-${stats.year}-${scene.id}.png`, { type: 'image/png' });
}

const swatch = (value: string, label: string, bg = '', fg = '') =>
  `<label title="${label}" style="--bg:${bg};--fg:${fg}"><input type="radio" name="colour" value="${value}" aria-label="${label}" /><i></i></label>`;
$('colours').innerHTML =
  swatch('scene', 'Same as the scene') +
  PALETTES.map((p) => swatch(p.name, p.name, p.bg, p.fg)).join('') +
  '<label class="custom" title="Pick any color"><input type="color" id="custom" value="#8c52ff" aria-label="Pick any color" /><i></i></label>';
$('styles').innerHTML = STYLES.map((s) => `<label><input type="radio" name="style" value="${s}" /><span>${s}</span></label>`).join('');
const sceneSwatch = $('colours').querySelector<HTMLElement>('label')!;
sceneSwatch.querySelector('input')!.checked = true;
$('styles').querySelector('input')!.checked = true;
$('styles').onchange = (e) => {
  cardStyle = (e.target as HTMLInputElement).value as CardStyle;
  void makeCard();
};
$('colours').oninput = (e) => {
  const input = e.target as HTMLInputElement;
  cardColour = input.value;
  const custom = input.id === 'custom';
  const box = $('custom').parentElement!;
  box.classList.toggle('on', custom);
  if (custom) {
    box.style.setProperty('--bg', input.value);
    $('colours').querySelectorAll<HTMLInputElement>('[type=radio]').forEach((r) => (r.checked = false));
  }
  void makeCard();
};

async function openSheet() {
  $('sheet-hide').hidden = !scenes[current].personal;
  sceneSwatch.style.setProperty('--bg', scenes[current].bg);
  sceneSwatch.style.setProperty('--fg', scenes[current].fg);
  await makeCard();
  sheet.showModal();
  // Phones lead with their own share menu; computers lead with the download.
  const canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] });
  $('share').hidden = !canShare;
  $('save').classList.toggle('ghost', canShare);
}
$('sheet-hide').onclick = () => {
  setHidden(!hideWords);
  void makeCard();
};
$('save').onclick = () => {
  const f = file;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
};
$('share').onclick = async () => {
  try {
    await navigator.share({ files: [file] });
  } catch (err) {
    if ((err as Error).name !== 'AbortError') $('save').click();
  }
};
$('close').onclick = () => sheet.close();
sheet.onclick = (e) => {
  // No return value: returning false would cancel clicks on the pickers inside.
  if (e.target === sheet) sheet.close();
};

screen('landing');
// Links such as /#how arrive before the landing page is ready, so follow them now.
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
paintNav();
