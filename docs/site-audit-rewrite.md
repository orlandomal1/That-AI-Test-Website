# Site audit rewrite (Part 5): every hit, and what happens to it

The Site Audit App is Pure Padel's voice-first audit app: area managers walk a club and talk, and
the app fills the checklist, drafts the email and files it on SharePoint. It is not a website audit.

Grep of `src/`, `public/`, `CLAUDE.md`, `README.md`, `docs/`, `design/` and `scripts/` for
`site audit`, `website audit`, `audit`, `findings`, `six taps`, `produced from a URL` and
`audit_findings` (case-insensitive), 24 Dec 2026. Line numbers are as of commit 5521d47.

## Wrong: about the Site Audit App, rewritten

| File | Line | Hit | Step |
| --- | --- | --- | --- |
| src/content/work-cards.yaml | 22 | "Links to the padel case study until the audit has a page of its own." | 2 |
| src/content/work-cards.yaml | 23-29 | purepadel-site-audit card: website-reading description, href /work/purepadel | 2 |
| src/site.config.ts | 20 | `'audit_findings_purepadel'` in ApprovalKey | 2 |
| src/site.config.ts | 104-109 | `audit_findings_purepadel` approval entry ("Site audit card in AppMockups: the findings...") | 2 |
| src/site.config.ts | 129 | `'audit_findings_count'` in FigureKey | 2 |
| src/site.config.ts | 222-226 | `audit_findings_count` figure ("N findings", value 4) | 2 |
| src/data/audit.json | 1-15 | the website-audit card data: "site audit", "booking takes six taps from the home screen", the other three findings, "before the rebuild starts" | 3 |
| src/components/AppMockups.astro | 10-14, 18, 35-53, 79-117, 249-379 | the site-audit card: header comment, findings count, ring, findings list, styles | 3 |
| src/styles/tokens.css | 98 | `--surface-device` comment "ground of the mockup phone, audit card and run log" | 3 |
| src/styles/tokens.css | 109 | `--panel-max` comment "520px: audit card max width" | 3 |
| src/site.config.ts | 114 | figures comment lists AppMockups (stays, comment unchanged) | 3 |
| src/data/services.json | 61 | Bespoke apps: "It starts with a site audit and a clickable prototype..." | 5 |

`six taps` and `produced from a URL` appear nowhere in the repo as of 5521d47: the six taps
finding lives only in src/data/audit.json (above), and "produced from a URL" was not found.
Both become forbidden terms in step 6 so neither can come back.

## Not about the Site Audit App: left as they are

Each of these is a different thing that happens to use the word audit. None describes the site
audit as a website audit.

| File | Line | Hit | Why it stays |
| --- | --- | --- | --- |
| src/content/work/halcyon.yaml | 89 | "a full audit log of every action the system takes" | Halcyon's audit log, not the site audit |
| src/components/HowWeWork.astro | 16 | "A free audit of what you run" | the free first-call audit, a different service |
| src/components/ImageLibrary.astro | 177 | "Book the free audit" | the same free audit |
| src/data/hotspots.json | 8 | "How we work: the free audit" | the same free audit |
| design/image-library/section.fragment.html | 44 | "Book the free audit" | design source file, the same free audit |
| src/data/services.json | 107-121 | GEO audit service | GEO audit, a different service |
| src/components/GeoScan.astro | 3, 59 | GEO audit figure | GEO audit |
| src/pages/about.astro | 46 | "a GEO audit that shows how AI assistants describe your business" | GEO audit |
| src/pages/services.astro | 12 | "GEO audit and Social media agent" comment | GEO audit |
| src/styles/tokens.css | 118 | "GEO audit figure" token comment | GEO audit |
| design/figures/geo.html, geo.css, geo.js | 2-29 | GEO audit design files | GEO audit |
| src/lib/og.ts | 9, 72 | "a grep cannot audit", "the leak test can audit" | the verb, about the leak test |
| scripts/leak-test.mjs | 93, 104, 194 | "audit the manifest", "the OG audit" | the verb, about the leak test |
| scripts/leak-test-live.mjs | 4-118 | "audits what Vercel actually serves" | the verb (untracked file, not part of this branch) |
| README.md | 19, 54 | "Audits built dist/client/", "audited from a build manifest" | the verb, about the leak test |

## About page

src/pages/about.astro does not mention the site audit at all (its Pure Padel sentence lists the
loyalty app demo and the image library). Step 5 has nothing to rewrite there.

## What happened to each wrong hit

| Hit | Outcome | Commit |
| --- | --- | --- |
| work-cards.yaml site-audit card | description is one-liner A, href /work/site-audit | f818073 |
| audit_findings_purepadel key, audit_findings_count figure | removed with the card that read them | b6cbb58 |
| src/data/audit.json findings, "six taps" | replaced by the voice audit phone's data | b6cbb58 |
| AppMockups.astro site-audit card | replaced by AuditPhone.astro | b6cbb58 |
| tokens.css "audit card" comments, --panel-max | comment rewritten, token removed (only the card used it) | b6cbb58 |
| services.json Bespoke apps sentence | rewritten to the Part 5 sentence | 0176259 |
| "website audit", "produced from a URL" | forbidden terms; CLAUDE.md rule | bfa2bea |

## Lighthouse, /work/site-audit (24 Dec 2026)

Lighthouse 13.9.1 against the built `dist/client/` served by serve.mjs (uncompressed).

| Form | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT | Bytes |
|---|---|---|---|---|---|---|---|---|
| mobile | 100 | 100 | 100 | 100 | 1.1 s | 0 | 60 ms | 154 KiB |
| desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 | 0 ms | 154 KiB |

The first desktop run scored 95 for accessibility: the audit phone's unlit rows (ink-muted at 45%
opacity) were 2.0:1. They now use --ink-faint (4.5:1), and lighting is the colour step with the
tick and the answer fading in.
