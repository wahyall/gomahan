/**
 * Polyfork HD engine — stylized high-poly PBR upgrade for vendored
 * Polyfork `.mjs` assets (Gomahan furniture).
 *
 * Pattern ported (not copied) from Sky Islands `applySkyHd` / fox-hd
 * (`~/workspace/sky-islands-rework/src/lib/game/polyfork.ts`):
 * weld first, then Loop subdivision, per-zone PBR materials, baked
 * crease AO. Adapted to Gomahan: Polyfork furniture assets are a single
 * merged mesh with ONE `vertexColors` material; zones are distinguished
 * only by the per-vertex colour attribute, so zones are split out of
 * that attribute (matched against the colour knobs passed to
 * `createAsset`, with an HSL heuristic fallback for derived/gradient
 * colours such as the bath's wood panel).
 *
 * Hard rules honoured here:
 * - Never rescale an asset: geometry is only welded/subdivided in place.
 * - `document`-guarded canvas textures: in jsdom / SSR (no 2d context)
 *   the engine falls back to plain colours, so vitest and `next build`
 *   never crash on texture creation.
 * - Deterministic: no `Math.random()` anywhere in this file.
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { MaterialPalette } from "@/lib/scene/materials";

export type PolyforkZoneRole =
  | "wood"
  | "fabric"
  | "fabricSoft"
  | "ceramic"
  | "metal"
  | "brass"
  | "glass"
  | "paint"
  | "paintClearcoat"
  | "rubber"
  | "leaf"
  | "water"
  | "screen"
  | "plastic"
  | "detail";

export interface PolyforkHdPartOptions {
  /** Colour-knob name -> hex actually passed to `createAsset`. */
  knobs: Record<string, string>;
  /** Colour-knob name -> PBR zone role. */
  zoneRoles: Record<string, PolyforkZoneRole>;
  /** Knob names whose zones are soft (approximating Loop level 2). */
  softKnobs?: string[];
  /** Palette for shared-material caching (falls back to local cache). */
  palette?: MaterialPalette | null;
}

export interface PolyforkHdPartResult {
  /** LOD0: subdivided, PBR, crease-AO group. */
  hd: THREE.Group;
  /** LOD1: base Polyfork geometry, same PBR materials, no subdivision. */
  base: THREE.Group;
  /** LOD2: one box per asset bounding box, dominant colour. */
  low: THREE.Group;
  baseTris: number;
  hdTris: number;
  /** Geometries created for this part (register into `disposables`). */
  geometries: THREE.BufferGeometry[];
}

const CREASE_COS = Math.cos((35 * Math.PI) / 180);

/* ------------------------------------------------------------------ */
/* Canvas texture helpers (guarded: null when no 2d context)           */
/* ------------------------------------------------------------------ */

function makeCanvas(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  draw(ctx, size);
  return cv;
}

function canvasTexture(
  cv: HTMLCanvasElement | null,
  srgb: boolean,
): THREE.CanvasTexture | null {
  if (!cv) return null;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Sobel normal map from a greyscale height canvas. */
function heightToNormal(
  heightCv: HTMLCanvasElement | null,
  strength: number,
): THREE.CanvasTexture | null {
  if (!heightCv) return null;
  const ctx = heightCv.getContext("2d");
  if (!ctx) return null;
  const s = heightCv.width;
  const src = ctx.getImageData(0, 0, s, s).data;
  const out = makeCanvas(s, () => {});
  if (!out) return null;
  const octx = out.getContext("2d");
  if (!octx) return null;
  const img = octx.createImageData(s, s);
  const h = (x: number, y: number) => {
    const xx = (x + s) % s;
    const yy = (y + s) % s;
    return (src[(yy * s + xx) * 4] ?? 0) / 255;
  };
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * s + x) * 4;
      img.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round(inv * 255);
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return canvasTexture(out, false);
}

function darkenHex(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return `#${c.getHexString()}`;
}

function lightenHex(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color("#ffffff"), f);
  return `#${c.getHexString()}`;
}

interface ZoneMaps {
  map?: THREE.CanvasTexture | null;
  normalMap?: THREE.CanvasTexture | null;
  roughnessMap?: THREE.CanvasTexture | null;
}

