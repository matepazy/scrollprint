import type { SavedKind, TikTokData } from './parse';

const MIN = 60_000;
/** A longer pause than this between two videos starts a new session. */
export const SESSION_GAP = 5 * MIN;
/** No single video counts for more than this. */
const MAX_VIDEO = 3 * MIN;
/** Assumed length of a session's last video, which has no "next video" to time it by. */
const LAST_VIDEO = 20_000;
/** Assumed thumb travel for one swipe. */
export const SWIPE_METRES = 0.08;

export interface Count { text: string; n: number }
export interface Persona { name: string; line: string }
export interface Stats {
  year: number;
  user: string;
  videos: number;
  from: number;
  to: number;
  /** Days between the first and last video, inclusive. */
  span: number;
  perDay: number;
  watchMs: number;
  metres: number;
  hours: number[];
  peakHour: number;
  nightVideos: number;
  /** One entry per day of the year. */
  days: number[];
  topDay: { index: number; n: number };
  session: { start: number; end: number; n: number };
  /** When each video of the longest session started, from 0 to 1. */
  sessionMarks: number[];
  likes: number;
  likeRate: number;
  searches: number;
  topSearches: Count[];
  comments: number;
  topEmoji: Count | null;
  topComment: Count | null;
  rewatch: { id: string; n: number } | null;
  hashtags: Count[];
  streak: { start: number; n: number };
  /** Average videos on each weekday, Monday first. */
  week: number[];
  shares: number;
  topShare: Count | null;
  follows: number;
  firstFollow: string;
  lives: number;
  saved: Record<SavedKind, number>;
  savedTotal: number;
  /** Likes on each of the viewer's own posts, oldest first. */
  posts: number[];
  persona: Persona;
  /** Videos per [fortnight][hour of day]; drives the scrollprint. */
  print: number[][];
}

const yearOf = (t: number) => new Date(t).getFullYear();
const dayIndex = (d: Date) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 86_400_000);
export const PRINT_RINGS = 27;

/**
 * Slider position (0 to 1) to a guess. The top is 25 to 30% above the real count; the margin
 * depends on the count, so nobody can work the answer back out from the maximum.
 */
export function guessAt(position: number, videos: number): number {
  const top = videos * (1.25 + (videos % 6) / 100);
  const unit = Math.max(1, 10 ** (Math.floor(Math.log10(top)) - 2));
  return Math.max(1, Math.round((position * top) / unit) * unit);
}

export function verdict(guess: number, actual: number): string {
  const r = actual / guess;
  const off = r >= 10 ? Math.round(r) : Math.round(r * 10) / 10;
  if (r > 2.5) return `You were off by ${off}×. Adorable.`;
  if (r > 1.2) return 'You lowballed it. Denial is a process.';
  if (r > 0.83) return 'Suspiciously close. You knew.';
  return 'You guessed even more. Worrying.';
}

/** Years with watch history, newest first. */
export function yearsIn(data: TikTokData): { year: number; videos: number }[] {
  const m = new Map<number, number>();
  for (const w of data.watches) m.set(yearOf(w.t), (m.get(yearOf(w.t)) ?? 0) + 1);
  return [...m].map(([year, videos]) => ({ year, videos })).sort((a, b) => b.year - a.year);
}

export function ranked(items: Iterable<string>): Count[] {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m].map(([text, n]) => ({ text, n })).sort((a, b) => b.n - a.n);
}

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const emojiIn = (s: string) =>
  [...segmenter.segment(s)].map((g) => g.segment).filter((g) => /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u.test(g));

