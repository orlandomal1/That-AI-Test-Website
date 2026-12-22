# Lighthouse, homepage, 21 Dec 2026

Lighthouse 13.9.1, performance only, system Chrome headless, against the built `dist/` served by
`serve.mjs` on localhost:3001. Mobile is Lighthouse's default mobile emulation (throttled);
desktop is `--preset=desktop`.

| Run | Score | LCP | CLS | TBT | Transferred | Requests |
|---|---|---|---|---|---|---|
| mobile, `?layout=full` | 100 | 1.1 s | 0 | 0 ms | 150 KiB | 11 |
| mobile, `?layout=split` | 100 | 1.1 s | 0 | 0 ms | 150 KiB | 11 |
| desktop, `?layout=full` | 100 | 0.3 s | 0 | 0 ms | 659 KiB | 13 |
| desktop, `?layout=split` | 100 | 0.3 s | 0 | 0 ms | 659 KiB | 13 |

**three.js is absent from the mobile bundle.** The only script a phone loads is the opener island
(4 KiB). `openerScene.*.js`, the one chunk containing three.js (`WebGLRenderer`), loads only on
desktop, with `ambientField.*.js` (2 KiB).

`serve.mjs` does not compress, so the transferred figures are raw bytes. The three.js chunk is
507 KiB raw and about 129 KiB gzipped, which is closer to what Vercel serves.
