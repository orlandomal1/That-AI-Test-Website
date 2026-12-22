# Lighthouse, Prompt C (22 Dec 2026)

Lighthouse 13.9.1, run against `npm run preview` (localhost:3001, uncompressed `dist/`).
Before = ab88d48 (opener full-bleed). After = 895a576 (Prompt C steps 1 to 8).

| Page | Form | Score | LCP | CLS | TBT | Bytes |
|---|---|---|---|---|---|---|
| Home | mobile, before | 99 | 2.0 s | 0 | 0 ms | 150 KiB |
| Home | mobile, after | 95 | 2.6 s | 0 | 0 ms | 239 KiB |
| Home | desktop, before | 99 | 0.9 s | 0 | 0 ms | 660 KiB |
| Home | desktop, after | 100 | 0.5 s | 0 | 0 ms | 748 KiB |
| Services | mobile, before | 100 | 1.7 s | 0 | 0 ms | 129 KiB |
| Services | mobile, after | 97 | 2.3 s | 0 | 0 ms | 197 KiB |
| Services | desktop, before | 100 | 0.4 s | 0 | 0 ms | 129 KiB |
| Services | desktop, after | 100 | 0.5 s | 0 | 0 ms | 197 KiB |

Notes:
- Mobile LCP element on the homepage is the opener copy paragraph, as before. The rise is
  render delay under simulated throttling: more CSS and nine small component scripts
  (about 20 KiB of JS in total) on the page.
- The byte increase is the new homepage sections (fan, how-we-work stack, close) and the
  figure components on both pages. Fonts remain the largest requests.
- Serving is uncompressed here; Vercel serves gzip/brotli, so production bytes are lower.
