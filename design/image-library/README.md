# Image library section: the library in miniature

Files for the new section on thataiconsultancy.com (the Pure Padel Image Library case study). Drop the folder into the repo as `design/image-library/` and run `claude-code-prompt.md` in Claude Code.

| File | What it is |
| --- | --- |
| `section.html` | Standalone page: open it in a browser to review the section as built (copy, stat tiles, demo, closing line). 86 KB with the data inlined. |
| `section.fragment.html` | The section markup only, with the JSON inlined, for the Astro port. |
| `section.css` | The section's styles. Every rule is scoped under `.lib`. Fonts come from `--font-display`, `--font-body`, `--font-mono`. |
| `section.js` | The demo's behaviour. No dependencies, no API calls. Reads the photo set from `<script type="application/json" id="lib-data">` or, if the root has `data-src`, fetches that URL. |
| `library-demo.json` | The photo set: 26 placeholder photos in the library's own result format. The one file to replace with approved photos. |
| `claude-code-prompt.md` | Prompt D: paste into Claude Code to port the section into the Astro site. |

## Swapping in approved photos

Replace `library-demo.json`. Keep the shape and the ids. For each photo, take the fields from the library (`get_image` returns every one of them) and set `demo.src` to the image URL; `demo.file`, `demo.folder` and `demo.caption` feed the folder view and the card caption; `demo.placeholder` is only used when there is no `src`.

## Data shape (per photo)

```
id, description, rights (cleared | unknown | internal only),
taken_date, taken_date_from ("exif"), taken_date_approximate (optional), duplicate_count,
width, height,
tags: { category: [values] }                       flat, human > locked > observed > file
tags_by_source: { locked, observed, human, file, computed: { crop_fit, duplicate_count } }
subject_box: { x, y, w, h }  (fractions of the frame; null when there is no clear subject)
focal_point: { x, y }
crop_boxes: { "9:16" | "4:5" | "3:4" | "1:1" | "16:9" | "3:2": { x, y, w, h, fits } }  (pixels)
crop_fits: [ratios whose crop keeps the whole subject box]
demo: { file, folder, caption, placeholder: { from, to }, src (optional) }
```

Top level: `note`, `vocabulary` (the 26 tag categories), `synonyms` (tag value to the words people type for it), `photos`.

## Scoring in the demo

A query word that names a tag value, or is one of its synonyms, earns 3 points; a word of a multi-word value earns 2; a word found in the description earns 1; at most 3 per word. Strength is the share of the possible points: strong from 0.75, fair from 0.45, weak above zero. "snow on the courts" is the suggestion that shows the "Nothing strong here" line. Simplified on purpose; the real library ranks with embeddings, tag boosts, synonyms and a reranker.

## Checks already run

Playwright at 1280 and 390 px, and with reduced motion: scoring for the five suggestions, keyboard walk (Tab order, Escape closes and returns focus), one card at a time on phones, no horizontal scroll, no console errors. No em dashes in any file (the build fails if one appears).
