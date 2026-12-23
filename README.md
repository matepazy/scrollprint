<p align="center">
  <a href="https://scrollprint.matepazy.com"><img src="docs/hero.webp" alt="Scrollprint: your thumb had a year. Four scenes from the demo: videos watched, days of the week, top hashtags and the final scrollprint." /></a>
</p>

<h3 align="center">Your year on TikTok, as a swipeable and slightly judgmental wrapped.</h3>

<p align="center">
  <a href="https://scrollprint.matepazy.com"><b>Open Scrollprint</b></a> ·
  <a href="https://scrollprint.matepazy.com/#how">Get your TikTok file</a> ·
  <a href="https://scrollprint.matepazy.com/privacy">Privacy</a>
</p>

Open your TikTok data export and watch your year back: the hours, the 3 AMs, the video you replayed far too often. Everything happens in your browser, and your file is never uploaded. No file yet? The site has a demo.

Scrollprint is free and open source, so you can check exactly what happens to your data.

## What you get

- **A show, not a spreadsheet.** Up to 23 full-screen scenes with sound. You swipe, guess, double-tap and hold your thumb on the scanner.
- **Your scrollprint.** A fingerprint drawn from when you watched. Each ridge is two weeks.
- **Cards to share.** Four styles, any color, sized for stories.
- **All your stats.** Monthly charts, an hour-by-hour heatmap and top lists for people who want the numbers.
- **Privacy by design.** No accounts, analytics or ads. Direct messages are skipped.

<p align="center"><img src="docs/cards.webp" alt="Four share cards in different colors and styles: Print, Frame, Repeat and Close-up." /></p>

<p align="center"><sub>All pictures show the made-up demo data.</sub></p>

## Run it yourself

You need a current version of [Node.js](https://nodejs.org).

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
```

It’s TypeScript and Vite with no framework and no backend. The only other runtime dependencies are [fflate](https://github.com/101arrowz/fflate), which opens the .zip, and two fonts.

## How it works

| File | Job |
| --- | --- |
| `src/parse.ts` | Reads the `.zip` or `.json`. Finds sections by name at any depth, because TikTok renames and moves them. |
| `src/stats.ts` | Turns one year of data into the numbers. |
| `src/scenes.ts` | One entry per scene: colors, copy, visual, music mood and share card. A scene only appears when its data exists. |
| `src/details.ts`, `src/statspage.ts` | The “All your stats” page. |
| `src/print.ts` | Draws the scrollprint. |
| `src/card.ts` | Draws the 1080×1920 share cards. The site address on them is `SITE`. |
| `src/audio.ts` | The soundtrack, synthesized live. |
| `src/fx.ts` | Hearts, emoji, confetti and vibration. |
| `src/demo.ts` | The made-up export behind the demo. |

<details>
<summary><b>What’s estimated, and what’s missing</b></summary>

- **Watch time** comes from the gaps between videos, because the export has no durations. A video counts for 3 minutes at most, and a pause of more than 5 minutes ends a visit.
- **Thumb distance** assumes 8 cm per swipe.
- **Times** in the export are treated as UTC and shown in your own time zone.
- **Top creators** aren’t shown, because the export doesn’t say who made the videos you watched.

</details>

<details>
<summary><b>How the privacy promise is enforced</b></summary>

- The production build’s Content Security Policy sets `connect-src 'none'`, which blocks background connections from the page.
- The one outside frame allowed is TikTok’s own player. It loads only if you ask to see your most replayed video.
- If you host your own copy, update `privacy.html`. It describes this site’s hosting (Vercel, with Cloudflare for DNS) and names its owner.

</details>

## Made with AI

Scrollprint was designed and directed by [matepazy](https://matepazy.com). The code was written with Claude, an AI by Anthropic, and the commits it worked on list it as co-author.

**The site itself doesn’t use AI.** No AI reads your TikTok file. The numbers come from ordinary code, and the jokes were written in advance.

Working on the code with an AI assistant? Point it to [AGENTS.md](AGENTS.md).

## Contributing

Issues and pull requests are welcome. **Never attach or commit a real TikTok export**, because it contains private data. `user_data*.json`, `*.zip` and `exports/` are gitignored.

## License

Scrollprint is open source under [GPL-3.0](LICENSE): you can use, change and share it, and versions you distribute must stay open under the same license.

Scrollprint is an independent project and isn’t affiliated with TikTok.