function woodMaps(hex: string): ZoneMaps {
  const dark = darkenHex(hex, 0.62);
  const height = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 220; i++) {
      const y = (i / 220) * s;
      const t = (Math.sin(i * 1.43) + 1) * 0.5;
      ctx.strokeStyle = t > 0.55 ? "#5a5a5a" : "#9c9c9c";
      ctx.globalAlpha = 0.05 + t * 0.16;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) {
        const w = Math.sin(x * 0.025 + i * 0.19) * 5.2 + Math.cos(x * 0.055 - i * 0.07) * 1.8;
        if (x === 0) ctx.moveTo(0, y + w);
        else ctx.lineTo(x, y + w);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 220; i++) {
      const y = (i / 220) * s;
      const t = (Math.sin(i * 1.43) + 1) * 0.5;
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.05 + t * 0.16;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) {
        const w = Math.sin(x * 0.025 + i * 0.19) * 5.2 + Math.cos(x * 0.055 - i * 0.07) * 1.8;
        if (x === 0) ctx.moveTo(0, y + w);
        else ctx.lineTo(x, y + w);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  const rough = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = "#8a8a8a";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 3 === 0 ? "#a8a8a8" : "#7a7a7a";
      ctx.fillRect(0, (i / 120) * s, s, 2);
    }
  });
  return {
    map: canvasTexture(albedo, true),
    normalMap: heightToNormal(height, 1.8),
    roughnessMap: canvasTexture(rough, false),
  };
}

function weaveMaps(): ZoneMaps {
  const height = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, s, s);
    const cell = 8;
    for (let y = 0; y < s / cell; y++) {
      for (let x = 0; x < s / cell; x++) {
        const over = (x + y) % 2 === 0;
        ctx.fillStyle = over ? "#9a9a9a" : "#666666";
        ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
      }
    }
  });
  const rough = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = "#e6e6e6";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = (i * 53) % s;
      const y = (i * 97) % s;
      ctx.fillStyle = i % 2 === 0 ? "#d8d8d8" : "#f2f2f2";
      ctx.fillRect(x, y, 2, 2);
    }
  });
  return {
    normalMap: heightToNormal(height, 1.2),
    roughnessMap: canvasTexture(rough, false),
  };
}

function brushedRoughness(): THREE.CanvasTexture | null {
  return canvasTexture(
    makeCanvas(256, (ctx, s) => {
      ctx.fillStyle = "#4c4c4c";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 300; i++) {
        const y = (i * 37) % s;
        ctx.fillStyle = i % 2 === 0 ? "#6a6a6a" : "#3a3a3a";
        ctx.fillRect(0, y, s, 1);
      }
    }),
    false,
  );
}

/* ------------------------------------------------------------------ */
/* Zone material factory                                               */
/* ------------------------------------------------------------------ */

const localMaterialCache = new Map<string, THREE.Material>();