/** Hashtags in a caption, each once, without the ones people add to everything. */
export const hashtagsIn = (caption: string) =>
  [...new Set(caption.toLowerCase().match(/#[\p{L}\p{N}_]+/gu) ?? [])].filter(
    (h) => !/^#(fyp|foryou|foryoupage|fy|viral|xyzbca|fypシ|fypage|trending|tiktok)$/.test(h),
  );

export function videoId(link: string): string {
  return /\/video\/(\d+)/.exec(link)?.[1] ?? '';
}

export function computeStats(data: TikTokData, year: number): Stats {
  const inYear = (t: number) => yearOf(t) === year;
  const watches = data.watches.filter((w) => inYear(w.t));
  const likes = data.likes.filter(inYear).length;
  const searches = data.searches.filter((s) => inYear(s.t));
  const comments = data.comments.filter((c) => inYear(c.t));

  const hours = Array<number>(24).fill(0);
  const days = Array<number>(dayIndex(new Date(year, 11, 31)) + 1).fill(0);
  const print = Array.from({ length: PRINT_RINGS }, () => Array<number>(24).fill(0));
  let watchMs = 0;
  let start = 0;
  let session = { start: watches[0].t, end: watches[0].t, n: 1 };
  watches.forEach((w, i) => {
    const d = new Date(w.t);
    const day = dayIndex(d);
    hours[d.getHours()]++;
    days[day]++;
    print[Math.min(PRINT_RINGS - 1, Math.floor(day / 14))][d.getHours()]++;

    const gap = i + 1 < watches.length ? watches[i + 1].t - w.t : Infinity;
    if (gap <= SESSION_GAP) {
      watchMs += Math.min(gap, MAX_VIDEO);
    } else {
      watchMs += LAST_VIDEO;
      const s = { start: watches[start].t, end: w.t, n: i - start + 1 };
      if (s.end - s.start > session.end - session.start) session = s;
      start = i + 1;
    }
  });

  let streak = { start: 0, n: 0 };
  for (let i = 0, run = 0; i < days.length; i++) {
    run = days[i] ? run + 1 : 0;
    if (run > streak.n) streak = { start: i - run + 1, n: run };
  }
  const shares = data.shares.filter((x) => inYear(x.t));
  const follows = data.follows.filter((x) => inYear(x.t));
  const saved = Object.fromEntries(Object.entries(data.saved).map(([k, v]) => [k, v.filter(inYear).length])) as Record<SavedKind, number>;

  const from = watches[0].t;
  const to = watches[watches.length - 1].t;
  const span = dayIndex(new Date(to)) - dayIndex(new Date(from)) + 1;
  // Only days covered by the export count towards the averages.
  const firstDay = dayIndex(new Date(from));
  const week = Array<number>(7).fill(0);
  const seen = Array<number>(7).fill(0);
  for (let i = firstDay; i < firstDay + span; i++) {
    const wd = (new Date(year, 0, 1 + i).getDay() + 6) % 7;
    week[wd] += days[i];
    seen[wd]++;
  }
  week.forEach((n, i) => (week[i] = seen[i] ? n / seen[i] : 0));
  const topN = days.reduce((a, b) => Math.max(a, b), 0);
  const nightVideos = hours.slice(0, 5).reduce((a, b) => a + b, 0);
  const top = ranked(watches.map((w) => videoId(w.link)).filter(Boolean))[0];
  const likeRate = likes / watches.length;

  return {
    year,
    user: data.user,
    videos: watches.length,
    from,
    to,
    span,
    perDay: watches.length / span,
    watchMs,
    metres: watches.length * SWIPE_METRES,
    hours,
    peakHour: hours.indexOf(Math.max(...hours)),
    nightVideos,
    days,
    topDay: { index: days.indexOf(topN), n: topN },
    session,
    sessionMarks: watches
      .filter((w) => w.t >= session.start && w.t <= session.end)
      .map((w) => (w.t - session.start) / Math.max(1, session.end - session.start)),
    likes,
    likeRate,
    searches: searches.length,
    topSearches: ranked(searches.map((s) => s.text.toLowerCase())).slice(0, 5),
    comments: comments.length,
    topEmoji: ranked(comments.flatMap((c) => emojiIn(c.text)))[0] ?? null,
    topComment: ranked(comments.map((c) => c.text))[0] ?? null,
    rewatch: top && top.n >= 3 ? { id: top.text, n: top.n } : null,
    hashtags: ranked(watches.flatMap((w) => hashtagsIn(w.caption))).slice(0, 5),
    streak,
    week,
    shares: shares.length,
    topShare: ranked(shares.map((x) => x.text.toLowerCase()).filter(Boolean))[0] ?? null,
    follows: follows.length,
    firstFollow: follows[0]?.text ?? '',
    lives: data.lives.filter(inYear).length,
    saved,
    savedTotal: Object.values(saved).reduce((a, b) => a + b, 0),
    posts: data.posts.filter((p) => inYear(p.t)).map((p) => p.likes),
    persona: persona({
      night: nightVideos / watches.length,
      morning: hours.slice(5, 9).reduce((a, b) => a + b, 0) / watches.length,
      likeRate,
      commentRate: comments.length / watches.length,
      searchRate: searches.length / watches.length,
      sessionHours: (session.end - session.start) / 3_600_000,
    }),
    print,
  };
}

/** Each trait is scored against a level that already counts as unusual; the strongest wins. */
export function persona(t: {
  night: number; morning: number; likeRate: number; commentRate: number; searchRate: number; sessionHours: number;
}): Persona {
  const options: [number, Persona][] = [
    [1, { name: 'The Regular', line: 'No extremes. No drama. You just show up, every day, like it’s a job.' }],
    [t.night / 0.2, { name: 'The Night Shift', line: 'Nobody hired you. Nobody’s paying you. You clock in after midnight anyway.' }],
    [t.morning / 0.28, { name: 'The Early Bird', line: 'Eyes open, phone on. Your feet find out it’s morning much later.' }],
    [t.likeRate / 0.15, { name: 'The Easy Crowd', line: 'You’d like a video of a wall. You probably have.' }],
    [t.likeRate < 0.01 ? 0.012 / Math.max(t.likeRate, 0.003) : 0, { name: 'The Silent Judge', line: 'You watch everything and approve of nothing.' }],
    [t.commentRate / 0.02, { name: 'The Reply Guy', line: 'Every video is a conversation, whether it wanted one or not.' }],
    [t.searchRate / 0.04, { name: 'The Detective', line: 'The algorithm offers. You decline, and open the search bar.' }],
    [t.sessionHours / 4, { name: 'The Marathoner', line: 'Others train for years to sit still that long.' }],
  ];
  return options.reduce((a, b) => (b[0] > a[0] ? b : a))[1];
}
