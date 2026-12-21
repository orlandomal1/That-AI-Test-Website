/**
 * Finishes for the solid That AI mark, and the generated reflection environment they sit in.
 *
 * Only the desktop opener island imports this file, so three.js never reaches phones. One finish is
 * used site-wide; the others exist so a finish can be chosen by name without touching the scene.
 *
 * Colours come from palette.ts (the TS mirror of tokens.css). Every tint here is derived from those
 * six brand values, so no new colour enters the system. `npm run lint:tokens` holds that line.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  PMREMGenerator,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { PALETTE } from './palette';

export const FINISHES = [
  'matte',
  'brushed',
  'chrome',
  'frosted',
  'glass',
  'neon',
  'wireframe',
  'perforated',
  'carbon',
  'ink',
] as const;

export type FinishName = (typeof FINISHES)[number];

/** Left arc is the human side (white); everything else is the system side (cyan). §2.1. */
export type MarkPart = 'human' | 'system';

/** Rebuilds a part's geometry with its tube radius scaled — used for glow sleeves and outlines. */
export type GeometryAtScale = (tubeScale: number) => BufferGeometry;

export interface MarkFinish {
  material(part: MarkPart): Material;
  /** Extra meshes laid over a part, built from the same curve. Added as children of the part. */
  extras?(part: MarkPart, geometryAt: GeometryAtScale): Object3D[];
  /** Whether the finish reads scene.environment. Matte and the metals do; basic and toon do not. */
  usesEnvironment: boolean;
  dispose(): void;
}

const ink = () => new Color(PALETTE.ink);
const accent = () => new Color(PALETTE.accent);
const surface = () => new Color(PALETTE.surface);
/** Pale cyan for the neon system side: halfway from Bridge Cyan to Signal White. */
const paleAccent = () => accent().lerp(ink(), 0.5);

const partColour = (part: MarkPart) => (part === 'human' ? ink() : accent());

/** Every finish's materials start at opacity 0 so the scene can fade the solid mark in. */
const fadeable = { transparent: true, opacity: 0 } as const;

// ── Canvas textures ───────────────────────────────────────────────────────────

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Opaque field with round holes on a square grid. White keeps, black cuts (alphaTest 0.5). */
function dotGridAlpha() {
  const texture = canvasTexture(64, (ctx, s) => {
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = PALETTE.surface;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
  });
  // Along the tube, around the tube.
  texture.repeat.set(36, 3);
  return texture;
}

/** A 2×2 twill weave: two tows per tile, each shaded across its width so the weave reads in light. */
function carbonWeave() {
  const texture = canvasTexture(128, (ctx, s) => {
    const half = s / 2;
    const tow = (x: number, y: number, vertical: boolean) => {
      const g = vertical
        ? ctx.createLinearGradient(x, 0, x + half, 0)
        : ctx.createLinearGradient(0, y, 0, y + half);
      g.addColorStop(0, PALETTE.surface);
      g.addColorStop(0.5, PALETTE.surface2);
      g.addColorStop(1, PALETTE.surface);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, half, half);
    };
    tow(0, 0, false);
    tow(half, 0, true);
    tow(0, half, true);
    tow(half, half, false);
  });
  texture.repeat.set(48, 2);
  return texture;
}