function zoneMaterial(
  role: PolyforkZoneRole,
  hex: string,
  palette: MaterialPalette | null | undefined,
): THREE.Material {
  const key = `polyfork-hd|${role}|${hex.toLowerCase()}`;
  const factory = (): THREE.Material => {
    const color = new THREE.Color(hex);
    let mat: THREE.Material;
    switch (role) {
      case "wood": {
        const maps = woodMaps(hex);
        mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color("#ffffff"),
          map: maps.map ?? undefined,
          normalMap: maps.normalMap ?? undefined,
          roughnessMap: maps.roughnessMap ?? undefined,
          roughness: 1,
          metalness: 0,
          vertexColors: true,
          envMapIntensity: 0.5,
        });
        break;
      }
      case "fabric":
      case "fabricSoft": {
        const maps = weaveMaps();
        mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: role === "fabricSoft" ? 0.95 : 0.88,
          metalness: 0,
          sheen: role === "fabricSoft" ? 1 : 0.7,
          sheenRoughness: 0.6,
          sheenColor: new THREE.Color(lightenHex(hex, 0.35)),
          normalMap: maps.normalMap ?? undefined,
          roughnessMap: maps.roughnessMap ?? undefined,
          vertexColors: true,
          envMapIntensity: 0.4,
        });
        break;
      }
      case "ceramic":
        mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.14,
          metalness: 0.02,
          clearcoat: 0.95,
          clearcoatRoughness: 0.08,
          vertexColors: true,
          envMapIntensity: 0.75,
        });
        break;
      case "metal":
        mat = new THREE.MeshStandardMaterial({
          color,
          metalness: 1,
          roughness: 0.35,
          roughnessMap: brushedRoughness() ?? undefined,
          vertexColors: true,
          envMapIntensity: 0.8,
        });
        break;
      case "brass":
        mat = new THREE.MeshStandardMaterial({
          color,
          metalness: 1,
          roughness: 0.28,
          vertexColors: true,
          envMapIntensity: 0.9,
        });
        break;
      case "glass":
        mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.05,
          metalness: 0,
          transparent: true,
          opacity: 0.45,
          ior: 1.52,
          vertexColors: false,
          envMapIntensity: 1,
        });
        break;
      case "paint":
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.5,
          metalness: 0.05,
          vertexColors: true,
          envMapIntensity: 0.5,
        });
        break;
      case "paintClearcoat":
        mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.3,
          metalness: 0.15,
          clearcoat: 0.6,
          clearcoatRoughness: 0.25,
          vertexColors: true,
          envMapIntensity: 0.7,
        });
        break;
      case "rubber":
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.95,
          metalness: 0,
          vertexColors: true,
        });
        break;
      case "leaf":
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.8,
          metalness: 0,
          side: THREE.DoubleSide,
          vertexColors: true,
        });
        break;
      case "water":
        mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.05,
          metalness: 0,
          clearcoat: 1,
          transparent: true,
          opacity: 0.85,
          vertexColors: true,
        });
        break;
      case "screen":
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.25,
          metalness: 0.1,
          emissive: color,
          emissiveIntensity: 0.15,
          vertexColors: true,
        });
        break;
      case "plastic":
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.45,
          metalness: 0,
          vertexColors: true,
          envMapIntensity: 0.45,
        });
        break;
      case "detail":
      default:
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.6,
          metalness: 0.1,
          vertexColors: true,
          envMapIntensity: 0.4,
        });
        break;
    }
    // Register canvas textures with the palette so palette.dispose()
    // owns their lifetime (same pattern as the Gomahan palette).
    if (palette) {
      for (const t of [
        (mat as THREE.MeshStandardMaterial).map,
        (mat as THREE.MeshStandardMaterial).normalMap,
        (mat as THREE.MeshStandardMaterial).roughnessMap,
      ]) {
        if (t && !palette.textures.includes(t)) palette.textures.push(t);
      }
    }
    return mat;
  };
  if (palette) return palette.getPropMaterial(key, factory);
  const cached = localMaterialCache.get(key);
  if (cached) return cached;
  const created = factory();
  localMaterialCache.set(key, created);
  return created;
}

/* ------------------------------------------------------------------ */
/* Triangle collection (bake local transforms, no rescale)             */
/* ------------------------------------------------------------------ */

interface CollectedTris {
  /** Flat xyz per triangle vertex (3 verts * 3 comps per tri). */
  positions: number[];
  /** Flat linear-rgb per triangle vertex. */
  colors: number[];
  triCount: number;
}

function collectTriangles(assetGroup: THREE.Group): CollectedTris {
  assetGroup.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(assetGroup.matrixWorld).invert();
  const positions: number[] = [];
  const colors: number[] = [];
  const v = new THREE.Vector3();
  const fallback = new THREE.Color("#ffffff");
  assetGroup.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position;
    if (!pos) return;
    const col = geo.attributes.color as THREE.BufferAttribute | undefined;
    const matColor =
      mesh.material instanceof THREE.Material &&
      "color" in mesh.material &&
      mesh.material.color instanceof THREE.Color
        ? (mesh.material.color as THREE.Color)
        : fallback;
    const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const index = geo.index;
    const triCount = index ? index.count / 3 : pos.count / 3;
    for (let t = 0; t < triCount; t++) {
      for (let k = 0; k < 3; k++) {
        const vi = index ? index.getX(t * 3 + k) : t * 3 + k;
        v.fromBufferAttribute(pos, vi).applyMatrix4(m);
        positions.push(v.x, v.y, v.z);
        if (col) {
          colors.push(col.getX(vi), col.getY(vi), col.getZ(vi));
        } else {
          colors.push(matColor.r, matColor.g, matColor.b);
        }
      }
    }
  });
  return { positions, colors, triCount: positions.length / 9 };
}

