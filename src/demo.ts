/** A made-up export in TikTok's own shape, so the demo runs through the real parser. */
export function demoExport(now = new Date()): unknown {
  let seed = 20;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Skewed so that the first entries come up most.
  const pickTop = <T>(a: T[]) => a[Math.floor(rnd() ** 2.2 * a.length)];
  const fmt = (t: number) => new Date(t).toISOString().slice(0, 19).replace('T', ' ');
  const link = (id: string) => `https://www.tiktokv.com/share/video/${id}/`;

  const SEARCHES = [
    'why does my cat stare at the wall', 'easy dinner 10 minutes', 'is it normal to talk to plants', 'how to fall asleep fast',
    'capybara', 'how to stop scrolling', 'air fryer everything', 'what is a situationship', 'pasta', 'how to fold a fitted sheet',
  ];
  const COMMENTS = ['no because same 😭', '😭😭😭', 'the way i gasped', 'who gave you my diary 💀', 'part 2??', 'why is this on my fyp 😭', '💀', 'the cat knew exactly what it was doing 😭'];
  const TAGS = ['#cattok', '#cooking', '#cleantok', '#capybara', '#booktok', '#diy', '#storytime'];
  const REWATCHED = '7106594312292453675';

  const watches: object[] = [];
  const likes: object[] = [];
  const searches: object[] = [];
  const comments: object[] = [];
  const shares: object[] = [];
  const saved: Record<string, object[]> = { Videos: [], Sounds: [], Hashtags: [], Effects: [] };
  const follows: object[] = [];
  const posts: object[] = [];
  const followers: object[] = [];
  const lives: Record<string, object> = {};
  const year = now.getFullYear();
  const dayCount = Math.max(1, Math.round((now.getTime() - new Date(year, 0, 1).getTime()) / 86_400_000));
  const marathon = Math.floor(dayCount * 0.58);

  const session = (start: number, n: number) => {
    let t = start;
    for (let i = 0; i < n && t < now.getTime(); i++) {
      const id = rnd() < 0.0016 ? REWATCHED : `7${String(Math.floor(rnd() * 1e15)).padStart(18, '0')}`;
      watches.push({ Date: fmt(t), Link: link(id), Caption: rnd() < 0.3 ? `${pickTop(TAGS)} #fyp` : '' });
      if (rnd() < 0.023) likes.push({ date: fmt(t), link: link(id) });
      if (rnd() < 0.004) comments.push({ date: fmt(t), comment: pickTop(COMMENTS) });
      if (rnd() < 0.006) searches.push({ Date: fmt(t), SearchTerm: pickTop(SEARCHES) });
      if (rnd() < 0.005) shares.push({ Date: fmt(t), Link: link(id), Method: pickTop(['chat', 'copy', 'whatsapp', 'instagram']) });
      if (rnd() < 0.006) saved[pickTop(['Videos', 'Sounds', 'Hashtags', 'Effects'])].push({ Date: fmt(t), Link: link(id) });
      if (rnd() < 0.001) follows.push({ Date: fmt(t), UserName: `${pickTop(['capybara.daily', 'pasta.grandpa', 'cat.court', 'tidy.tina'])}${follows.length || ''}` });
      if (rnd() < 0.0008) followers.push({ Date: fmt(t), UserName: `viewer${followers.length}` });
      if (rnd() < 0.0009) lives[`73${watches.length}`] = { WatchTime: fmt(t), Link: '' };
      if (rnd() < 0.0003) posts.push({ Date: fmt(t), Link: '', Likes: String(Math.floor(rnd() ** 4 * 900)) });
      t += 1500 + rnd() ** 2.5 * 95_000;
    }
  };
  for (let d = 0; d < dayCount; d++) {
    const at = (h: number) => new Date(year, 0, 1 + d, Math.floor(h), Math.floor((h % 1) * 60), Math.floor(rnd() * 60)).getTime();
    const mood = 0.5 + 0.5 * Math.sin(d / 23) + rnd() * 0.7;
    if (rnd() < 0.6) session(at(7 + rnd()), 8 + rnd() * 16);
    if (rnd() < 0.7) session(at(12 + rnd() * 1.5), 8 + rnd() * 20);
    if (rnd() < 0.5) session(at(17 + rnd() * 2), 10 + rnd() * 30);
    if (rnd() < 0.85) session(at(21.2 + rnd()), 20 + mood * 45);
    if (rnd() < 0.42) session(at(0.3 + rnd() * 2), 20 + mood * 70);
    if (d === marathon) session(at(13.6), 560);
  }
  return {
    Profile: { 'Profile Information': { ProfileMap: { userName: 'demo.thumb' } } },
    'Your Activity': {
      'Watch History': { VideoList: watches },
      Searches: { SearchList: searches },
      'Like List': { ItemFavoriteList: likes },
      'Favorite Videos': { FavoriteVideoList: saved.Videos },
      'Favorite Sounds': { FavoriteSoundList: saved.Sounds },
      'Favorite Hashtags': { FavoriteHashtagList: saved.Hashtags },
      'Favorite Effects': { FavoriteEffectsList: saved.Effects },
      'Share History': { ShareHistoryList: shares },
      'Following List': { Following: follows },
      'Follower List': { FansList: followers },
    },
    Comment: { Comments: { CommentsList: comments } },
    Video: { Videos: { VideoList: posts } },
    'Tiktok Live': { 'Watch Live History': { WatchLiveMap: lives } },
  };
}
