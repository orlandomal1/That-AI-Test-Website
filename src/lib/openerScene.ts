/**
 * The desktop opener: the That AI mark assembling from wires as the visitor scrolls, then held as a
 * finished object with three hotspots.
 *
 * Imported only from Opener.astro's island, and only when the pointer is fine, the viewport is at
 * least 900px wide and reduced motion is off. Nothing here runs on phones.
 *
 * Units: one scene unit is one arc radius (54 reference units, logo-geometry.ts). All geometry is
 * derived from logo-geometry.ts so the 3D mark cannot drift from the SVG one.
 *
 * Scroll progress p runs 0 → 1 across three equal steps:
 *   0   – 1/3  left curl  (human, white)
 *   1/3 – 2/3  right curl (system, cyan)
 *   2/3 – 1    the bridge: left dot gathers (first 5%), bar spreads left → right, right dot (last 5%)
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  WireframeGeometry,
  type Material,
} from 'three';
import {
  ARC_RADIUS,
  ARC_STROKE,
  BAR_HALF_LENGTH,
  BAR_STROKE,
  DOT_RADIUS,
  LOGO_COLOURS,
  SYMBOL_INK_SIZE,
} from './logo-geometry';
import { PALETTE } from './palette';
import { createEnvironment, createFinish, type FinishName, type MarkPart } from './markMaterials';
import { onFrame } from './frameLoop';

export type Density = 'coarse' | 'medium' | 'fine';
export type Layout = 'split' | 'full';

export interface OpenerConfig {
  finish: FinishName;
  density: Density;
  solidAtEnd: boolean;
  /** Cyan radial glow behind the mark and the halo on the travelling dot. Off by default: §9. */
  glow: boolean;
}

export interface OpenerElements {
  /** The 220vh track holding the sticky stage, inside an element carrying data-layout. Scroll
   * progress is measured against it. */
  section: HTMLElement;
  /** The sticky 100vh stage. The canvas fills it. */
  stage: HTMLElement;
  /** The box the mark occupies. The 3D mark is fitted to it exactly, as the SVG is. */
  slot: HTMLElement;
  /** The copy column. In the split layout the scatter stays right of its edge plus 24px. */
  copy: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Hotspot buttons, keyed by anchor: left-tip, centre, right-tip. */
  hotspots: Map<string, HTMLElement>;
  /** Called when p crosses a step boundary: 0 none, 1 left curl done, 2 right curl done, 3 all. */
  onStep(step: number): void;
  /** Called with p every frame it changes. */
  onProgress(p: number): void;
}

/** [radial, tubular] segments for the arcs; the bar and dots scale with them. */
const DENSITY: Record<Density, [number, number]> = {
  coarse: [6, 36],
  medium: [10, 64],
  fine: [16, 120],
};

const U = ARC_RADIUS;
const TUBE = ARC_STROKE / U / 2;
const BAR_RADIUS = BAR_STROKE / U / 2;
const BAR_END = BAR_HALF_LENGTH / U;
const DOT = DOT_RADIUS / U;

/** Each piece of a step takes this share of the step to arrive; stagger fills the rest. */
const ARRIVE = 0.32;
const STAGGER = 1 - ARRIVE; // 0.68
const DOT_GATHER = 0.05;
const LIT_DOT_PERIOD = 2; // seconds, left dot to right dot
const SOLID_FADE = 0.5; // seconds
/** Upper bound of a segment's scattered displacement, in scene units. */
const SPLIT_SCATTER = 3.0;
const FULL_SCATTER = 3.7;
/** Gap between the copy column's edge and the nearest scattered wire, CSS px. */
const COPY_CLEARANCE = 24;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

// ── Geometry ─────────────────────────────────────────────────────────────────

type Kind = 'leftArc' | 'rightArc' | 'bar' | 'leftDot' | 'rightDot';