/* ------------------------------------------------------------------ */
/* Zone classification                                                 */
/* ------------------------------------------------------------------ */

function hslOf(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

/** Heuristic role for colours that match no colour knob (derived / gradient). */
function heuristicRole(r: number, g: number, b: number): PolyforkZoneRole {
  const [h, s, l] = hslOf(r, g, b);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 0.02) {
    if (l > 0.8) return "ceramic";
    if (l < 0.06) return "rubber";
    if (l < 0.35) return "metal";
    return "paint";
  }
  if (h >= 0.2 && h <= 0.45 && s > 0.15) return "leaf";
  if (h >= 0.5 && h <= 0.72 && l < 0.3) return "glass";
  if (h >= 0.04 && h <= 0.14 && s > 0.25 && l >= 0.22 && l <= 0.72) return "wood";
  if (h >= 0.1 && h <= 0.16 && s > 0.4 && l >= 0.45 && l <= 0.78) return "brass";
  if (s < 0.12) return l > 0.75 ? "ceramic" : "paint";
  return "fabric";
}

function colorKey(r: number, g: number, b: number): string {
  return `${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)}`;
}

function colorDistance(
  a: [number, number, number],
  b: [number, number, number],
): number {
  return Math.sqrt(
    (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
  );
}

interface ZoneGroup {
  role: PolyforkZoneRole;
  /** Weighted-average linear colour of the merged zones. */
  color: [number, number, number];
  /** Hex for the material (sRGB hex of the average / knob colour). */
  hex: string;
  positions: number[];
  soft: boolean;
  separate: boolean;
}

function groupZones(
  collected: CollectedTris,
  opts: PolyforkHdPartOptions,
): ZoneGroup[] {
  // Resolve knob colours once (linear working-space values).
  const knobColors = new Map<string, [number, number, number]>();
  for (const [name, hex] of Object.entries(opts.knobs)) {
    const c = new THREE.Color(hex);
    knobColors.set(name, [c.r, c.g, c.b]);
  }
  const softKnobs = new Set(opts.softKnobs ?? []);

  // 1. Split triangles by exact vertex colour.
  const byColor = new Map<string, { color: [number, number, number]; positions: number[] }>();
  const { positions, colors } = collected;
  for (let t = 0; t < collected.triCount; t++) {
    const r = colors[t * 9] ?? 0;
    const g = colors[t * 9 + 1] ?? 0;
    const b = colors[t * 9 + 2] ?? 0;
    const key = colorKey(r, g, b);
    let z = byColor.get(key);
    if (!z) {
      z = { color: [r, g, b], positions: [] };
      byColor.set(key, z);
    }
    for (let k = 0; k < 9; k++) z.positions.push(positions[t * 9 + k] ?? 0);
  }

  // 2. Classify each colour: knob match first, heuristic fallback.
  const groups = new Map<string, ZoneGroup>();
  for (const z of byColor.values()) {
    let knobName: string | null = null;
    let best = Infinity;
    for (const [name, kc] of knobColors) {
      const d = colorDistance(z.color, kc);
      if (d < best) {
        best = d;
        knobName = name;
      }
    }
    let role: PolyforkZoneRole;
    let knobHex: string | null = null;
    const matchedRole =
      knobName !== null && best < 0.02 ? opts.zoneRoles[knobName] : undefined;
    if (knobName !== null && matchedRole) {
      role = matchedRole;
      knobHex = opts.knobs[knobName] ?? null;
    } else {
      role = heuristicRole(z.color[0], z.color[1], z.color[2]);
      knobName = null;
    }
    const soft = knobName !== null && softKnobs.has(knobName);
    const separate = role === "detail";
    const mergeKey = separate ? `detail|${colorKey(z.color[0], z.color[1], z.color[2])}` : role;
    let grp = groups.get(mergeKey);
    if (!grp) {
      const hex =
        knobHex ??
        `#${new THREE.Color(z.color[0], z.color[1], z.color[2]).getHexString()}`;
      grp = {
        role,
        color: [0, 0, 0],
        hex,
        positions: [],
        soft,
        separate,
      };
      groups.set(mergeKey, grp);
    }
    const w = z.positions.length / 9;
    const prev = grp.positions.length / 9;
    const total = prev + w;
    grp.color = [
      (grp.color[0] * prev + z.color[0] * w) / total,
      (grp.color[1] * prev + z.color[1] * w) / total,
      (grp.color[2] * prev + z.color[2] * w) / total,
    ];
    grp.positions.push(...z.positions);
    grp.soft = grp.soft || soft;
    // For merged (non-detail) groups the material colour is the
    // tri-weighted average; for knob-matched groups the knob hex wins.
    if (knobName === null) {
      grp.hex = `#${new THREE.Color(grp.color[0], grp.color[1], grp.color[2]).getHexString()}`;
    }
  }
  return [...groups.values()];
}

/* ------------------------------------------------------------------ */
/* Loop subdivision (interpolating) + soft interior relax              */
/* ------------------------------------------------------------------ */

interface IndexedMesh {
  pos: Float32Array;
  index: Uint32Array;
}

function weldPositions(positions: number[]): IndexedMesh | null {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  const welded = mergeVertices(geo, 1e-4);
  if (!welded.index) return null;
  // Drop degenerate triangles (zero area after the weld).
  const p = welded.attributes.position as THREE.BufferAttribute;
  const idx = welded.index.array as Uint32Array;
  const kept: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    a.fromBufferAttribute(p, idx[t]!);
    b.fromBufferAttribute(p, idx[t + 1]!);
    c.fromBufferAttribute(p, idx[t + 2]!);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    if (ab.cross(ac).lengthSq() < 1e-12) continue;
    kept.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
  }
  if (kept.length === 0) return null;
  return {
    pos: new Float32Array(p.array as ArrayLike<number>),
    index: new Uint32Array(kept),
  };
}

