/**
 * Browser-side helpers shared by the five service figures (DashboardFlow, RunLog, OneOutput,
 * AppMockups, Blueprint). Import only from client <script> blocks.
 *
 * Every figure follows the same three rules, and these helpers are how:
 *   - it runs only while on screen (watchVisibility),
 *   - it holds still under prefers-reduced-motion and on phones, where nothing moves but the scroll
 *     (Prompt C step 8), including a change while the page is open (watchMotion),
 *   - it takes its colours and sizes from tokens.css (cssVar, remVar), never from literals.
 */

/** Calls onChange(true) as el enters the viewport and onChange(false) as it leaves. */
export function watchVisibility(el: Element, onChange: (visible: boolean) => void): () => void {
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) onChange(entry.isIntersecting);
  });
  io.observe(el);
  return () => io.disconnect();
}

/**
 * Calls onChange(still) now and whenever it changes. still is true under prefers-reduced-motion and
 * on phones (under 640px): a figure then shows its resting state.
 */
export function watchMotion(onChange: (still: boolean) => void): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone = window.matchMedia('(max-width: 639px)');
  const report = () => onChange(reduced.matches || phone.matches);
  report();
  reduced.addEventListener('change', report);
  phone.addEventListener('change', report);
}

/** A custom property's computed value on el. Any var() inside it is already resolved. */
export const cssVar = (el: Element, name: string): string =>
  getComputedStyle(el).getPropertyValue(name).trim();

/** A rem-valued custom property (e.g. --fig-grid-step: 1.5rem) in CSS px. */
export function remVar(el: Element, name: string): number {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return parseFloat(cssVar(el, name)) * root;
}

/** Device pixel ratio, capped: past 2 the extra pixels cost more than they show. */
export const cappedDpr = (cap = 2): number => Math.min(window.devicePixelRatio || 1, cap);

/** Deterministic PRNG (mulberry32), so a "random" drawing is the same on every load. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cubic ease-in-out on [0, 1]. */
export const easeInOut = (x: number): number =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export interface Point {
  x: number;
  y: number;
}

/** Point at parameter t on the cubic bezier p0, c1, c2, p3. */
export function bezierAt(p0: Point, c1: Point, c2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * c1.x + c * c2.x + d * p3.x, y: a * p0.y + b * c1.y + c * c2.y + d * p3.y };
}