/** Placement for each primitive: left arc −90° about z at x −1, right arc +90° at x +1, bar along x. */
function placement(kind: Kind) {
  const m = new Matrix4();
  switch (kind) {
    case 'leftArc':
      return m.makeRotationZ(-Math.PI / 2).setPosition(-1, 0, 0);
    case 'rightArc':
      return m.makeRotationZ(Math.PI / 2).setPosition(1, 0, 0);
    case 'bar':
      return m.makeRotationZ(Math.PI / 2);
    case 'leftDot':
      return m.makeTranslation(-BAR_END, 0, 0);
    case 'rightDot':
      return m.makeTranslation(BAR_END, 0, 0);
  }
}

/** The mark's primitives at a given density, with the tube radius optionally scaled (sleeves). */
function primitive(kind: Kind, [radial, tubular]: [number, number], tubeScale = 1) {
  const geometry =
    kind === 'leftArc' || kind === 'rightArc'
      ? new TorusGeometry(1, TUBE * tubeScale, radial, tubular, Math.PI)
      : kind === 'bar'
        ? new CylinderGeometry(
            BAR_RADIUS * tubeScale,
            BAR_RADIUS * tubeScale,
            BAR_END * 2,
            radial,
            Math.round(tubular / 2),
          )
        : new SphereGeometry(DOT * tubeScale, radial, Math.max(4, Math.round(radial * 0.8)));
  return geometry.applyMatrix4(placement(kind));
}

/**
 * Where along its step a segment sits, 0 → 1. Curls are ordered by angle from the top tip; the bar
 * by x from the left.
 */
function order(kind: Kind, c: Vector3) {
  switch (kind) {
    case 'leftArc': {
      // Centre (−1, 0). Top tip at +90°, sweeping clockwise through the origin to −90°.
      const theta = Math.atan2(c.y, c.x + 1);
      return clamp01((Math.PI / 2 - theta) / Math.PI);
    }
    case 'rightArc': {
      // Centre (+1, 0). Top tip at +90°, sweeping anticlockwise through the origin (180°) to 270°.
      let theta = Math.atan2(c.y, c.x - 1);
      if (theta < 0) theta += Math.PI * 2;
      return clamp01((theta - Math.PI / 2) / Math.PI);
    }
    case 'bar':
      return clamp01((c.x + BAR_END) / (BAR_END * 2));
    default:
      return 0;
  }
}

/** One step's worth of flying wires: a single LineSegments whose endpoints are rewritten per frame. */
class WirePiece {
  readonly lines: LineSegments;
  readonly material: LineBasicMaterial;
  private readonly count: number;
  // Per segment, xyz: final centre, final half-vector, scattered centre, scattered half-vector.
  private readonly c1: Float32Array;
  private readonly h1: Float32Array;
  private readonly c0: Float32Array;
  private readonly h0: Float32Array;
  /** Each segment's random displacement from its final centre; c0 = c1 + d, possibly mirrored. */
  private readonly d: Float32Array;
  /** Per segment, 0 to 1: how far past the edge a pushed start lands, so the edge feathers. */
  private readonly feather: Float32Array;
  /**
   * Screen-space left bound, as world x = boundK * (cameraZ - z) at depth z. -Infinity when off
   * (full layout). Keeps the scatter out of the copy column in the split layout.
   */
  private boundK = -Infinity;
  private cameraZ = 0;
  /** Per segment: start within the step, duration, drift phase. */
  private readonly start: Float32Array;
  private readonly dur: Float32Array;
  private readonly phase: Float32Array;
  private readonly position: BufferAttribute;
  private lastS = -1;