function subdivideOnce(mesh: IndexedMesh): IndexedMesh {
  const { pos, index } = mesh;
  const edgeMid = new Map<string, number>();
  const newPos: number[] = [...pos];
  const edgeKey = (a: number, b: number) =>
    a < b ? `${a}_${b}` : `${b}_${a}`;
  const midpoint = (a: number, b: number): number => {
    const key = edgeKey(a, b);
    const existing = edgeMid.get(key);
    if (existing !== undefined) return existing;
    const idx = newPos.length / 3;
    newPos.push(
      (pos[a * 3]! + pos[b * 3]!) / 2,
      (pos[a * 3 + 1]! + pos[b * 3 + 1]!) / 2,
      (pos[a * 3 + 2]! + pos[b * 3 + 2]!) / 2,
    );
    edgeMid.set(key, idx);
    return idx;
  };
  const out: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]!;
    const b = index[t + 1]!;
    const c = index[t + 2]!;
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const ca = midpoint(c, a);
    out.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
  }
  return { pos: new Float32Array(newPos), index: new Uint32Array(out) };
}

/** One gentle Laplacian pass over interior vertices only (no tearing). */
function relaxInterior(mesh: IndexedMesh): IndexedMesh {
  const { pos, index } = mesh;
  const vCount = pos.length / 3;
  const neighbors: Set<number>[] = Array.from({ length: vCount }, () => new Set<number>());
  const edgeUse = new Map<string, number>();
  const edgeKey = (a: number, b: number) =>
    a < b ? `${a}_${b}` : `${b}_${a}`;
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t]!, index[t + 1]!, index[t + 2]!];
    for (let e = 0; e < 3; e++) {
      const a = tri[e]!;
      const b = tri[(e + 1) % 3]!;
      neighbors[a]!.add(b);
      neighbors[b]!.add(a);
      const k = edgeKey(a, b);
      edgeUse.set(k, (edgeUse.get(k) ?? 0) + 1);
    }
  }
  const boundary = new Set<number>();
  for (const [k, use] of edgeUse) {
    if (use === 1) {
      const [a, b] = k.split("_").map(Number);
      if (a !== undefined && b !== undefined) {
        boundary.add(a);
        boundary.add(b);
      }
    }
  }
  const next = new Float32Array(pos);
  for (let i = 0; i < vCount; i++) {
    if (boundary.has(i)) continue;
    const nb = neighbors[i]!;
    if (nb.size === 0) continue;
    let x = 0;
    let y = 0;
    let z = 0;
    for (const j of nb) {
      x += pos[j * 3]!;
      y += pos[j * 3 + 1]!;
      z += pos[j * 3 + 2]!;
    }
    const n = nb.size;
    next[i * 3] = pos[i * 3]! + 0.5 * (x / n - pos[i * 3]!);
    next[i * 3 + 1] = pos[i * 3 + 1]! + 0.5 * (y / n - pos[i * 3 + 1]!);
    next[i * 3 + 2] = pos[i * 3 + 2]! + 0.5 * (z / n - pos[i * 3 + 2]!);
  }
  return { pos: next, index };
}

