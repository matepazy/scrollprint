# Notes for AI coding assistants

Scrollprint is a static site that turns a TikTok data export into a yearly wrapped, entirely in the browser. See `README.md` for what each file does.

## Commands

- `npm run dev`: dev server on port 5173, without the Content Security Policy
- `npm test`: unit tests
- `npm run build`: type check and production build. Check it with `npm run preview`, because the policy only applies to built pages.

## Rules that must hold

- **Nothing from the export leaves the browser.** Don't add a backend, analytics, trackers, remote fonts or scripts, and don't loosen the policy in `vite.config.ts`.
- **Don't send export data to an AI service.** The site and `README.md` promise that no AI reads it.
- **Never commit or paste a real export.** Use `src/demo.ts` or small made-up objects in tests.
- **Direct messages stay unread.** A test in `src/data.test.ts` covers this.
- **Escape everything from the export.** Use `esc()`, or `typed()` for words the person wrote, so that "Hide my words" also works.
- **Label estimates as estimates.** The export has no watch durations.
- **Keep the promises true.** If data handling, hosting or outside requests change, update `privacy.html`, `public/llms.txt` and `README.md` in the same change.

## Conventions

- Plain TypeScript and CSS, no framework. Ask before adding a dependency.
- A scene is one entry in `src/scenes.ts` and only appears when its data exists.
- Design for phones first: check 320 and 390 px widths, landscape and `prefers-reduced-motion`.
- The interface uses short, plain American English.
