# scrollprint

**Scrollprint** turns a TikTok data export into a swipeable, slightly judgmental yearly wrapped. It is a static site: the file is parsed in the visitor's browser and never uploaded.

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/, host it anywhere
```

## How it fits together

| File | Job |
| --- | --- |
| `src/parse.ts` | Reads the `.zip` or `.json`. Sections are found by name at any depth because TikTok renames and moves them. Direct messages are never opened. |
| `src/stats.ts` | Turns one year of data into the numbers. |
| `src/scenes.ts` | One entry per scene: colours, copy, visual, music mood and share card. A scene is only added when its data exists. |
| `src/details.ts`, `src/statspage.ts` | The "All your stats" page that opens from the ending. |
| `src/print.ts` | The scrollprint, a fingerprint drawn from watch history. |
| `src/audio.ts` | The soundtrack, synthesised live. |
| `src/fx.ts` | Hearts, emoji, confetti and vibration. |
| `src/card.ts` | 1080×1920 share images: colors, styles and the site address printed on them (`SITE`). |
| `src/demo.ts` | Made-up export for the demo. |

## Good to know

- **Estimates:** the export has no watch durations. Watch time comes from the gaps between videos (3 minutes at most per video; a 5-minute pause ends a session). Thumb distance assumes 8 cm per swipe.
- **Time zone:** export timestamps are treated as UTC and shown in the visitor's time zone.
- **Creators:** the export does not name the creators of watched videos, and TikTok's public lookup no longer returns them, so there is no top-creators scene.
- **Privacy:** the production build's Content Security Policy blocks background connections from the page. The one outside frame allowed is TikTok's own player, which loads only when the visitor asks to see their most replayed video.
- **Privacy page:** `privacy.html` assumes Vercel hosting with no analytics and Cloudflare for DNS only (grey cloud), so update it if any of that changes.
- **Never commit a real export.** `user_data*.json`, `*.zip` and `exports/` are gitignored.