/* ------------------------------------------------------------------ */
/* Crease normals + baked vertex AO, per-face UVs                      */
/* ------------------------------------------------------------------ */

function buildZoneGeometry(
  group: ZoneGroup,
  levels: number,
): { geo: THREE.BufferGeometry; tris: number } | null {
  let mesh = weldPositions(group.positions);
  if (!mesh) return null;
  for (let i = 0; i < levels; i++) mesh = subdivideOnce(mesh);
  if (group.soft && levels > 1) mesh = relaxInterior(mesh);

  const triCount = mesh.index.length / 3;
  // Per-vertex crease AO from incident-face normal spread.
  const vCount = mesh.pos.length / 3;
  const faceNormals: THREE.Vector3[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (let t = 0; t < mesh.index.length; t += 3) {
    const ia = mesh.index[t]!;
    const ib = mesh.index[t + 1]!;
    const ic = mesh.index[t + 2]!;
    a.set(mesh.pos[ia * 3]!, mesh.pos[ia * 3 + 1]!, mesh.pos[ia * 3 + 2]!);
    b.set(mesh.pos[ib * 3]!, mesh.pos[ib * 3 + 1]!, mesh.pos[ib * 3 + 2]!);
    c.set(mesh.pos[ic * 3]!, mesh.pos[ic * 3 + 1]!, mesh.pos[ic * 3 + 2]!);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    faceNormals.push(new THREE.Vector3().crossVectors(ab, ac).normalize());
  }
  const ao = new Float32Array(vCount).fill(1);
  const incident: THREE.Vector3[][] = Array.from({ length: vCount }, () => []);
  for (let t = 0; t < mesh.index.length; t += 3) {
    const fn = faceNormals[t / 3]!;
    incident[mesh.index[t]!]!.push(fn);
    incident[mesh.index[t + 1]!]!.push(fn);
    incident[mesh.index[t + 2]!]!.push(fn);
  }
  const mean = new THREE.Vector3();
  for (let i = 0; i < vCount; i++) {
    const list = incident[i]!;
    if (list.length <= 1) continue;
    mean.set(0, 0, 0);
    for (const n of list) mean.add(n);
    const meanLen = mean.length() / list.length;
    ao[i] = THREE.MathUtils.clamp(1 - 0.45 * (1 - meanLen), 0.68, 1);
  }

  // To non-indexed: flat face normals first, then crease-merge them.
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(mesh.pos, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  const nonIndexed = geo.toNonIndexed();
  nonIndexed.computeVertexNormals();
  const nPos = nonIndexed.attributes.position as THREE.BufferAttribute;
  const nNor = nonIndexed.attributes.normal as THREE.BufferAttribute;
  const nCount = nPos.count;
  // Group face-vertices by position for the crease merge.
  const byPos = new Map<string, number[]>();
  for (let i = 0; i < nCount; i++) {
    const key = `${nPos.getX(i).toFixed(4)},${nPos.getY(i).toFixed(4)},${nPos.getZ(i).toFixed(4)}`;
    let arr = byPos.get(key);
    if (!arr) {
      arr = [];
      byPos.set(key, arr);
    }
    arr.push(i);
  }
  const merged = new THREE.Vector3();
  const own = new THREE.Vector3();
  const other = new THREE.Vector3();
  for (const arr of byPos.values()) {
    if (arr.length <= 1) continue;
    for (const i of arr) {
      own.fromBufferAttribute(nNor, i);
      merged.set(0, 0, 0);
      for (const j of arr) {
        other.fromBufferAttribute(nNor, j);
        if (own.dot(other) > CREASE_COS) merged.add(other);
      }
      merged.normalize();
      nNor.setXYZ(i, merged.x, merged.y, merged.z);
    }
  }
  // AO as vertex colours (greyscale multiplier) + per-face box UVs.
  const colors = new Float32Array(nCount * 3);
  const uvs = new Float32Array(nCount * 2);
  const fn = new THREE.Vector3();
  for (let t = 0; t < nCount; t += 3) {
    // AO: non-indexed vertex t+k came from indexed vertex index[t+k].
    for (let k = 0; k < 3; k++) {
      const src = mesh.index[t + k]!;
      const v = ao[src] ?? 1;
      colors[(t + k) * 3] = v;
      colors[(t + k) * 3 + 1] = v;
      colors[(t + k) * 3 + 2] = v;
    }
    fn.fromBufferAttribute(nNor, t);
    const ax = Math.abs(fn.x);
    const ay = Math.abs(fn.y);
    const az = Math.abs(fn.z);
    for (let k = 0; k < 3; k++) {
      const x = nPos.getX(t + k);
      const y = nPos.getY(t + k);
      const z = nPos.getZ(t + k);
      let u: number;
      let v2: number;
      if (ax >= ay && ax >= az) {
        u = z;
        v2 = y;
      } else if (ay >= ax && ay >= az) {
        u = x;
        v2 = z;
      } else {
        u = x;
        v2 = y;
      }
      uvs[(t + k) * 2] = u * 2;
      uvs[(t + k) * 2 + 1] = v2 * 2;
    }
  }
  nonIndexed.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  nonIndexed.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return { geo: nonIndexed, tris: triCount };
}

/* ------------------------------------------------------------------ */
/* Public API: upgrade one Polyfork asset group into HD/base/low       */
/* ------------------------------------------------------------------ */

export function upgradePolyforkPart(
  assetGroup: THREE.Group,
  opts: PolyforkHdPartOptions,
): PolyforkHdPartResult {
  const collected = collectTriangles(assetGroup);
  const baseTris = collected.triCount;
  const groups = groupZones(collected, opts);
  const palette = opts.palette ?? null;

  const hd = new THREE.Group();
  const base = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  let hdTris = 0;

  for (const group of groups) {
    const mat = zoneMaterial(group.role, group.hex, palette);
    // LOD0 — HD: Loop level 1 everywhere, level 2 for soft zones.
    const levels = group.soft ? 2 : 1;
    const builtHd = buildZoneGeometry(group, levels);
    if (builtHd) {
      const mesh = new THREE.Mesh(builtHd.geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      hd.add(mesh);
      geometries.push(builtHd.geo);
      hdTris += builtHd.tris;
    }
    // LOD1 — base geometry, same PBR materials, no subdivision.
    const builtBase = buildZoneGeometry(group, 0);
    if (builtBase) {
      const mesh = new THREE.Mesh(builtBase.geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      base.add(mesh);
      geometries.push(builtBase.geo);
    }
  }

  // LOD2 — one box per asset bounding box, dominant (largest) zone colour.
  // The box is computed from the collected (asset-local) triangles so
  // the caller-side centring wrapper lands it on the item origin.
  const low = new THREE.Group();
  const lbox = new THREE.Box3();
  for (let i = 0; i < collected.positions.length; i += 3) {
    lbox.expandByPoint(
      new THREE.Vector3(
        collected.positions[i],
        collected.positions[i + 1],
        collected.positions[i + 2],
      ),
    );
  }
  if (!lbox.isEmpty()) {
    const size = lbox.getSize(new THREE.Vector3());
    const center = lbox.getCenter(new THREE.Vector3());
    let dominant = groups[0];
    for (const g of groups) {
      if (g.positions.length > (dominant?.positions.length ?? 0)) dominant = g;
    }
    const lowGeo = new THREE.BoxGeometry(
      Math.max(size.x, 0.01),
      Math.max(size.y, 0.01),
      Math.max(size.z, 0.01),
    );
    const lowMesh = new THREE.Mesh(
      lowGeo,
      zoneMaterial("paint", dominant?.hex ?? "#cccccc", palette),
    );
    lowMesh.position.copy(center);
    lowMesh.castShadow = true;
    lowMesh.receiveShadow = true;
    low.add(lowMesh);
    geometries.push(lowGeo);
  }

  return { hd, base, low, baseTris, hdTris, geometries };
}
