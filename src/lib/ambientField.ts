/**
 * The site-wide ambient field: a faint grid of lanes with points travelling along them, on one fixed
 * full-viewport layer behind every page (src/components/AmbientField.astro). Ordered, not drifting:
 * the points move like work moving through a system, and sometimes turn at a crossing.
 *
 * Two canvases: the lanes are drawn once onto `lanes`, the points every frame onto `points`, so
 * trails can fade the points layer without darkening the grid.
 *
 * Frames come from the page's one loop (src/lib/frameLoop.ts), which runs only while the tab is
 * visible. Phones and prefers-reduced-motion get one still frame (watchMotion), and the field
 * follows a change to either while the page is open.
 *
 * Colours are read from the CSS tokens at mount, never written here.
 */

import { onFrame } from './frameLoop';
import { cappedDpr, watchMotion } from './figureRuntime';

export interface FieldOptions {
  /** Number of travelling points. */
  nodes: number;
  /** Travel speed in CSS px per second. */
  speed: number;
  /** Leave a short fading trail behind each point. */
  trails: boolean;
}

interface Point {
  /** 'h' runs along a horizontal lane (y fixed), 'v' along a vertical one (x fixed). */
  axis: 'h' | 'v';
  /** Index of the lane it is on. */
  lane: number;
  /** Position along the lane, px. */
  at: number;
  dir: 1 | -1;
  radius: number;
  alpha: number;
  cyan: boolean;
}

const LANE_ALPHA = 0.055;
const TURN_CHANCE = 0.3;

export function mountField(lanes: HTMLCanvasElement, points: HTMLCanvasElement, opts: FieldOptions) {
  const lanesCtx = lanes.getContext('2d');
  const ctx = points.getContext('2d');
  if (!lanesCtx || !ctx) return () => {};

  const styles = getComputedStyle(lanes);
  const inkColour = styles.getPropertyValue('--ink').trim();
  const accentColour = styles.getPropertyValue('--accent').trim();

  let w = 0;
  let h = 0;
  let xs: number[] = []; // x of each vertical lane
  let ys: number[] = []; // y of each horizontal lane
  let dots: Point[] = [];

  const rand = (min: number, max: number) => min + Math.random() * (max - min);

  function layout() {
    const dpr = cappedDpr(2);
    w = lanes.clientWidth;
    h = lanes.clientHeight;
    for (const canvas of [lanes, points]) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    lanesCtx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Horizontal lanes about every W/7 px, vertical lanes about every H/4.5 px, centred in the box.
    const spread = (length: number, step: number) => {
      const count = Math.max(1, Math.floor(length / step));
      const offset = (length - (count - 1) * step) / 2;
      return Array.from({ length: count }, (_, i) => Math.round(offset + i * step) + 0.5);
    };
    ys = spread(h, w / 7);
    xs = spread(w, h / 4.5);

    lanesCtx!.clearRect(0, 0, w, h);
    lanesCtx!.globalAlpha = LANE_ALPHA;
    lanesCtx!.strokeStyle = inkColour;
    lanesCtx!.lineWidth = 1;
    lanesCtx!.beginPath();
    for (const y of ys) lanesCtx!.moveTo(0, y), lanesCtx!.lineTo(w, y);
    for (const x of xs) lanesCtx!.moveTo(x, 0), lanesCtx!.lineTo(x, h);
    lanesCtx!.stroke();

    dots = Array.from({ length: opts.nodes }, (_, i) => {
      const axis = Math.random() < 0.5 ? 'h' : 'v';
      return {
        axis,
        lane: Math.floor(Math.random() * (axis === 'h' ? ys.length : xs.length)),
        at: Math.random() * (axis === 'h' ? w : h),
        dir: Math.random() < 0.5 ? 1 : -1,
        radius: rand(1.6, 2.5),
        alpha: rand(0.3, 0.45),
        cyan: i % 5 === 4,
      } satisfies Point;
    });
  }

  /** Lane positions a point on this axis will cross. */
  const crossings = (p: Point) => (p.axis === 'h' ? xs : ys);

  function step(dt: number) {
    for (const p of dots) {
      const from = p.at;
      const to = from + p.dir * opts.speed * dt;
      const length = p.axis === 'h' ? w : h;

      // Did we pass a crossing this frame? If so, sometimes turn onto it.
      const crossed = crossings(p).findIndex((c) => (c - from) * (c - to) <= 0 && c !== from);
      if (crossed !== -1 && Math.random() < TURN_CHANCE) {
        const fixed = p.axis === 'h' ? ys[p.lane] : xs[p.lane];
        p.axis = p.axis === 'h' ? 'v' : 'h';
        p.lane = crossed;
        p.at = fixed;
        p.dir = Math.random() < 0.5 ? 1 : -1;
        continue;
      }

      p.at = to;
      // Off the edge: re-enter from the other side of the same lane.
      if (p.at < -4) p.at = length + 4;
      else if (p.at > length + 4) p.at = -4;
    }
  }

  function draw() {
    if (opts.trails) {
      ctx!.globalCompositeOperation = 'destination-out';
      ctx!.globalAlpha = 0.14;
      ctx!.fillRect(0, 0, w, h);
      ctx!.globalCompositeOperation = 'source-over';
    } else {
      ctx!.clearRect(0, 0, w, h);
    }
    for (const p of dots) {
      const x = p.axis === 'h' ? p.at : xs[p.lane];
      const y = p.axis === 'h' ? ys[p.lane] : p.at;
      ctx!.globalAlpha = p.alpha;
      ctx!.fillStyle = p.cyan ? accentColour : inkColour;
      ctx!.beginPath();
      ctx!.arc(x, y, p.radius, 0, Math.PI * 2);
      ctx!.fill();
    }
  }

  layout();
  draw();

  let last = 0;
  let stop: (() => void) | null = null;

  const frame = (now: number) => {
    // Clamp dt so a tab returning from the background does not teleport the points.
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    step(dt);
    draw();
  };

  watchMotion((still) => {
    stop?.();
    stop = null;
    last = 0;
    if (!still) stop = onFrame(frame);
  });

  // The layer is 100lvh tall, so a phone's browser bar showing or hiding does not resize it; only
  // a real change of size lays the field out again.
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (lanes.clientWidth === w && lanes.clientHeight === h) return;
      layout();
      draw();
    }, 150);
  });
}
