import { strFromU8, unzipSync } from 'fflate';

export interface Watch { t: number; link: string; caption: string }
export interface Typed { t: number; text: string }
export interface TikTokData {
  user: string;
  watches: Watch[];
  likes: number[];
  searches: Typed[];
  comments: Typed[];
  /** `text` is how it was shared, such as "copy" or "chat". */
  shares: Typed[];
  /** `text` is the account followed. */
  follows: Typed[];
  /** When each new follower arrived. */
  followers: number[];
  lives: number[];
  saved: Record<SavedKind, number[]>;
  posts: { t: number; likes: number }[];
}
export type SavedKind = 'videos' | 'sounds' | 'hashtags' | 'effects';

/** An error whose message is written for the person using the site. */
export class ExportError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const norm = (k: string) => k.toLowerCase().replace(/[^a-z]/g, '');

// TikTok has renamed sections over the years ("Video Browsing History" became
// "Watch History", "Activity" became "Your Activity"), so sections are found by
// name at any depth instead of by a fixed path.
const SECTIONS = {
  watches: ['watchhistory', 'videobrowsinghistory'],
  likes: ['likelist'],
  searches: ['searches', 'searchhistory'],
  comments: ['comments'],
  shares: ['sharehistory'],
  follows: ['following', 'followinglist'],
  followers: ['follower', 'followers', 'followerlist'],
  posts: ['posts', 'videos'],
  lives: ['watchlivehistory'],
  savedVideos: ['favoritevideos', 'favouritevideos'],
  savedSounds: ['favoritesounds', 'favouritesounds'],
  savedHashtags: ['favoritehashtags', 'favouritehashtags'],
  savedEffects: ['favoriteeffects', 'favouriteeffects'],
  profile: ['profileinformation', 'profileinfo'],
};
// Never opened: private messages.
const PRIVATE = ['directmessage', 'directmessages', 'chathistory', 'groupchat'];
// LIVE rooms hold "Comments" and "Videos" of their own, so only the LIVE search looks inside.
const LIVE = ['watchlivehistory', 'golivehistory', 'tiktoklive'];

/** Breadth-first, so the shallowest section with that name wins. */
function findSection(root: unknown, names: string[]): unknown {
  const skip = names === SECTIONS.lives ? PRIVATE : [...PRIVATE, ...LIVE];
  let level: unknown[] = [root];
  for (let depth = 0; depth < 7 && level.length; depth++) {
    const next: unknown[] = [];
    for (const node of level) {
      if (!isObj(node)) continue;
      for (const [k, v] of Object.entries(node)) {
        const key = norm(k);
        if (skip.includes(key)) continue;
        if (names.includes(key) && v) return v;
        if (isObj(v)) next.push(v);
      }
    }
    level = next;
  }
  return undefined;
}

/** First array of records inside a section. */
function records(section: unknown, depth = 0): Obj[] {
  if (Array.isArray(section)) return section.filter(isObj);
  if (!isObj(section) || depth > 3) return [];
  for (const v of Object.values(section)) {
    const r = records(v, depth + 1);
    if (r.length) return r;
  }
  return [];
}

function field(o: Obj, ...names: string[]): string {
  for (const [k, v] of Object.entries(o)) {
    if (names.includes(norm(k)) && (typeof v === 'string' || typeof v === 'number')) return String(v).trim();
  }
  return '';
}

/** LIVE history is keyed by room instead of being a list. */
function liveTimes(section: unknown): number[] {
  const rooms = isObj(section) ? Object.values(section).filter(isObj).flatMap((m) => Object.values(m).filter(isObj)) : [];
  // Rooms are checked first, because each one can contain a list of comments.
  const found = rooms.length ? rooms : records(section);
  return found
    .map((r) => parseDate(field(r, 'watchtime', 'firstwatchtime', 'date')))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);
}

/** "2026-03-01 21:04:11", optionally with a " UTC" suffix. Timestamps are treated as UTC. */
export function parseDate(s: string): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(s);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN;
}

export function parseExport(root: unknown): TikTokData {
  const read = <T extends { t: number }>(names: string[], make: (o: Obj, t: number) => T) =>
    records(findSection(root, names))
      .map((o) => make(o, parseDate(field(o, 'date'))))
      .filter((r) => !Number.isNaN(r.t))
      .sort((a, b) => a.t - b.t);

  const watches = read(SECTIONS.watches, (o, t) => ({
    t,
    link: field(o, 'link', 'videolink', 'videolandingpagelink'),
    caption: field(o, 'caption', 'posttitle', 'title'),
  }));
  if (!watches.length) {
    throw new ExportError(
      'There is no watch history in this file. Request a new export from TikTok, choose “All data”, and pick JSON as the format.',
    );
  }
  const profile = findSection(root, SECTIONS.profile);
  const map = isObj(profile) ? (Object.values(profile).find(isObj) ?? profile) : {};
  const times = (names: string[]) => read(names, (_, t) => ({ t })).map((r) => r.t);
  return {
    user: field(map as Obj, 'username').replace(/^@/, ''),
    watches,
    likes: times(SECTIONS.likes),
    searches: read(SECTIONS.searches, (o, t) => ({ t, text: field(o, 'searchterm') })).filter((s) => s.text),
    comments: read(SECTIONS.comments, (o, t) => ({ t, text: field(o, 'comment', 'commentcontent') })).filter((c) => c.text),
    shares: read(SECTIONS.shares, (o, t) => ({ t, text: field(o, 'method') })),
    follows: read(SECTIONS.follows, (o, t) => ({ t, text: field(o, 'username').replace(/^@/, '') })),
    followers: times(SECTIONS.followers),
    lives: liveTimes(findSection(root, SECTIONS.lives)),
    saved: {
      videos: times(SECTIONS.savedVideos),
      sounds: times(SECTIONS.savedSounds),
      hashtags: times(SECTIONS.savedHashtags),
      effects: times(SECTIONS.savedEffects),
    },
    posts: read(SECTIONS.posts, (o, t) => ({ t, likes: parseInt(field(o, 'likes', 'receivedlikesnum').replace(/[^\d]/g, ''), 10) || 0 })),
  };
}

/** Accepts the raw bytes of TikTok's .zip or the .json inside it. */
export function readExport(name: string, bytes: Uint8Array): TikTokData {
  const json = (text: string): unknown => {
    try {
      return JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
      throw new ExportError(
        /\.txt$/i.test(name)
          ? 'This is the TXT version of the export. Request it again from TikTok and pick JSON as the format.'
          : 'This file could not be read as JSON. Choose the .zip or .json file exactly as TikTok sent it.',
      );
    }
  };
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return parseExport(json(strFromU8(bytes)));

  const names: string[] = [];
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        names.push(f.name);
        return /\.json$/i.test(f.name) && !f.name.startsWith('__MACOSX');
      },
    });
  } catch {
    throw new ExportError('This .zip could not be opened. Download it from TikTok again and retry.');
  }
  const found = Object.entries(files);
  if (!found.length) {
    throw new ExportError(
      names.some((n) => /\.txt$/i.test(n))
        ? 'This is the TXT version of the export. Request it again from TikTok and pick JSON as the format.'
        : 'There is no JSON file in this .zip. Choose the one TikTok sent you.',
    );
  }
  if (found.length === 1) return parseExport(json(strFromU8(found[0][1])));
  // One file per section: use the file name as the section name.
  return parseExport(
    Object.fromEntries(found.map(([n, b]) => [n.split('/').pop()!.replace(/\.json$/i, ''), json(strFromU8(b))])),
  );
}
