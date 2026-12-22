# Image library (Prompt D), checks, 22 Dec 2026

Run against `npm run preview` (localhost:3001, uncompressed `dist/`).

## Keyboard-only walk, /work/image-library at 1280px

1. The folder: Tab from the top of the page reaches "The folder" in 7 presses; Space shows the
   folder list and the status line "796 folders · 12,011 files · Dropbox, then SharePoint · the
   only way in was to know the folder".
2. The library: Tab to "The library", Enter; Tab into the search box, type "hero shot of the
   terrace", Enter: "2 strong · 3 fair · 0 weak". Tab to the chip "snow on the courts", Enter:
   "Nothing strong here. · 13 fair · 3 weak".
3. What the system saw: the next Tab lands on the first ranked card (keyboard order follows the
   ranking). Enter opens the drawer and focuses it; Tab reaches Close, then Replay; Escape closes
   it and focus returns to the card. Tab then carries on to the remaining cards and the CTA.

Also checked: Escape from inside the drawer, one card at a time with Prev / Next at 375px, reduced
motion (drawer opens fully drawn and typed, no Replay, no running animations), no horizontal
scroll at 375 / 1280, no console errors, no network requests from the demo.

## Lighthouse, /work/image-library

| Form | Performance | Accessibility | SEO | LCP | CLS | TBT | Bytes |
|---|---|---|---|---|---|---|---|
| Mobile | 97 | 100 | 100 | 2.3 s | 0 | 0 ms | 212 KiB |
| Desktop | 100 | 100 | 100 | 0.5 s | 0 | 0 ms | 212 KiB |

The first run scored accessibility 96: the "Try" label and the quote slot's text, in the new
`--ink-faint` token at 0.4 white, measured 3.8:1. Raised to 0.5 white: 4.7:1 on `--surface-2`,
the lightest ground it sits on, and higher on the others. Then 100.

LCP element: the first paragraph of the section.

## Size

The section's own weight: markup 3.7 KiB, inlined JSON 43.4 KiB, demo script 14.9 KiB,
stylesheet 20.9 KiB. 82.9 KiB uncompressed, 16.9 KiB gzipped (budget: under 200 KB).

## Em dashes

None in any new file and none in any added line. The leak test passes both ways.
