import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { demoExport } from './demo';
import { computeDetails } from './details';
import { parseDate, parseExport, readExport } from './parse';
import { computeStats, emojiIn, guessAt, persona, verdict, yearsIn } from './stats';

const fmt = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ');
const w = (d: Date, id = '1') => ({ Date: fmt(d), Link: `https://www.tiktokv.com/share/video/${id}/` });
const bytes = (o: unknown) => strToU8(JSON.stringify(o));
const oldShape = {
  Activity: {
    'Video Browsing History': { VideoList: [w(new Date(2025, 4, 1, 10)), w(new Date(2024, 4, 1, 10))] },
    'Search History': { SearchList: [{ Date: '2025-05-01 10:00:00', SearchTerm: 'Cats' }] },
    'Like List': { ItemFavoriteList: [{ Date: '2025-05-01 10:00:00', Link: 'x' }] },
  },
  'Tiktok Live': { 'Watch Live History': { WatchLiveMap: { 1: { Comments: [{ Date: '2025-05-01 10:00:00', Comment: 'live' }] } } } },
  'Direct Messages': { 'Chat History': { ChatHistory: { a: [{ Date: '2025-05-01 10:00:00', Content: 'secret' }] } } },
};

describe('parser', () => {
  it('reads the older section names, sorts by date, and ignores DMs and live rooms', () => {
    const d = parseExport(oldShape);
    expect(d.watches).toHaveLength(2);
    expect(d.watches[0].t).toBeLessThan(d.watches[1].t);
    expect(d.likes).toHaveLength(1);
    expect(d.searches[0].text).toBe('Cats');
    expect(d.comments).toEqual([]);
    expect(JSON.stringify(d)).not.toContain('secret');
  });
  it('reads newer names, zips, and one-file-per-section zips', () => {
    const demo = demoExport(new Date(2026, 1, 1)) as any;
    const n = demo['Your Activity']['Watch History'].VideoList.length;
    expect(readExport('a.zip', zipSync({ 'user_data_tiktok.json': bytes(demo) })).watches).toHaveLength(n);
    const split = zipSync({ 'x/Watch History.json': bytes(demo['Your Activity']['Watch History']), 'x/Comments.json': bytes(demo.Comment.Comments) });
    const d = readExport('b.zip', split);
    expect(d.watches).toHaveLength(n);
    expect(d.comments.length).toBeGreaterThan(0);
  });
  it('reads shares, follows, saves, LIVE rooms and own posts from their usual places', () => {
    const at = '2026-03-01 10:00:00';
    const d = parseExport({
      'Your Activity': {
        'Watch History': { VideoList: [w(new Date(2026, 2, 1))] },
        'Share History': { ShareHistoryList: [{ Date: at, Method: 'copy' }] },
        'Favorite Sounds': { FavoriteSoundList: [{ Date: at }] },
        'Favourite Videos': { FavoriteVideoList: [{ Date: at }] },
      },
      'Profile and settings': { Following: { Following: [{ Date: at, UserName: '@a' }] } },
      'Tiktok Live': { 'Watch Live History': { WatchLiveMap: { 11: { WatchTime: at, Comments: [{ CommentTime: at }] }, 12: { WatchTime: at } } } },
      Post: { Posts: { VideoList: [{ Date: at, Likes: '1,204' }] } },
    });
    expect(d.shares[0].text).toBe('copy');
    expect(d.follows[0].text).toBe('a');
    expect([d.lives.length, d.saved.sounds.length, d.saved.videos.length, d.saved.effects.length]).toEqual([2, 1, 1, 0]);
    expect(d.posts[0].likes).toBe(1204);
  });
  it('explains what is wrong with an unusable file', () => {
    expect(() => readExport('a.zip', zipSync({ 'Watch History.txt': strToU8('Date: x') }))).toThrow(/TXT version/);
    expect(() => readExport('a.txt', strToU8('Date: x'))).toThrow(/TXT version/);
    expect(() => readExport('a.json', bytes({ hi: 1 }))).toThrow(/no watch history/);
    expect(() => readExport('a.json', bytes({ Activity: { 'Watch History': { VideoList: null } } }))).toThrow(/no watch history/);
  });
  it('treats dates as UTC, with or without a suffix', () => {
    expect(parseDate('2026-01-02 03:04:05 UTC')).toBe(Date.UTC(2026, 0, 2, 3, 4, 5));
    expect(parseDate('N/A')).toBeNaN();
  });
});

