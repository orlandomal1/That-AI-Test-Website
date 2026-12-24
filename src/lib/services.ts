/**
 * The eight services, resolved for rendering: client tokens through the approval config, numbers
 * through the figures list. Source: src/data/services.json. Used by the homepage services fan and
 * the /services page, so both always say the same thing.
 */
import data from '../data/services.json';
import { assertPublicSafe, clientTokens, interpolate } from './approvals';
import { fillFigures } from './figures';

export type FigureName =
  | 'DashboardFlow'
  | 'RunLog'
  | 'OneOutput'
  | 'AppMockups'
  | 'Blueprint'
  | 'GeoScan'
  | 'SocialFlow';
const FIGURES: readonly string[] = [
  'DashboardFlow',
  'RunLog',
  'OneOutput',
  'AppMockups',
  'Blueprint',
  'GeoScan',
  'SocialFlow',
];

export interface Service {
  id: string;
  name: string;
  tag: string | null;
  sentence: string;
  expanded: string[];
  bullets: { lead: string; rest: string }[];
  /** "You're a fit if" lines, for /services. */
  fit: string[];
  figure: FigureName | null;
  /** A paragraph set beside the figure on /services (the site audit card blurb, Bespoke apps). */
  figureNote: string | null;
  href: string;
  /** The case study this service links to, when it has one. */
  caseHref: string | null;
}

const resolveText = (text: string, where: string): string => {
  const out = fillFigures(interpolate(text, clientTokens), where);
  assertPublicSafe(out, where);
  return out;
};

export const services: Service[] = data.services.map((s) => {
  const where = `src/data/services.json (${s.id})`;
  if (s.figure !== null && !FIGURES.includes(s.figure)) {
    throw new Error(`[services] Unknown figure "${s.figure}" in ${where}.`);
  }
  const r = (t: string) => resolveText(t, where);
  return {
    id: s.id,
    name: r(s.name),
    tag: s.tag,
    sentence: r(s.sentence),
    expanded: s.expanded.map(r),
    // "Lead: rest" becomes a bold lead and the rest.
    bullets: s.bullets.map((b) => {
      const text = r(b);
      const at = text.indexOf(':');
      return at > 0 ? { lead: text.slice(0, at + 1), rest: text.slice(at + 1) } : { lead: '', rest: text };
    }),
    fit: s.fit.map(r),
    figure: s.figure as FigureName | null,
    figureNote: 'figureNote' in s && typeof s.figureNote === 'string' ? r(s.figureNote) : null,
    href: s.href,
    caseHref: s.href.startsWith('/work/') ? s.href : null,
  };
});