  constructor(kinds: Kind[], density: [number, number], colour: string, maxScatter: number) {
    const sources = kinds.map((kind) => {
      const solid = primitive(kind, density);
      const wire = new WireframeGeometry(solid);
      solid.dispose();
      return { kind, wire };
    });

    this.count = sources.reduce((n, s) => n + s.wire.getAttribute('position').count / 2, 0);
    const n = this.count;
    this.c1 = new Float32Array(n * 3);
    this.h1 = new Float32Array(n * 3);
    this.c0 = new Float32Array(n * 3);
    this.h0 = new Float32Array(n * 3);
    this.d = new Float32Array(n * 3);
    this.feather = Float32Array.from({ length: n }, () => Math.random());
    this.start = new Float32Array(n);
    this.dur = new Float32Array(n);
    this.phase = new Float32Array(n);

    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const half = new Vector3();
    const dir = new Vector3();
    const q = new Quaternion();
    let i = 0;

    for (const { kind, wire } of sources) {
      const pos = wire.getAttribute('position');
      for (let v = 0; v < pos.count; v += 2, i++) {
        a.fromBufferAttribute(pos, v);
        b.fromBufferAttribute(pos, v + 1);
        c.addVectors(a, b).multiplyScalar(0.5);
        half.subVectors(b, a).multiplyScalar(0.5);
        c.toArray(this.c1, i * 3);
        half.toArray(this.h1, i * 3);

        // Scattered start: centre displaced 1.3 to maxScatter units in a random direction...
        dir.randomDirection().multiplyScalar(1.3 + Math.random() * (maxScatter - 1.3));
        dir.toArray(this.d, i * 3);
        c.add(dir).toArray(this.c0, i * 3);
        // ...and the segment itself randomly rotated and stretched up to 3x.
        q.random();
        half.applyQuaternion(q).multiplyScalar(1 + Math.random() * 2).toArray(this.h0, i * 3);

        if (kind === 'leftDot') {
          this.start[i] = 0;
          this.dur[i] = DOT_GATHER;
        } else if (kind === 'rightDot') {
          this.start[i] = 1 - DOT_GATHER;
          this.dur[i] = DOT_GATHER;
        } else {
          a.addVectors(a, b).multiplyScalar(0.5);
          this.start[i] = order(kind, a) * STAGGER;
          this.dur[i] = ARRIVE;
        }
        this.phase[i] = Math.random() * Math.PI * 2;
      }
      wire.dispose();
    }

    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array(n * 6), 3);
    this.position.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    this.material = new LineBasicMaterial({
      color: new Color(colour),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.lines = new LineSegments(geometry, this.material);
    this.lines.frustumCulled = false;
  }

  /**
   * Keep every start to the right of a screen-space edge. A start whose ends fall left of it has its
   * x displacement mirrored to the right; if that is still not enough it is pushed right. boundK is
   * the edge's offset from the view centre over the focal length in px, so at depth z the edge sits
   * at world x = boundK * (cameraZ - z). Pass -Infinity to turn the bound off.
   */
  setBound(boundK: number, cameraZ: number) {
    this.boundK = boundK;
    this.cameraZ = cameraZ;
    const { c0, c1, h0, d } = this;
    const edge = (z: number) => boundK * (cameraZ - z);
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      const z = c1[k + 2] + d[k + 2];
      const hz = h0[k + 2];
      const reach = Math.abs(h0[k]);
      // The ends' x must clear the edge at each end's depth.
      const need = Math.max(edge(z - hz), edge(z + hz)) + reach;
      let x = c1[k] + d[k];
      if (x < need) x = c1[k] + Math.abs(d[k]);
      if (x < need) x = need + this.feather[i] * 0.8;
      c0[k] = x;
      c0[k + 1] = c1[k + 1] + d[k + 1];
      c0[k + 2] = z;
    }
    this.lastS = -1;
  }

