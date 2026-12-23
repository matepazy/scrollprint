import { defineConfig } from 'vite';

// Production pages may not open connections anywhere (connect-src 'none'), so an
// uploaded export cannot leave the browser. TikTok's player is the only allowed frame.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "connect-src 'none'",
  'frame-src https://www.tiktok.com',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig({
  build: { modulePreload: { polyfill: false }, rolldownOptions: { input: ['index.html', 'privacy.html'] } },
  worker: { format: 'es' },
  plugins: [
    {
      name: 'csp',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
      ],
    },
  ],
});