describe('stats', () => {
  const base = new Date(2026, 2, 10, 23, 0, 0).getTime();
  const list = [0, 30, 60, 60 + 280, 5000].map((s) => w(new Date(base + s * 1000), s < 61 ? '7' : String(s)));
  const data = parseExport({ 'Watch History': list });
  const s = computeStats(data, 2026);
  it('estimates watch time from gaps, capping long ones', () => {
    // 30 + 30 + 180 (capped from 280) + 20 (session end) + 20 (last)
    expect(s.watchMs).toBe(280_000);
  });
  it('finds the longest session, busiest day, and rewatches', () => {
    expect(s.session).toEqual({ start: base, end: base + 340_000, n: 4 });
    expect(s.topDay).toEqual({ index: 68, n: 4 });
    expect(s.span).toBe(2);
    expect(s.rewatch).toEqual({ id: '7', n: 3 });
    expect(s.hours[23]).toBe(4);
    expect(s.nightVideos).toBe(1);
  });
  it('finds the longest streak and averages weekdays over covered days only', () => {
    // Mon 2 Mar to Wed 4 Mar, a gap, then Mon 9 Mar.
    const list = [2, 3, 4, 9, 9, 9].map((d, i) => w(new Date(2026, 2, d, 12, i)));
    const y = computeStats(parseExport({ 'Watch History': list }), 2026);
    expect(y.streak).toEqual({ start: 60, n: 3 });
    expect(y.week).toEqual([2, 1, 1, 0, 0, 0, 0]);
  });
  it('works out visits, skips, breaks and rankings for the stats page', () => {
    const t0 = new Date(2026, 2, 2, 20).getTime(); // a Monday
    const list = [0, 2, 40, 3600, 3700, 90_000].map((x) => w(new Date(t0 + x * 1000)));
    const d = computeDetails(parseExport({ 'Watch History': list, 'Follower List': { FansList: [{ Date: '2026-03-05 10:00:00' }] }, Searches: { SearchList: [{ Date: '2026-03-05 10:00:00', SearchTerm: 'A' }, { Date: '2025-03-05 10:00:00', SearchTerm: 'old' }] } }), 2026);
    expect([d.visits, d.skips, d.activeDays, d.followers]).toEqual([3, 1, 2, 1]);
    expect(d.longestBreak).toEqual({ start: t0 + 3_700_000, end: t0 + 90_000_000 });
    expect(d.longVisits.map((v) => v.n)).toEqual([2, 3]);
    expect(d.heat[0][20]).toBe(3);
    expect(d.searches).toEqual([{ text: 'a', n: 1 }]);
    expect(d.months.map((m) => m.name)).toEqual(['Videos', 'Searches', 'New followers']);
    expect(d.covered).toEqual([2, 2]);
  });
  it('separates years', () => {
    const d = parseExport(oldShape);
    expect(yearsIn(d).map((y) => y.year)).toEqual([2025, 2024]);
    expect(computeStats(d, 2024).videos).toBe(1);
    expect(computeStats(d, 2024).likes).toBe(0);
  });
  it('keeps joined emoji whole and ignores digits', () => {
    expect(emojiIn('ok 1 😭 👨‍👩‍👧 ❤️')).toEqual(['😭', '👨‍👩‍👧', '❤️']);
  });
  it('picks the strongest trait', () => {
    const calm = { night: 0.05, morning: 0.1, likeRate: 0.05, commentRate: 0, searchRate: 0, sessionHours: 1 };
    expect(persona(calm).name).toBe('The Regular');
    expect(persona({ ...calm, night: 0.5 }).name).toBe('The Night Shift');
    expect(persona({ ...calm, likeRate: 0 }).name).toBe('The Silent Judge');
  });
  it('turns the slider into round guesses and judges them', () => {
    for (const n of [1, 7, 340, 47_122, 260_005, 1_400_000]) {
      const top = guessAt(1, n) / n;
      if (n > 100) expect(top).toBeGreaterThan(1.24);
      if (n > 100) expect(top).toBeLessThan(1.31);
      expect(guessAt(0, n)).toBe(1);
    }
    expect(guessAt(0.5, 47_122)).toBe(30_400);
    expect(verdict(1000, 44_000)).toMatch(/44×/);
    expect(verdict(40_000, 44_000)).toMatch(/close/);
    expect(verdict(100_000, 44_000)).toMatch(/even more/);
  });
  it('handles the last and leap days of a year', () => {
    const d = parseExport({ 'Watch History': [w(new Date(2024, 11, 31, 12))] });
    const y = computeStats(d, 2024);
    expect(y.days).toHaveLength(366);
    expect(y.topDay.index).toBe(365);
  });
  it('demo data fills every scene', () => {
    const y = computeStats(parseExport(demoExport(new Date(2026, 11, 23))), 2026);
    expect(y.videos).toBeGreaterThan(20_000);
    expect(y.shares && y.follows && y.lives && y.posts.length && y.saved.videos && y.saved.effects).toBeTruthy();
    expect(y.rewatch && y.topEmoji && y.hashtags.length && y.topSearches.length).toBeTruthy();
  });
});