  /**
   * s is this piece's progress through its own step, 0 → 1. time drives the drift of waiting
   * segments. Returns false when nothing moved (settled and unchanged), so the caller can skip work.
   */
  update(s: number, time: number) {
    if (s >= 1 && this.lastS >= 1) return false;
    this.lastS = s;

    const out = this.position.array as Float32Array;
    const { c0, c1, h0, h1, start, dur, phase, boundK, cameraZ } = this;
    const bounded = boundK !== -Infinity;

    for (let i = 0; i < this.count; i++) {
      const t = clamp01((s - start[i]) / dur[i]);
      const e = easeOut(t);
      const k = i * 3;
      const wait = 1 - e;
      // A small drift while waiting, fading out as the segment arrives.
      const ph = phase[i];
      const dx = Math.sin(time * 0.5 + ph) * 0.05 * wait;
      const dy = Math.cos(time * 0.43 + ph * 1.3) * 0.05 * wait;
      const dz = Math.sin(time * 0.37 + ph * 0.7) * 0.05 * wait;

      const cx = c0[k] + dx + (c1[k] - c0[k] - dx) * e;
      const cy = c0[k + 1] + dy + (c1[k + 1] - c0[k + 1] - dy) * e;
      const cz = c0[k + 2] + dz + (c1[k + 2] - c0[k + 2] - dz) * e;

      // Interpolate direction and length separately so rotated segments do not collapse mid-flight.
      let hx = h0[k] + (h1[k] - h0[k]) * e;
      let hy = h0[k + 1] + (h1[k + 1] - h0[k + 1]) * e;
      let hz = h0[k + 2] + (h1[k + 2] - h0[k + 2]) * e;
      const len0 = Math.hypot(h0[k], h0[k + 1], h0[k + 2]);
      const len1 = Math.hypot(h1[k], h1[k + 1], h1[k + 2]);
      const len = Math.hypot(hx, hy, hz);
      if (len > 1e-6) {
        const scale = (len0 + (len1 - len0) * e) / len;
        hx *= scale;
        hy *= scale;
        hz *= scale;
      }

      const o = i * 6;
      out[o] = cx - hx;
      out[o + 1] = cy - hy;
      out[o + 2] = cz - hz;
      out[o + 3] = cx + hx;
      out[o + 4] = cy + hy;
      out[o + 5] = cz + hz;
      // In flight the ends are not a straight line between two bounded points, so hold the edge.
      if (bounded) {
        const minA = boundK * (cameraZ - out[o + 2]);
        const minB = boundK * (cameraZ - out[o + 5]);
        if (out[o] < minA) out[o] = minA;
        if (out[o + 3] < minB) out[o + 3] = minB;
      }
    }
    this.position.needsUpdate = true;
    this.material.opacity = 0.55 + 0.4 * s;
    return true;
  }

  dispose() {
    this.lines.geometry.dispose();
    this.material.dispose();
  }
}

// ── The solid mark ──────────────────────────────────────────────────────────

function buildSolidMark(finishName: FinishName) {
  const finish = createFinish(finishName);
  const group = new Group();
  const solidDensity: [number, number] = [20, 96];
  const materials = new Set<Material>();

  const add = (kind: Kind, part: MarkPart) => {
    const material = finish.material(part);
    materials.add(material);
    const mesh = new Mesh(primitive(kind, solidDensity), material);
    group.add(mesh);
    for (const extra of finish.extras?.(part, (k) => primitive(kind, solidDensity, k)) ?? []) {
      if (extra instanceof Mesh) materials.add(extra.material as Material);
      group.add(extra);
    }
  };

  add('leftArc', 'human');
  add('rightArc', 'system');
  add('bar', 'system');
  add('leftDot', 'system');
  add('rightDot', 'system');

  // Round caps on the arcs (§2.2: stroke 8, round caps).
  for (const [x, y, part] of [
    [-1, 1, 'human'],
    [-1, -1, 'human'],
    [1, 1, 'system'],
    [1, -1, 'system'],
  ] as const) {
    const cap = new Mesh(new SphereGeometry(TUBE, 16, 12), finish.material(part));
    cap.position.set(x, y, 0);
    group.add(cap);
  }

  const setOpacity = (amount: number) => {
    for (const m of materials) m.opacity = amount * ((m.userData.peakOpacity as number) ?? 1);
  };

  return { group, finish, setOpacity };
}

// ── Mount ─────────────────────────────────────────────────────────────────────

const ANCHORS: Record<string, Vector3> = {
  'left-tip': new Vector3(-1, 1, 0),
  centre: new Vector3(0, 0, 0),
  'right-tip': new Vector3(1, 1, 0),
};