/** Three hard bands for the toon ramp: shadow, mid, lit. */
function toonRamp() {
  const texture = new DataTexture(new Uint8Array([70, 160, 255]), 3, 1, RedFormat);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

// ── The factory ───────────────────────────────────────────────────────────────

/**
 * Returns the materials for a named finish. Materials are created once per part and reused, so a
 * part made of several meshes (the bar and its two dots) shares one material.
 */
export function createFinish(name: FinishName): MarkFinish {
  const owned: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(thing: T) => (owned.push(thing), thing);
  /** Memoises a per-part material maker, so each part's material is created once. */
  const once = (make: (part: MarkPart) => Material) => {
    const cache = new Map<MarkPart, Material>();
    return (part: MarkPart) => {
      let material = cache.get(part);
      if (!material) cache.set(part, (material = track(make(part))));
      return material;
    };
  };

  const base = { usesEnvironment: true, dispose: () => owned.forEach((o) => o.dispose()) };

  switch (name) {
    case 'matte':
      return {
        ...base,
        material: once(
          (part) =>
            new MeshStandardMaterial({
              ...fadeable,
              color: partColour(part),
              roughness: 0.95,
              metalness: 0,
              ...(part === 'system' && { emissive: accent(), emissiveIntensity: 0.42 }),
            }),
        ),
      };

    case 'brushed':
    case 'chrome': {
      const roughness = name === 'brushed' ? 0.4 : 0.06;
      const metalness = name === 'brushed' ? 0.9 : 1;
      return {
        ...base,
        material: once(
          (part) =>
            new MeshStandardMaterial({ ...fadeable, color: partColour(part), roughness, metalness }),
        ),
      };
    }

    case 'frosted':
    case 'glass': {
      const frosted = name === 'frosted';
      return {
        ...base,
        material: once(
          (part) =>
            new MeshPhysicalMaterial({
              ...fadeable,
              color: partColour(part),
              transmission: frosted ? 0.9 : 1,
              roughness: frosted ? 0.5 : 0.05,
              thickness: 0.1,
              ior: 1.45,
            }),
        ),
      };
    }

    case 'neon': {
      const neonColour = (part: MarkPart) => (part === 'human' ? ink() : paleAccent());
      const glow = once((part) => {
        const material = new MeshBasicMaterial({
          color: neonColour(part),
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
        });
        // The scene fades every material to its peakOpacity (default 1).
        material.userData.peakOpacity = 0.16;
        return material;
      });
      return {
        ...base,
        usesEnvironment: false,
        material: once((part) => new MeshBasicMaterial({ ...fadeable, color: neonColour(part) })),
        extras: (part, geometryAt) => [new Mesh(track(geometryAt(1.1)), glow(part))],
      };
    }

    case 'wireframe':
      return {
        ...base,
        usesEnvironment: false,
        material: once(
          (part) => new MeshBasicMaterial({ ...fadeable, color: partColour(part), wireframe: true }),
        ),
      };

    case 'perforated': {
      const alphaMap = track(dotGridAlpha());
      return {
        ...base,
        material: once(
          (part) =>
            new MeshStandardMaterial({
              ...fadeable,
              color: partColour(part),
              roughness: 0.6,
              metalness: 0.2,
              alphaMap,
              alphaTest: 0.5,
              side: DoubleSide,
            }),
        ),
      };
    }

    case 'carbon': {
      const map = track(carbonWeave());
      return {
        ...base,
        material: once(
          (part) =>
            new MeshStandardMaterial({
              ...fadeable,
              // The weave is dark; the part colour tints it so the human/system split survives.
              color: partColour(part),
              map,
              roughness: 0.45,
              metalness: 0.3,
            }),
        ),
      };
    }

    case 'ink': {
      const gradientMap = track(toonRamp());
      const outline = track(
        new MeshBasicMaterial({ color: surface(), side: BackSide, transparent: true, opacity: 0 }),
      );
      outline.userData.peakOpacity = 1;
      return {
        ...base,
        usesEnvironment: false,
        material: once(
          (part) => new MeshToonMaterial({ ...fadeable, color: partColour(part), gradientMap }),
        ),
        extras: (_part, geometryAt) => [new Mesh(track(geometryAt(1.09)), outline)],
      };
    }
  }
}

// ── Generated environment ─────────────────────────────────────────────────────

/**
 * A studio environment built in code, so nothing is downloaded: an inward-facing sphere graded from
 * the brand's near-black up to a pale blue-grey, plus two small bright planes for highlights. Run
 * through PMREMGenerator.fromScene and returned ready for scene.environment.
 */
export function createEnvironment(renderer: WebGLRenderer): Texture {
  const studio = new Scene();

  const low = surface();
  // Pale blue-grey: white pulled a little towards Bridge Cyan, then dimmed.
  const high = ink().lerp(accent(), 0.12).multiplyScalar(0.72);

  const dome = new SphereGeometry(10, 32, 16);
  const positions = dome.getAttribute('position');
  const colours = new Float32Array(positions.count * 3);
  const c = new Color();
  for (let i = 0; i < positions.count; i++) {
    const t = (positions.getY(i) / 10 + 1) / 2;
    c.copy(low).lerp(high, t ** 1.6);
    c.toArray(colours, i * 3);
  }
  dome.setAttribute('color', new BufferAttribute(colours, 3));
  const domeMaterial = new MeshBasicMaterial({ vertexColors: true, side: BackSide });
  studio.add(new Mesh(dome, domeMaterial));

  const panel = new PlaneGeometry(3.2, 1.2);
  const panelMaterial = new MeshBasicMaterial({ color: ink().multiplyScalar(3) });
  for (const [x, y, z] of [
    [5, 6, 4],
    [-6, 2, -3],
  ]) {
    const light = new Mesh(panel, panelMaterial);
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    studio.add(light);
  }

  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(studio, 0.02);
  pmrem.dispose();
  dome.dispose();
  panel.dispose();
  domeMaterial.dispose();
  panelMaterial.dispose();
  return target.texture;
}
