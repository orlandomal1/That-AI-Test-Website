/**
 * SocialFlow (Fig 16) markup, shared by the server (the approved state, for no-JS, reduced motion
 * and phones) and the browser (the flow played once, then the matrix to tick). Ported from
 * design/figures/social.js. Data: src/data/social-demo.json.
 */

export interface Platform {
  n: string;
  ar: string;
  w: number;
  h: number;
  cap: string;
  body: string;
  meta: string;
}

export interface SocialData {
  note: string;
  link: string;
  platforms: Platform[];
  sites: string[];
  offer: number[];
  na: Record<string, string>;
  skip: number[];
  when: string;
}

/** A matrix cell, as "row-column". */
export type Cell = string;

/** Queue rows shown before "and N more". */
export const QUEUE_ROWS = 6;

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const bodyFor = (p: Platform, site: string): string => p.body.replace('{site}', site);

/** The cells the played flow ticks: the offer's sites, every connected platform but skip. */
export const offerCells = (d: SocialData): Cell[] =>
  d.offer.flatMap((r) =>
    d.platforms.flatMap((_, c) => (d.skip.includes(c) || d.na[`${r}-${c}`] ? [] : [`${r}-${c}`])),
  );

export const approveLabel = (n: number): string => `Approve ${n} post${n === 1 ? '' : 's'}`;

/** The draft cards. filled: every card lit, its text written for the first site. */
export const draftsHTML = (d: SocialData, filled: boolean): string =>
  d.platforms
    .map(
      (p) =>
        `<div class="sdraft${filled ? ' on' : ''}"><div class="ph"><span>${esc(p.n)}</span>` +
        `<i style="--w:${p.w};--h:${p.h}" title="${esc(p.ar)}"></i></div>` +
        `<div class="body">${filled ? esc(bodyFor(p, d.sites[0])) : ''}</div>` +
        `<div class="meta"><span>${esc(p.meta)}</span><b>${esc(p.cap)}</b></div></div>`,
    )
    .join('');

/** A column header's state from its connected cells: true, false or mixed. */
export function columnState(d: SocialData, c: number, ticked: Set<Cell>): 'true' | 'false' | 'mixed' {
  const cells = d.sites.map((_, r) => `${r}-${c}`).filter((k) => !d.na[k]);
  const on = cells.filter((k) => ticked.has(k)).length;
  return on === 0 ? 'false' : on === cells.length ? 'true' : 'mixed';
}

const short = (n: string): string => n.replace('Google Business Profile', 'GBP');

/** The matrix: rows are sites, columns platforms; greyed cells carry the reason. */
export function matrixHTML(d: SocialData, ticked: Set<Cell>): string {
  const head = d.platforms
    .map(
      (p, c) =>
        `<th scope="col"><div>${esc(short(p.n))}</div><button type="button" class="cell" data-col="${c}" ` +
        `role="checkbox" aria-checked="${columnState(d, c, ticked)}" aria-label="Every location on ${esc(p.n)}"></button></th>`,
    )
    .join('');
  const rows = d.sites
    .map(
      (s, r) =>
        `<tr><th scope="row">${esc(s)}</th>` +
        d.platforms
          .map((p, c) => {
            const k = `${r}-${c}`;
            return d.na[k]
              ? `<td class="na" title="${esc(d.na[k])}">${esc(d.na[k])}</td>`
              : `<td><button type="button" class="cell" data-r="${r}" data-c="${c}" role="checkbox" ` +
                  `aria-checked="${ticked.has(k)}" aria-label="${esc(s)} on ${esc(p.n)}"></button></td>`;
          })
          .join('') +
        '</tr>',
    )
    .join('');
  return `<thead><tr><th scope="col">Location</th>${head}</tr></thead><tbody>${rows}</tbody>`;
}

export const EMPTY_QUEUE = '<li class="empty">Nothing goes out without an approval.</li>';

/** The queue for these cells, first QUEUE_ROWS then "and N more". scheduled: shown and settled. */
export function queueHTML(d: SocialData, cells: Cell[], scheduled: boolean): string {
  const rows = cells.slice(0, QUEUE_ROWS).map((k) => {
    const [r, c] = k.split('-').map(Number);
    const s = d.sites[r];
    const p = d.platforms[c];
    const st = scheduled ? `<span class="st ok">scheduled · ${esc(d.when)}</span>` : '<span class="st">queued</span>';
    return (
      `<li${scheduled ? ' class="show"' : ''}><span>${esc(s)} · ${esc(p.n)}` +
      `<small>${esc(bodyFor(p, s).slice(0, 72))}…</small></span>${st}</li>`
    );
  });
  if (cells.length > QUEUE_ROWS) rows.push(`<li class="more show">and ${cells.length - QUEUE_ROWS} more, ${esc(d.when)}</li>`);
  return rows.join('') || EMPTY_QUEUE;
}

/** Every string the figure shows that can hold a number from the data. */
export const shownText = (d: SocialData): string[] => [
  d.note,
  d.when,
  ...d.platforms.flatMap((p) => [p.ar, p.cap, p.meta, ...d.sites.map((s) => bodyFor(p, s))]),
];