const FOV = 32;
/** The mark's ink extent in scene units: 116 / 54. */
const INK = SYMBOL_INK_SIZE / U;

export function mountOpener(el: OpenerElements, config: OpenerConfig) {
  const renderer = new WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(PALETTE.surface, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  const mark = new Group();
  scene.add(mark);

  const density = DENSITY[config.density];
  // Read once at mount.
  const split = el.section.closest<HTMLElement>('[data-layout]')?.dataset.layout !== 'full';
  const maxScatter = split ? SPLIT_SCATTER : FULL_SCATTER;
  const pieces = [
    new WirePiece(['leftArc'], density, LOGO_COLOURS.human, maxScatter),
    new WirePiece(['rightArc'], density, LOGO_COLOURS.system, maxScatter),
    new WirePiece(['leftDot', 'bar', 'rightDot'], density, LOGO_COLOURS.bridge, maxScatter),
  ];
  for (const piece of pieces) mark.add(piece.lines);

  // The lit dot that travels the finished bar.
  const litDot = new Group();
  const litCore = new Mesh(
    new SphereGeometry(0.07, 16, 12),
    new MeshBasicMaterial({ color: new Color(LOGO_COLOURS.human), transparent: true }),
  );
  litDot.add(litCore);
  if (config.glow) {
    litDot.add(
      new Mesh(
        new SphereGeometry(0.16, 16, 12),
        new MeshBasicMaterial({
          color: new Color(LOGO_COLOURS.bridge),
          transparent: true,
          opacity: 0.28,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
  }
  litDot.position.z = 0.08;
  litDot.visible = false;
  mark.add(litDot);

  // Solid mark: built lazily the first time p reaches 1, so its cost never lands on load.
  let solid: ReturnType<typeof buildSolidMark> | null = null;
  let solidAmount = 0;
  const ensureSolid = () => {
    if (solid || !config.solidAtEnd) return;
    solid = buildSolidMark(config.finish);
    if (solid.finish.usesEnvironment) scene.environment = createEnvironment(renderer);
    scene.add(new HemisphereLight(PALETTE.ink, PALETTE.surface, 0.6));
    const key = new DirectionalLight(PALETTE.ink, 1.6);
    key.position.set(2, 3, 4);
    scene.add(key);
    mark.add(solid.group);
    solid.setOpacity(0);
  };

  // ── Layout: fit the mark to the slot, exactly where the SVG would sit ──
  let stageW = 0;
  let stageH = 0;
  let stickyTop = 0;
  let slotCx = 0;
  let slotCy = 0;

  function layout() {
    const stageRect = el.stage.getBoundingClientRect();
    const slotRect = el.slot.getBoundingClientRect();
    stageW = stageRect.width;
    stageH = stageRect.height;
    stickyTop = parseFloat(getComputedStyle(el.stage).top) || 0;
    slotCx = slotRect.left - stageRect.left + slotRect.width / 2;
    slotCy = slotRect.top - stageRect.top + slotRect.height / 2;
    // Centre for the optional CSS glow behind the mark.
    el.stage.style.setProperty('--glow-x', `${slotCx}px`);
    el.stage.style.setProperty('--glow-y', `${slotCy}px`);

    renderer.setSize(stageW, stageH, false);
    camera.aspect = stageW / stageH;

    // Distance at which INK scene units span the slot's height in px.
    const visibleHeight = (INK * stageH) / slotRect.height;
    camera.position.set(0, 0, visibleHeight / (2 * Math.tan((FOV * Math.PI) / 360)));
    camera.lookAt(0, 0, 0);
    // Shift the view so the origin lands on the slot's centre rather than the stage's.
    camera.setViewOffset(stageW, stageH, stageW / 2 - slotCx, stageH / 2 - slotCy, stageW, stageH);
    camera.updateProjectionMatrix();

    // Split: no wire left of the copy column's edge plus 24px, at any depth or scroll position.
    let boundK = -Infinity;
    if (split) {
      const copyRect = el.copy.getBoundingClientRect();
      // +2px so a line's anti-aliasing stays on the right side of the edge too.
      const edge = copyRect.right - stageRect.left + COPY_CLEARANCE + 2;
      const focalPx = stageH / 2 / Math.tan((FOV * Math.PI) / 360);
      boundK = (edge - slotCx) / focalPx;
    }
    for (const piece of pieces) piece.setBound(boundK, camera.position.z);
    dirty = true;
  }

  // ── Scroll progress ──
  function progress() {
    // The stage sticks at its CSS `top` (below the header), so progress starts there, not at 0.
    const rect = el.section.getBoundingClientRect();
    const travel = rect.height - el.stage.getBoundingClientRect().height;
    return travel > 0 ? clamp01((stickyTop - rect.top) / travel) : 1;
  }

  const projected = new Vector3();
  function placeHotspots(show: boolean) {
    for (const [anchor, button] of el.hotspots) {
      if (!show) continue;
      projected.copy(ANCHORS[anchor]).project(camera);
      const x = (projected.x * 0.5 + 0.5) * stageW;
      const y = (-projected.y * 0.5 + 0.5) * stageH;
      button.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  // ── Frames from the page's one loop (frameLoop.ts), only while the section is on screen ──
  let stopFrames: (() => void) | null = null;
  let lastP = -1;
  let lastStep = -1;
  let lastTime = 0;
  let dirty = true;

  const frame = (now: number) => {
    const time = now / 1000;
    const dt = lastTime ? Math.min(time - lastTime, 0.05) : 0;
    lastTime = time;

    const p = progress();
    let changed = dirty;
    dirty = false;

    // Drift keeps moving while anything is unsettled, so update every frame until p hits 1.
    pieces.forEach((piece, k) => {
      const s = clamp01((p - k / 3) * 3);
      if (piece.update(s, time)) changed = true;
    });

    // A little short of 1: sub-pixel rounding and the header border can stop p at ~0.999.
    const done = p >= 0.995;
    const step = done ? 3 : Math.floor(p * 3 + 1e-6);
    if (step !== lastStep) {
      lastStep = step;
      el.onStep(step);
    }
    if (p !== lastP) {
      lastP = p;
      el.onProgress(p);
    }

    if (done) ensureSolid();

    // Solid finish fades in over ~0.5 s at p = 1, and back out if the visitor scrolls up.
    if (solid) {
      const target = done ? 1 : 0;
      if (solidAmount !== target) {
        solidAmount = target > solidAmount
          ? Math.min(1, solidAmount + dt / SOLID_FADE)
          : Math.max(0, solidAmount - dt / SOLID_FADE);
        solid.setOpacity(solidAmount);
        solid.group.visible = solidAmount > 0;
        for (const piece of pieces) piece.material.opacity = 0.95 - 0.85 * solidAmount;
        changed = true;
      }
    }

    litDot.visible = done;
    if (done) {
      const phase = (time % LIT_DOT_PERIOD) / LIT_DOT_PERIOD;
      litDot.position.x = -BAR_END + phase * BAR_END * 2;
      // Fade at each end so the dot appears out of the left dot and sinks into the right.
      (litCore.material as MeshBasicMaterial).opacity = Math.min(1, phase * 8, (1 - phase) * 8);
      changed = true;
    }

    placeHotspots(done);
    if (changed) renderer.render(scene, camera);
  };

  const io = new IntersectionObserver(([entry]) => {
    stopFrames?.();
    stopFrames = null;
    lastTime = 0;
    if (entry.isIntersecting) stopFrames = onFrame(frame);
  });

  const resize = new ResizeObserver(layout);
  layout();
  resize.observe(el.stage);
  resize.observe(el.slot);
  io.observe(el.section);

  return () => {
    io.disconnect();
    resize.disconnect();
    stopFrames?.();
    for (const piece of pieces) piece.dispose();
    solid?.finish.dispose();
    renderer.dispose();
  };
}
