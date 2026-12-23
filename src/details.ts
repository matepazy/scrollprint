import type { TikTokData } from './parse';
import { emojiIn, hashtagsIn, ranked, SESSION_GAP, type Count } from './stats';

/** A video left again this quickly counts as skipped. */
const SKIP = 3000;

export interface Visit { start: number; end: number; n: number }
export interface Details {
  /** Twelve monthly totals per activity, only for activities the file contains. */
  months: { name: string; values: number[] }[];
  /** First and last month (0 to 11) covered by the watch history. */
  covered: [number, number];
  /** Videos per [weekday, Monday first][hour]. */
  heat: number[][];
  searches: Count[];
  hashtags: Count[];
  emoji: Count[];
  shareMethods: Count[];
  bigDays: { t: number; n: number }[];
  longVisits: Visit[];
  activeDays: number;
  visits: number;
  skips: number;
  /** Longest gap between two videos, or null with fewer than two. */
  longestBreak: { start: number; end: number } | null;
  followers: number;
}

export function computeDetails(data: TikTokData, year: number): Details {
  const inYear = (t: number) => new Date(t).getFullYear() === year;
  const watches = data.watches.filter((w) => inYear(w.t));
  const monthly = (times: number[]) => {
    const m = Array<number>(12).fill(0);
    for (const t of times) if (inYear(t)) m[new Date(t).getMonth()]++;
    return m;
  };
  const texts = (list: { t: number; text: string }[]) => list.filter((x) => inYear(x.t)).map((x) => x.text);
  const at = (list: { t: number }[]) => list.map((x) => x.t);

  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const perDay = new Map<number, number>();
  const visits: Visit[] = [];
  let skips = 0;
  let longestBreak: Details['longestBreak'] = null;
  let visit: Visit | null = null;
  for (const { t } of watches) {
    const d = new Date(t);
    heat[(d.getDay() + 6) % 7][d.getHours()]++;
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    perDay.set(day, (perDay.get(day) ?? 0) + 1);

    if (visit && t - visit.end <= SESSION_GAP) {
      if (t - visit.end < SKIP) skips++;
      visit.end = t;
      visit.n++;
      continue;
    }
    if (visit && (!longestBreak || t - visit.end > longestBreak.end - longestBreak.start)) longestBreak = { start: visit.end, end: t };
    visit = { start: t, end: t, n: 1 };
    visits.push(visit);
  }

  return {
    months: [
      { name: 'Videos', values: monthly(at(watches)) },
      { name: 'Likes', values: monthly(data.likes) },
      { name: 'Comments', values: monthly(at(data.comments)) },
      { name: 'Searches', values: monthly(at(data.searches)) },
      { name: 'Shares', values: monthly(at(data.shares)) },
      { name: 'Saves', values: monthly(Object.values(data.saved).flat()) },
      { name: 'Follows', values: monthly(at(data.follows)) },
      { name: 'New followers', values: monthly(data.followers) },
    ].filter((m) => m.values.some(Boolean)),
    covered: [new Date(watches[0].t).getMonth(), new Date(watches[watches.length - 1].t).getMonth()],
    heat,
    searches: ranked(texts(data.searches).map((s) => s.toLowerCase())).slice(0, 20),
    hashtags: ranked(watches.flatMap((w) => hashtagsIn(w.caption))).slice(0, 20),
    emoji: ranked(texts(data.comments).flatMap(emojiIn)).slice(0, 20),
    shareMethods: ranked(texts(data.shares).map((s) => s.toLowerCase()).filter(Boolean)).slice(0, 10),
    bigDays: [...perDay].map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n).slice(0, 10),
    longVisits: visits.filter((v) => v.n > 1).sort((a, b) => b.end - b.start - (a.end - a.start)).slice(0, 10),
    activeDays: perDay.size,
    visits: visits.length,
    skips,
    longestBreak,
    followers: data.followers.filter(inYear).length,
  };
}
