import type { Mood, Soundtrack } from './audio';
import { buzz, type Effects } from './fx';
import { mountPrint } from './print';
import { guessAt, verdict, type Stats } from './stats';

export const INK = {
  cobalt: '#2036F5', blush: '#FFC2E6', flamingo: '#FF9FD6', tomato: '#FF5130',
  butter: '#FFD747', pine: '#0A4A3A', oxblood: '#3A0620',
};

export interface Card { kicker: string; value: string; line: string }
/** What scenes can use while they are on screen. */
export interface Stage {
  still: boolean;
  sound: Soundtrack;
  fx: Effects;
  next: () => void;
  /** Kept for the whole viewing. */
  memo: { guess: number | null; hearts: number; startedAt: number; revealed: boolean };
}
export interface Scene {
  id: string;
  /** Read out by screen readers when the scene is reached. */
  label: string;
  bg: string;
  fg: string;
  accent: string;
  mood: Mood;
  /** Visual fills the whole screen behind the text. */
  bleed?: boolean;
  visual: string;
  copy: string;
  /** Built when needed; `hide` is true while the viewer hides their own words. */
  card: (hide: boolean) => Card;
  /** The scene shows words the viewer typed. */
  personal?: boolean;
  /** Runs when the scene comes on screen; returns its cleanup. */
  enter?: (el: HTMLElement, stage: Stage) => (() => void) | void;
  /** Emoji thrown wherever the viewer taps. */
  tapEmoji?: string[];
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
const one = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
export const plural = (n: number, w: string) => `${num(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`;
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const time = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const dateOf = (year: number, index: number) =>
  new Date(year, 0, 1 + index).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
export const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const kicker = (t: string) => `<p class="kicker" data-in>${t}</p>`;
const roast = (t: string) => `<p class="roast" data-in style="--d:.55s">${t}</p>`;
const note = (t: string) => `<p class="note" data-in style="--d:.8s">${t}</p>`;
const big = (t: string, count?: number) =>
  `<p class="big" data-fit data-in style="--d:.15s"><span${count === undefined ? '' : ` data-count="${count}"`}>${t}</span></p>`;
/** Text the viewer typed: escaped, and covered while hidden. */
export const typed = (t: string) => `<span class="typed">${esc(t)}</span>`;

export const duration = (ms: number) => {
  const m = Math.round(ms / 60_000);
  if (m >= 2880) return `${one(m / 1440)} days`;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
};
/** TikTok's names for share methods: as a label, and after "mostly by". */
export const SHARE_WAYS: Record<string, { name: string; by: string }> = {
  copy: { name: 'Copied link', by: 'copying the link' },
  'copy link': { name: 'Copied link', by: 'copying the link' },
  chat: { name: 'TikTok messages', by: 'TikTok messages' },
  whatsapp: { name: 'WhatsApp', by: 'WhatsApp' },
  instagram: { name: 'Instagram', by: 'Instagram' },
  sms: { name: 'Text message', by: 'text message' },
};

const LANDMARKS: [number, string, string][] = [
  [8849, 'Mount Everest', 'Mount Everests'],
  [828, 'Burj Khalifa', 'Burj Khalifas'],
  [330, 'Eiffel Tower', 'Eiffel Towers'],
  [5, 'giraffe', 'giraffes'],
];

export function buildScenes(s: Stats, portrait: boolean): Scene[] {
  const scenes: Scene[] = [];
  const add = (sc: Scene | false | null) => sc && scenes.push(sc);
  const hoursTotal = s.watchMs / 3_600_000;
  const dayTotal = hoursTotal / 24;

  const hi = s.user ? `Hey @${esc(s.user)}.` : 'Hey you.';
  add({
    id: 'open', label: `Your ${s.year} on TikTok`, bg: INK.cobalt, fg: INK.blush, accent: INK.tomato, bleed: true,
    mood: { level: 0, cutoff: 1200, shift: 0 },
    visual: `<div class="years" aria-hidden="true">${range(7).map((i) => `<div style="--i:${i}">${s.year}</div>`).join('')}</div>`,
    copy: `${kicker(hi)}<h2 class="line" data-in style="--d:.3s">Your thumb had a big year.</h2>${roast('The rest of you was mostly lying down.')}
      <p class="swipe" data-in style="--d:1.2s"><i></i>Swipe up. You know how.</p>`,
    card: () => ({ kicker: s.user ? `@${s.user}` : 'My TikTok year', value: String(s.year), line: 'My thumb had a big year.' }),
  });

  const first = new Date(s.from);
  const janFirst = first.getMonth() === 0 && first.getDate() === 1;
  const firstDate = first.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  add({
    id: 'first', label: 'First video of the year', bg: INK.butter, fg: INK.oxblood, accent: INK.tomato, bleed: true,
    mood: { level: 1, cutoff: 1400, shift: 0 },
    visual: `<svg class="rays" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g>${range(18)
      .map((i) => `<path transform="rotate(${i * 20})" d="M0 0L-14 -160H14Z"/>`)
      .join('')}</g></svg>`,
    copy: `${kicker(janFirst ? 'New year, new you. Your first video was at' : `The first video in your file is from ${firstDate}, at`)}${big(time(s.from))}${roast(
      janFirst
        ? first.getHours() < 3 ? 'People were still hugging.' : first.getHours() < 12 ? 'On January 1. The resolutions lasted until breakfast.' : 'On January 1. You held out for a whole morning.'
        : 'We can’t prove what happened before that. You can’t either.',
    )}`,
    card: () => ({ kicker: janFirst ? `My first TikTok of ${s.year} was at` : `On ${firstDate} it began, at`, value: time(s.from), line: janFirst ? 'On January 1. So much for resolutions.' : 'And then I kept going.' }),
  });

  add({
    id: 'guess', label: 'Guess how many videos you watched', bg: INK.tomato, fg: INK.oxblood, accent: INK.butter,
    mood: { level: 1, cutoff: 1800, shift: 0 },
    visual: '<div class="guess" aria-hidden="true"><span>?</span></div>',
    copy: `${kicker(`How many videos did you watch in ${s.year}? Be honest`)}<p class="big live" data-in style="--d:.15s"><output id="guess-out">${num(guessAt(0.5, s.videos))}</output></p>
      <input id="guess" type="range" min="0" max="1" step="0.005" value="0.5" aria-label="Your guess" aria-valuetext="${num(guessAt(0.5, s.videos))}" data-in style="--d:.3s" />
      <div class="actions" data-in style="--d:.45s"><button class="btn" id="guess-ok">Lock it in</button></div>`,
    card: () => ({ kicker: 'Guess how many videos I watched in', value: String(s.year), line: 'Now add a zero.' }),
    enter: (el, stage) => {
      const input = el.querySelector('input')!;
      const out = el.querySelector('output')!;
      const mark = el.querySelector<HTMLElement>('.guess')!;
      input.oninput = () => {
        const text = num(guessAt(+input.value, s.videos));
        if (text === out.textContent) return;
        out.textContent = text;
        input.setAttribute('aria-valuetext', text);
        mark.style.setProperty('--g', String(+input.value));
        stage.sound.tick(+input.value);
        buzz(4);
      };
      el.querySelector<HTMLElement>('#guess-ok')!.onclick = () => {
        stage.memo.guess = guessAt(+input.value, s.videos);
        buzz([12, 40, 12]);
        stage.next();
      };
    },
  });

  const perTile = Math.max(1, Math.ceil(s.videos / (portrait ? 800 : 1400) / 5) * 5);
  add({
    id: 'videos', label: 'Videos watched', bg: INK.flamingo, fg: INK.oxblood, accent: '#FF84CA', bleed: true,
    mood: { level: 1, cutoff: 3000, shift: 0 },
    visual: '<canvas class="fill" aria-hidden="true"></canvas>',
    copy: `<p class="sticker" id="verdict" hidden></p>${kicker(`In ${s.year} you watched`)}${big(num(s.videos), s.videos)}${roast(
      `videos. That’s ${num(s.perDay)} a day. ${s.perDay > 80 ? 'You remember maybe four of them.' : s.perDay > 25 ? 'And you still tell people you barely use the app.' : 'Honestly? Suspiciously healthy.'}`,
    )}${note(s.videos > perTile ? `Each falling phone is ${perTile} videos.` : 'Each falling phone is one video.')}`,
    card: () => ({ kicker: `In ${s.year} I watched`, value: num(s.videos), line: `videos. That’s ${num(s.perDay)} a day.` }),
    enter: (el, { still, memo }) => {
      const v = el.querySelector<HTMLElement>('#verdict')!;
      v.hidden = memo.guess === null;
      if (memo.guess !== null) v.innerHTML = `<b>You said ${num(memo.guess)}.</b> ${verdict(memo.guess, s.videos)}`;
      return rain(el.querySelector('canvas')!, Math.ceil(s.videos / perTile), INK.flamingo, still);
    },
  });

  const whole = Math.floor(dayTotal);
  const discs = range(whole).map(() => 1).concat(dayTotal - whole > 0.02 ? [dayTotal - whole] : []);
  const cols = Math.ceil(Math.sqrt(discs.length));
  const asDays = dayTotal >= 1;
  const timeValue = asDays ? `${one(dayTotal)} days` : `${one(hoursTotal)} hours`;
  add({
    id: 'time', label: 'Time spent', bg: INK.butter, fg: INK.cobalt, accent: INK.tomato,
    mood: { level: 2, cutoff: 5000, shift: 0 },
    visual: `<div class="discs" aria-hidden="true" style="--cols:${cols}">${discs.map((f, i) => `<i class="${f === 1 ? 'whole' : ''}" style="--f:${f};--i:${i / discs.length}"></i>`).join('')}</div>`,
    copy: `${kicker('End to end, that’s about')}${big(timeValue)}${roast(
      asDays
        ? `Around the clock. No sleep, no snacks, no blinking. ${hoursTotal > 200 ? `A language takes about 600 hours to learn. You got ${Math.min(100, Math.round(hoursTotal / 6))}% of the way to nothing.` : 'You could have learned the ukulele. The neighbours thank you.'}`
        : 'Less than one full day. Are you sure this is your phone?',
    )}${note('Estimated from the gaps between videos. TikTok’s export has no exact watch times.')}`,
    card: () => ({ kicker: 'I spent about', value: timeValue, line: `on TikTok in ${s.year}, end to end. No regrets. Some regrets.` }),
  });

  const st = s.streak;
  const flameCols = Math.max(3, Math.ceil(Math.sqrt(st.n)));
  add(st.n >= 3 && {
    id: 'streak', label: 'Longest streak', bg: INK.oxblood, fg: INK.butter, accent: INK.tomato,
    mood: { level: 3, cutoff: 6000, shift: 0 },
    visual: `<svg class="flames" viewBox="0 0 ${flameCols * 20} ${Math.ceil(st.n / flameCols) * 24}" aria-hidden="true">${range(Math.ceil(st.n / flameCols))
      .map((r) => `<g style="--i:${r / Math.ceil(st.n / flameCols)}">${range(Math.min(flameCols, st.n - r * flameCols))
        .map((c) => `<path transform="translate(${c * 20 + 2} ${r * 24 + 2})" d="M8 0c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 2 3 2 1-3 0-5 1-8Z"/>`)
        .join('')}</g>`)
      .join('')}</svg>`,
    copy: `${kicker('Your longest streak was')}${big(plural(st.n, 'day'))}${roast(
      st.n >= s.span ? 'Every single day. You have missed birthdays, but not this.' : st.n > 60 ? 'In a row. Your houseplants would love this kind of commitment.' : 'In a row. Then you blinked.',
    )}${note(`Starting ${dateOf(s.year, st.start)}.`)}`,
    card: () => ({ kicker: 'My longest streak was', value: plural(st.n, 'day'), line: 'in a row. The gym has never seen me like this.' }),
  });

  const topWeek = Math.max(...s.week);
  const topWd = s.week.indexOf(topWeek);
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const weekend = avg(s.week.slice(5)) / Math.max(0.01, avg(s.week.slice(0, 5)));
  add(s.span >= 14 && {
    id: 'week', label: 'Days of the week', bg: INK.flamingo, fg: INK.oxblood, accent: INK.cobalt,
    mood: { level: 2, cutoff: 6000, shift: 3 },
    visual: `<ol class="week">${s.week.map((n, i) => `<li class="${i === topWd ? 'peak' : ''}" style="--h:${(n / topWeek).toFixed(3)};--i:${i}" aria-label="${WEEKDAYS[i]}, ${num(n)} videos"><b>${num(n)}</b><i></i><span>${WEEKDAYS[i][0]}</span></li>`).join('')}</ol>`,
    copy: `${kicker('Your thumb works hardest on')}${big(`${WEEKDAYS[topWd]}s`)}${roast(
      weekend > 1.15 ? `Weekends run ${num((weekend - 1) * 100)}% heavier. Rest days, but not for the thumb.`
        : weekend < 0.87 ? 'You scroll less on weekends. So this is a work thing.' : 'Weekday, weekend, it’s all the same to you.',
    )}${note('Average videos on each day.')}`,
    card: () => ({ kicker: 'My thumb works hardest on', value: `${WEEKDAYS[topWd]}s`, line: `About ${num(topWeek)} videos each time.` }),
  });

  const lm = LANDMARKS.find(([m]) => s.metres >= m);
  const dist = s.metres >= 1000 ? `${one(s.metres / 1000)} km` : `${num(s.metres)} m`;
  const lmCount = lm ? one(s.metres / lm[0]) : '';
  const lmText = lm ? `${lmCount} ${lmCount === '1' ? lm[1] : lm[2]}` : '';
  add({
    id: 'thumb', label: 'Distance scrolled', bg: INK.pine, fg: INK.butter, accent: INK.flamingo, bleed: true,
    mood: { level: 2, cutoff: 6000, shift: 0 },
    visual: `<div class="tape" aria-hidden="true"><div>${range(60).map((i) => `<i>${i % 5 ? '' : num((s.metres * (60 - i)) / 60)}</i>`).join('')}</div></div><div class="thumb" aria-hidden="true"><b></b></div>`,
    copy: `${kicker('Your thumb travelled')}${big(dist)}${roast(
      `${lm ? `That’s ${lmText}, stacked.` : 'Not far, but it went alone.'} It’s the most exercise any part of you got this year.`,
    )}${note('Counting 8 cm for every swipe.')}`,
    card: () => ({ kicker: 'My thumb travelled', value: dist, line: lm ? `That’s ${lmText}, stacked.` : 'All without leaving the sofa.' }),
  });

  const maxHour = Math.max(...s.hours);
  const night = s.nightVideos / s.videos;
  add({
    id: 'clock', label: 'Peak hour', bg: INK.oxblood, fg: INK.flamingo, accent: INK.tomato,
    mood: { level: 1, cutoff: 700, shift: -2 },
    visual: `<svg class="clock" viewBox="-104 -104 208 208" role="img" aria-label="Videos by hour of the day, peaking at ${hour(s.peakHour)}">${s.hours
      .map((n, h) => {
        const r = 34 + 68 * Math.sqrt(n / maxHour);
        const [a, b] = [h - 0.43, h + 0.43].map((x) => (x / 24) * Math.PI * 2 - Math.PI / 2);
        const pt = (rad: number, ang: number) => `${(Math.cos(ang) * rad).toFixed(1)} ${(Math.sin(ang) * rad).toFixed(1)}`;
        return `<path class="${h === s.peakHour ? 'peak' : ''}" style="--i:${h}" d="M${pt(30, a)}L${pt(r, a)}A${r} ${r} 0 0 1 ${pt(r, b)}L${pt(30, b)}A30 30 0 0 0 ${pt(30, a)}Z"/>`;
      })
      .join('')}${[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
        return `<text x="${Math.cos(a) * 19}" y="${Math.sin(a) * 19 + 2.6}">${h % 12 || 12}${h < 12 ? 'a' : 'p'}</text>`;
      }).join('')}</svg>`,
    copy: `${kicker('Your golden hour was')}${big(hour(s.peakHour))}${roast(
      night > 0.12
        ? `And ${num(s.nightVideos)} videos came between midnight and 5 AM. “One more” is not a bedtime.`
        : s.peakHour >= 9 && s.peakHour < 17
          ? 'Right in the middle of the working day. We won’t tell anyone.'
          : `Only ${num(s.nightVideos)} videos after midnight. Look at you, sleeping like a professional.`,
    )}`,
    card: () => ({ kicker: 'My golden hour was', value: hour(s.peakHour), line: `${num(s.nightVideos)} videos between midnight and 5 AM.` }),
  });

  const topDate = dateOf(s.year, s.topDay.index);
  const [weekday, monthDay] = topDate.split(', ');
  add({
    id: 'day', label: 'Busiest day', bg: INK.tomato, fg: INK.oxblood, accent: INK.butter,
    mood: { level: 3, cutoff: 8000, shift: 0 },
    visual: `<svg class="cal" viewBox="${portrait ? '0 0 250 318' : '0 0 330 124'}" role="img" aria-label="Videos per day over the year">${range(12).map((m) => `<g style="--i:${m}">${s.days
      .map((n, i) => {
        const d = new Date(s.year, 0, 1 + i);
        if (d.getMonth() !== m) return '';
        const r = n ? 1.1 + 3.6 * Math.sqrt(n / s.topDay.n) : 0.6;
        return `<circle class="${i === s.topDay.index ? 'peak' : ''}" cx="${portrait ? 15 + d.getMonth() * 20 : 20 + (d.getDate() - 1) * 10}" cy="${portrait ? 14 + (d.getDate() - 1) * 10 : 7 + d.getMonth() * 10}" r="${r.toFixed(2)}"/>`;
      })
      .join('')}</g>`).join('')}${[...'JFMAMJJASOND'].map((m, i) => `<text x="${portrait ? 15 + i * 20 : 6}" y="${portrait ? 5 : 9.4 + i * 10}">${m}</text>`).join('')}</svg>`,
    copy: `${kicker(`Then came ${weekday},`)}${big(monthDay)}${roast(
      `${plural(s.topDay.n, 'video')} in one day. ${s.topDay.n > 400 ? 'Was everything okay?' : s.topDay.n > 100 ? 'It must have been raining.' : 'Your wildest day was a quiet one.'}`,
    )}`,
    card: () => ({ kicker: 'My busiest day was', value: monthDay, line: `${plural(s.topDay.n, 'video')} in one day. I was fine.` }),
  });

  const mins = Math.round((s.session.end - s.session.start) / 60_000);
  const len = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
  add(mins >= 5 && {
    id: 'session', label: 'Longest session', bg: INK.cobalt, fg: INK.butter, accent: INK.flamingo,
    mood: { level: 3, cutoff: 9000, shift: 0 },
    visual: `<div class="barcode"><svg viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true"><path d="${s.sessionMarks
      .map((m) => `M${(3 + m * 994).toFixed(1)} 0V420`)
      .join('')}" stroke-width="${Math.min(9, Math.max(0.8, 420 / s.sessionMarks.length)).toFixed(2)}"/></svg><p><span>${time(s.session.start)}</span><span>${time(s.session.end)}</span></p></div>`,
    copy: `${kicker('Your longest sitting lasted')}${big(len)}${roast(
      `${num(s.session.n)} videos without a real break. ${mins > 180 ? 'Your legs filed a missing person report.' : mins > 60 ? 'You said five minutes.' : 'Short, really. We expected worse.'}`,
    )}${note('Each stripe is a video. A break is five minutes or more.')}`,
    card: () => ({ kicker: 'My longest sitting lasted', value: len, line: `${num(s.session.n)} videos without a real break.` }),
  });

  const q = s.topSearches[0];
  add(s.searches >= 3 && q && {
    id: 'searches', label: 'Top searches', bg: INK.flamingo, fg: INK.oxblood, accent: INK.cobalt, personal: true,
    mood: { level: 2, cutoff: 5000, shift: 0 },
    visual: `<ol class="pills">${s.topSearches
      .map((x, i) => `<li data-in style="--d:${0.3 + i * 0.12}s">${typed(clip(x.text, 44))}<b>${num(x.n)}×</b></li>`)
      .join('')}</ol>`,
    copy: `${kicker('You had questions. Out loud, you’d deny all')}${big(num(s.searches), s.searches)}${roast(
      q.n > 1 ? `You searched “${typed(clip(q.text, 44))}” ${q.n === 2 ? 'twice' : `${num(q.n)} times`}. Did the answer change?` : `Including “${typed(clip(q.text, 44))}”. Bold.`,
    )}`,
    card: (hide) => ({
      kicker: `In ${s.year} I searched TikTok`, value: `${num(s.searches)}×`,
      line: hide ? 'What for is between me and the search bar.' : `Mostly for “${clip(q.text, 44)}”.`,
    }),
  });

  const per100 = s.likeRate * 100;
  const filled = Math.min(100, Math.round(per100));
  add({
    id: 'likes', label: 'Likes', bg: INK.pine, fg: INK.blush, accent: INK.flamingo,
    mood: { level: 2, cutoff: 5000, shift: 3 },
    visual: `<svg class="hearts" viewBox="0 0 200 200" role="img" aria-label="${filled} of 100 hearts filled">${range(100)
      .map((i) => `<path class="${i < filled ? 'on' : ''}" style="--i:${i}" transform="translate(${(i % 10) * 20 + 2} ${Math.floor(i / 10) * 20 + 2})" d="M8 14.5C-4 6 3-1 8 4c5-5 12 2 0 10.5Z"/>`)
      .join('')}</svg>`,
    copy: `${kicker('Out of every 100 videos, you liked')}${big(per100 > 0 && per100 < 10 ? one(Math.max(0.1, per100)) : num(filled))}${roast(
      per100 < 1 ? 'Creators danced, cooked and cried for you. You said nothing.'
        : per100 < 5 ? 'Tough crowd. Somewhere a creator is refreshing the page.'
          : per100 < 15 ? 'A fair and balanced thumb.' : 'You hand out hearts like they’re free. They are, but still.',
    )}${note('Feeling generous now? Double-tap anywhere.')}`,
    card: () => ({ kicker: 'Out of every 100 videos, I liked', value: per100 > 0 && per100 < 10 ? one(Math.max(0.1, per100)) : num(filled), line: `${plural(s.likes, 'like')} in ${s.year}. ${per100 < 5 ? 'Tough crowd.' : 'You’re welcome.'}` }),
  });

  const shelves = (Object.entries(s.saved) as [string, number][]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  add(s.savedTotal > 0 && {
    id: 'saved', label: 'Saved for later', bg: INK.cobalt, fg: INK.blush, accent: INK.butter,
    mood: { level: 2, cutoff: 5000, shift: 3 },
    visual: `<ol class="tags">${shelves
      .map(([k, n], i) => `<li data-in style="--d:${0.2 + i * 0.12}s;--w:${(40 + (60 * n) / shelves[0][1]).toFixed(0)}%"><span>${k[0].toUpperCase()}${k.slice(1)}</span><b>${num(n)}</b></li>`)
      .join('')}</ol>`,
    copy: `${kicker('For later, you saved')}${big(num(s.savedTotal), s.savedTotal)}${roast(`${s.savedTotal === 1 ? 'thing' : 'things'}. Later has not arrived.`)}`,
    card: () => ({ kicker: 'For later, I saved', value: num(s.savedTotal), line: `${s.savedTotal === 1 ? 'thing' : 'things'} on TikTok. Later has not arrived.` }),
  });

  const how = s.topShare?.text ?? '';
  add(s.shares > 0 && {
    id: 'shares', label: 'Shares', bg: INK.tomato, fg: INK.oxblood, accent: INK.butter, bleed: true,
    mood: { level: 3, cutoff: 7000, shift: 0 },
    visual: `<div class="planes" aria-hidden="true">${range(Math.min(18, s.shares))
      .map((i) => `<svg viewBox="0 0 40 40" style="--i:${i};--y:${(i * 37) % 62};--s:${0.7 + ((i * 13) % 10) / 9}"><path d="M2 20L38 3L27 37L18 25Z"/><path class="fold" d="M18 25L38 3L14 22Z"/></svg>`)
      .join('')}</div>`,
    copy: `${kicker('“Omg this is so you.” You sent that')}${big(`${num(s.shares)} ${s.shares === 1 ? 'time' : 'times'}`)}${roast(
      `${how ? `Mostly by ${esc(SHARE_WAYS[how]?.by ?? clip(how, 24))}. ` : ''}${s.shares > 100 ? 'Your friends have muted you with love.' : 'It was them, every time.'}`,
    )}`,
    card: () => ({ kicker: 'I told friends “this is so you”', value: `${num(s.shares)} ${s.shares === 1 ? 'time' : 'times'}`, line: 'I was right every time.' }),
  });

  const e = s.topEmoji;
  const tc = s.topComment;
  add(s.comments > 0 && {
    id: 'comments', label: 'Comments', bg: INK.butter, fg: INK.oxblood, accent: INK.tomato, personal: true,
    mood: { level: 2, cutoff: 6000, shift: 3 },
    visual: e
      ? `<div class="emoji typed" role="img" aria-label="Your most used emoji">${range(7).map((i) => `<span style="--i:${i}">${esc(e.text)}</span>`).join('')}</div>`
      : `<div class="bubble" data-in><span>${typed(clip(tc!.text, 90))}</span></div>`,
    copy: `${kicker('You broke your silence')}${big(num(s.comments), s.comments)}${roast(
      e
        ? `${s.comments === 1 ? 'time' : 'times'}, and used ${typed(e.text)} ${e.n === 1 ? 'once' : `${num(e.n)} times`}. ${tc && tc.n > 1 ? `Your signature line: “${typed(clip(tc.text, 60))}”.` : 'Shakespeare is worried.'}`
        : `${s.comments === 1 ? 'time' : 'times'}, without a single emoji. Terrifying.`,
    )}${e ? note('Tap anywhere to let it all out.') : ''}`,
    tapEmoji: e ? [e.text] : undefined,
    card: (hide) => ({
      kicker: 'I left', value: num(s.comments),
      line: `comment${s.comments === 1 ? '' : 's'} in ${s.year}. ${hide || !e ? 'All of them brilliant.' : `Most used emoji: ${e.text}`}`,
    }),
  });

  const faces = Math.min(49, s.follows);
  add(s.follows > 0 && {
    id: 'follows', label: 'New follows', bg: INK.pine, fg: INK.blush, accent: INK.butter, personal: true,
    mood: { level: 2, cutoff: 5000, shift: 0 },
    visual: `<div class="faces" aria-hidden="true" style="--cols:${Math.ceil(Math.sqrt(faces))}">${range(faces).map((i) => `<i style="--i:${i / faces};--b:${(i * 7) % 11}"></i>`).join('')}</div>`,
    copy: `${kicker('You let new people in. You followed')}${big(num(s.follows), s.follows)}${roast(
      `${s.follows === 1 ? 'account' : 'accounts'}${s.firstFollow ? `, starting with ${typed(`@${clip(s.firstFollow, 26)}`)}` : ''}. They know nothing about you. You know their dog’s name.`,
    )}`,
    card: () => ({ kicker: 'I followed', value: num(s.follows), line: `new ${s.follows === 1 ? 'account' : 'accounts'} in ${s.year}. I know all their dogs’ names.` }),
  });

  add(s.lives > 0 && {
    id: 'live', label: 'LIVEs watched', bg: INK.oxblood, fg: INK.flamingo, accent: INK.tomato,
    mood: { level: 3, cutoff: 9000, shift: 0 },
    visual: '<div class="onair" aria-hidden="true"><i></i><i></i><i></i><b>LIVE</b></div>',
    copy: `${kicker('You wandered into')}${big(plural(s.lives, 'LIVE'))}${roast(s.lives > 30 ? 'Strangers opened packages and you said: I’ll stay.' : 'Said nothing, bought nothing, left. Perfect guest.')}`,
    card: () => ({ kicker: 'I wandered into', value: plural(s.lives, 'LIVE'), line: `in ${s.year}. Said nothing. Left.` }),
  });

  const postLikes = s.posts.reduce((a, b) => a + b, 0);
  const shown = s.posts.slice(-40);
  const bestPost = Math.max(1, ...shown);
  add(s.posts.length > 0 && {
    id: 'posts', label: 'Your own posts', bg: INK.butter, fg: INK.cobalt, accent: INK.tomato,
    mood: { level: 3, cutoff: 9000, shift: 3 },
    visual: `<div class="stage" aria-hidden="true">${shown.map((n, i) => `<i style="--h:${Math.max(0.04, n / bestPost).toFixed(3)};--i:${i / shown.length}"></i>`).join('')}</div>`,
    copy: `${kicker('You also got in front of the camera. You posted')}${big(plural(s.posts.length, 'video'))}${roast(
      `and got ${plural(postLikes, 'like')} back. ${postLikes < s.likes ? 'You’re still in debt to the community.' : 'A net exporter of joy.'}`,
    )}${note('Each bar is one of your posts. Taller means more likes.')}`,
    card: () => ({ kicker: 'I posted', value: plural(s.posts.length, 'video'), line: `and got ${plural(postLikes, 'like')}. Famous, basically.` }),
  });

  const rw = s.rewatch;
  add(rw && {
    id: 'rewatch', label: 'Most replayed video', bg: INK.tomato, fg: INK.oxblood, accent: INK.butter,
    mood: { level: 3, cutoff: 7000, shift: 0 },
    visual: `<div class="loops">${range(Math.min(rw.n, 24)).map((i) => `<i style="--i:${i};--n:${Math.min(rw.n, 24)}"></i>`).join('')}</div>`,
    copy: `${kicker('One video would not leave you alone. You saw it')}${big(`${num(rw.n)} times`)}${roast(
      rw.n > 9 ? 'At this point you’re in the cast.' : 'Once is watching. This is a relationship.',
    )}<div class="reveal" data-in style="--d:.8s"><button class="btn" data-video="${rw.id}">Show me the video</button>
      <p class="note">This opens TikTok’s player here, so TikTok will see which video you load. Nothing else is sent.</p></div>`,
    card: () => ({ kicker: 'I watched the same video', value: `${num(rw.n)} times`, line: 'At this point I’m in the cast.' }),
  });

  const maxTag = s.hashtags[0]?.n ?? 1;
  add(s.hashtags.length >= 3 && {
    id: 'tags', label: 'Top hashtags', bg: INK.cobalt, fg: INK.blush, accent: INK.butter,
    mood: { level: 3, cutoff: 9000, shift: 0 },
    visual: `<ol class="tags">${s.hashtags
      .map((h, i) => `<li data-in style="--d:${0.2 + i * 0.12}s;--w:${(40 + 60 * (h.n / maxTag)).toFixed(0)}%"><span>${esc(clip(h.text, 18))}</span><b>${num(h.n)}</b></li>`)
      .join('')}</ol>`,
    copy: `${kicker('The algorithm has you figured out')}<h2 class="line" data-in style="--d:.2s">You live on ${esc(clip(s.hashtags[0].text, 24))}.</h2>${roast('Rent is due on the first.')}`,
    card: () => ({ kicker: 'My feed, in one hashtag', value: clip(s.hashtags[0].text, 18), line: s.hashtags.slice(1, 4).map((h) => h.text).join('  ') }),
  });

  add({
    id: 'persona', label: 'Your scroller type', bg: INK.oxblood, fg: INK.butter, accent: '#5A1238', bleed: true,
    mood: { level: 1, cutoff: 1500, shift: 0 },
    visual: `<canvas class="fill" aria-hidden="true"></canvas><button class="scan" id="scan"><i></i><span>Press and hold your thumb</span></button>`,
    copy: `<p class="asking kicker">One last thing. We need a thumbprint to find out what kind of scroller you are.</p><div class="answer">${kicker('We reviewed the evidence. You are')}<h2 class="persona" aria-label="${s.persona.name}">${s.persona.name
      .split(' ')
      .map((w, i) => `<span class="big" data-fit data-in style="--d:${0.7 + i * 0.25}s"><span>${w}</span></span>`)
      .join('')}</h2><p class="roast" data-in style="--d:1.8s">${s.persona.line}</p></div>`,
    card: () => ({ kicker: 'My scroller type is', value: s.persona.name, line: s.persona.line }),
    enter: (el, stage) => scanner(el, stage, s.print),
  });

  add({
    id: 'finale', label: 'Your scrollprint', bg: INK.flamingo, fg: INK.oxblood, accent: INK.cobalt,
    mood: { level: 3, cutoff: 9000, shift: 0 },
    visual: `<canvas class="fill" role="img" aria-label="Your scrollprint, a fingerprint drawn from your watch history"></canvas>`,
    copy: `${kicker('And this is your scrollprint')}<h2 class="line" data-in style="--d:.2s">Nobody else scrolled quite like this.</h2>
      <p class="note" data-in style="--d:.4s">Each ridge is two weeks, January in the middle. Midnight is at the top, noon at the bottom. Thicker means more videos.</p>
      <p class="sticker" id="tally"></p>
      <dl data-in style="--d:.6s"><div><dt>Videos</dt><dd>${num(s.videos)}</dd></div><div><dt>Time</dt><dd>${timeValue}</dd></div><div><dt>Thumb</dt><dd>${dist}</dd></div></dl>
      <div class="actions" data-in style="--d:.8s"><button class="btn" data-act="share">Get my card</button><button class="btn ghost" data-act="stats">All my stats</button><button class="btn ghost" data-act="replay">Play again</button></div>`,
    card: () => ({ kicker: `${s.user ? `@${s.user}` : 'My'} ${s.year} scrollprint`, value: s.persona.name, line: `${num(s.videos)} videos · ${timeValue} · ${dist} of thumb` }),
    enter: (el, { still, memo }) => {
      const sec = Math.max(1, Math.round((Date.now() - memo.startedAt) / 1000));
      const took = sec < 60 ? plural(sec, 'second') : plural(sec / 60, 'minute');
      el.querySelector('#tally')!.innerHTML = memo.hearts
        ? `<b>${plural(memo.hearts, 'heart')}</b> in ${took}. ${memo.hearts / 10 > s.likeRate * 10 ? 'You never treat creators this well.' : 'Consistent, at least.'}`
        : `<b>${took}</b> of this, and not one double-tap. We noticed.`;
      return mountPrint(el.querySelector('canvas')!, s.print, { color: INK.cobalt, still });
    },
  });

  return scenes;
}

/** The viewer holds a finger down while their scrollprint is "read", then the answer appears. */
function scanner(el: HTMLElement, { still, sound, fx, memo }: Stage, print: number[][]): () => void {
  const scene = el.querySelector<HTMLElement>('.scene')!;
  const pad = el.querySelector<HTMLElement>('#scan')!;
  const label = pad.querySelector('span')!;
  let p = 0;
  let holding = false;
  let last = performance.now();
  let beat = 0;

  const reveal = () => {
    if (memo.revealed) return;
    memo.revealed = true;
    holding = false;
    scene.classList.remove('locked');
    document.getElementById('r-share')!.hidden = false;
    buzz([30, 50, 30, 50, 120]);
    sound.fanfare();
    const r = el.getBoundingClientRect();
    for (const x of [0.2, 0.5, 0.8]) fx.burst(r.width * x, r.height * 0.45, [INK.butter, INK.flamingo, INK.tomato, INK.cobalt], 22);
  };
  const stop = () => {
    if (holding && p < 1) label.textContent = p > 0.15 ? 'Don’t let go so soon' : 'Hold it down';
    holding = false;
  };
  if (!memo.revealed) {
    scene.classList.add('locked');
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId);
      holding = true;
      label.textContent = 'Reading your thumb…';
    };
    pad.onpointerup = pad.onpointercancel = stop;
    pad.oncontextmenu = (e) => e.preventDefault();
    // Keyboards and screen readers send a click without a pointer; holding is not asked of them.
    pad.onclick = (e) => e.detail === 0 && reveal();
  }
  const progress = () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (memo.revealed) return 1;
    p = Math.min(1, Math.max(0, p + (holding ? dt / 1.7 : -dt / 0.8)));
    pad.style.setProperty('--p', String(p));
    if (holding && now - beat > 170 - p * 110) {
      beat = now;
      buzz(8);
      sound.tick(p);
    }
    if (p >= 1) reveal();
    return Math.max(p, 0.12);
  };
  const unmount = mountPrint(el.querySelector('canvas')!, print, { color: () => (memo.revealed ? '#5A1238' : INK.butter), still, scale: 0.42, progress });
  return () => {
    holding = false;
    unmount();
  };
}

