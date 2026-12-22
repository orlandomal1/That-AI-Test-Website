/**
 * GeoScan (Fig 15) markup, shared by the server (the finished scan, for no-JS, reduced motion and
 * phones) and the browser (the scan played question by question). Ported from
 * design/figures/geo.js: the strings each function returns are the design's, so the two renderings
 * cannot drift apart. Data: src/data/geo-demo.json.
 */

export interface GeoAnswer {
  /** Position the business is named at; 0 when it is not named. */
  m: number;
  /** How many businesses the answer names. */
  of?: number;
  src: string[];
  /** A fact the engine gets wrong, when it gets one wrong. */
  wrong?: string;
}

export interface GeoData {
  engines: { n: string; w: string }[];
  questions: { q: string; a: GeoAnswer[] }[];
  /** [part, score, maximum] */
  bars: [string, number, number][];
  league: [string, string][];
  you: number;
  own: string;
  /** Trusted HTML: a bold lead, then the fix. */
  fixes: string[];
  trend: [string, number | null][];
  final: number;
}

/** The agent's bands, lowest first: [from, to, name]. */
const BANDS: [number, number, string][] = [
  [0, 20, 'invisible'],
  [20, 40, 'marginal'],
  [40, 60, 'contested'],
  [60, 80, 'established'],
  [80, 100, 'dominant'],
];

const ORDINAL = ['', '1st', '2nd', '3rd'];

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const bandOf = (s: number): [number, number, string] =>
  BANDS.find(([, to]) => s < to) ?? BANDS[BANDS.length - 1];

/** "contested · 40 to 60" once the scan is done, "scanning" before. */
export function bandLabel(s: number, final: number): string {
  if (s < final) return 'scanning';
  const [from, to, name] = bandOf(s);
  return `${name} · ${from} to ${to}`;
}

/** "named 2nd of 5", "named 1st", or "not mentioned". */
export const namedText = (a: GeoAnswer): string =>
  a.m ? `named ${ORDINAL[a.m]}${a.of && a.of > 1 ? ` of ${a.of}` : ''}` : 'not mentioned';

export const barText = (b: [string, number, number], filled: boolean): string =>
  `${filled ? b[1] : 0} / ${b[2]}`;

export const questionsHTML = (d: GeoData, state: 'done' | 'idle'): string =>
  d.questions
    .map(
      (x, i) =>
        `<li${state === 'done' ? ' class="done"' : ''}><span class="n">q0${i + 1}</span><span>${esc(x.q)}</span></li>`,
    )
    .join('');

const engineHead = (e: { n: string; w: string }): string =>
  `<div class="eh"><span>${esc(e.n)}</span><small>${esc(e.w)}</small></div>`;

export function answerHTML(a: GeoAnswer, own: string): string {
  const named = `<b class="${a.m ? 'yes' : 'no'}">${namedText(a)}</b>`;
  const src = a.src.map((s) => `<span${s === own ? ' class="own"' : ''}>${esc(s)}</span>`).join('');
  return (
    `<div class="ans">${named}${a.m ? ' in the answer' : ' · four others named'}</div>` +
    `<div class="src">${src}</div>` +
    (a.wrong ? `<div class="wrong">${esc(a.wrong)}</div>` : '')
  );
}

/** One engine card's contents: waiting / thinking with a cursor, or its answer. */
export const engineInner = (d: GeoData, ei: number, a: GeoAnswer | 'waiting' | 'thinking'): string =>
  engineHead(d.engines[ei]) +
  (typeof a === 'string' ? `<div class="ans">${a}<span class="cur"></span></div>` : answerHTML(a, d.own));

/** The engine cards: waiting, or showing the last question's answers. */
export const enginesHTML = (d: GeoData, done: boolean): string =>
  d.engines
    .map((_, ei) => {
      const last = d.questions[d.questions.length - 1].a[ei];
      return `<div class="geng${done ? '' : ' wait'}">${engineInner(d, ei, done ? last : 'waiting')}</div>`;
    })
    .join('');

export const barsHTML = (d: GeoData, filled: boolean): string =>
  d.bars
    .map(
      (b) =>
        `<li><span>${esc(b[0])}</span><i style="--w:${filled ? b[1] / b[2] : 0}"></i><em>${barText(b, filled)}</em></li>`,
    )
    .join('');

export const leagueHTML = (d: GeoData): string =>
  d.league
    .map(
      (l, i) =>
        `<li${i === d.you ? ' class="you"' : ''}><span class="n">${i + 1}</span><span>${esc(l[0])}</span><em>${esc(l[1])}</em></li>`,
    )
    .join('');

export const fixesHTML = (d: GeoData): string => d.fixes.map((f) => `<li>${f}</li>`).join('');

/** The rescans. The bar at the final score is lit once the scan is done. */
export const trendHTML = (d: GeoData, done: boolean): string =>
  d.trend
    .map(([label, v]) => {
      const cls = v == null ? 'next' : done && v === d.final ? 'on' : '';
      const bar = v == null ? '<i></i>' : `<i style="--h:${v / 100}"></i>`;
      return `<div class="${cls}"><span class="bar">${bar}</span><b>${v ?? 'next'}</b><span>${esc(label)}</span></div>`;
    })
    .join('');

/** Every string the figure shows that can hold a number, for assertShownNumbersRegistered. */
export function shownText(d: GeoData): string[] {
  return [
    ...d.engines.map((e) => e.w),
    ...d.questions.flatMap((x) => x.a.flatMap((a) => [namedText(a), a.wrong ?? ''])),
    ...d.bars.map((b) => barText(b, true)),
    ...d.league.map((l) => l[1]),
    ...d.fixes.map((f) => f.replace(/<[^>]+>/g, '')),
    ...d.trend.map(([, v]) => (v == null ? '' : String(v))),
    String(d.final),
    bandLabel(d.final, d.final),
  ];
}