/** Phone-shaped tiles fall and pile up until they fill the screen. */
function rain(canvas: HTMLCanvasElement, count: number, bg: string, still: boolean): () => void {
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(2, devicePixelRatio);
  const w = (canvas.width = canvas.clientWidth * dpr);
  const h = (canvas.height = canvas.clientHeight * dpr);
  const tw = Math.sqrt((w * h) / count / 1.7);
  const cols = Math.max(1, Math.round(w / tw));
  const cw = w / cols;
  const ch = h / Math.ceil(count / cols);
  const tiles = range(count).map((i) => {
    const row = Math.floor(i / cols);
    return { x: (i % cols) * cw, y: h - (row + 1) * ch, delay: (row / (count / cols)) * 1.7 + ((i * 7919) % 100) / 220, tone: (i * 31) % 3 };
  });
  const tones = ['#FF8FCF', '#FF84CA', '#FFADDC'];
  const t0 = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const t = still ? 99 : (now - t0) / 1000;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // One path per tone keeps this to three fills per frame.
    const paths = tones.map(() => new Path2D());
    for (const k of tiles) {
      const p = Math.min(1, Math.max(0, (t - k.delay) / 0.7));
      if (!p) continue;
      paths[k.tone].roundRect(k.x + cw * 0.08, k.y - (1 - p * p) * (k.y + ch) + ch * 0.05, cw * 0.84, ch * 0.9, cw * 0.16);
    }
    paths.forEach((path, i) => {
      ctx.fillStyle = tones[i];
      ctx.fill(path);
    });
    if (t < 3.2) raf = requestAnimationFrame(frame);
  };
  frame(t0);
  return () => cancelAnimationFrame(raf);
}
