/**
 * Polyfork furniture tests (see docs/POLYFORK_FURNITURE.md).
 *
 * Verifies, for real (not by claim): the registry covers all 27 catalog
 * items, every catalog size matches the measured Polyfork size, every
 * item builds a non-empty LOD with HD triangles > base triangles and a
 * bbox matching its catalog defaultSize (±0.02 m), and no asset is ever
 * rescaled (all scales stay 1). The kitchen composition additionally
 * proves its hood clears the full 2.0 m wall cabinet in 3D.
 *
 * NOTE: vitest runs in jsdom, so canvas 2d contexts are unavailable and
 * the HD engine falls back to plain colours (see polyforkHd.ts). These
 * tests therefore verify geometry / structure / counts, not the final
 * on-screen PBR look — that last step is `npm run dev` + Build mode.
 */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FURNITURE_CATALOG } from "@/lib/model/catalog";
import type { FurnitureItem } from "@/lib/model/types";
import type { MaterialPalette } from "@/lib/scene/materials";
import {
  POLYFORK_FURNITURE_MANIFEST,
  POLYFORK_FURNITURE_REGISTRY,
  buildPolyforkFurniture,
  measurePolyforkFurniture,
} from "@/lib/scene/polyforkAssets";
import { buildFurnitureMesh } from "@/lib/scene/propsBuilder";

/** Minimal palette stub: the HD engine only needs getPropMaterial. */
const stubPalette = {
  getPropMaterial: <T>(_key: string, factory: () => T): T => factory(),
} as unknown as MaterialPalette;

const LEGACY_IDS = [
  "sofa_l",
  "sofa_2",
  "coffee_table",
  "tv_console",
  "dining_table",
  "kitchen_l",
  "fridge",
  "bed_queen",
  "bed_single",
  "wardrobe",
  "desk",
  "kloset_set",
  "car_city",
  "motorbike",
  "tropical_plant",
];

const NEW_IDS = [
  "armchair",
  "dining_chair",
  "side_table",
  "bookcase",
  "sideboard",
  "bedside_table",
  "chest_drawers",
  "floor_lamp",
  "area_rug",
  "bath_tub",
  "bar_stool",
  "kitchen_island",
];

function makeItem(entry: (typeof FURNITURE_CATALOG)[number]): FurnitureItem {
  return {
    id: `test-${entry.catalogId}`,
    catalogId: entry.catalogId,
    name: entry.name,
    category: entry.category,
    position: { x: 0, y: 0, z: 0 },
    size: entry.defaultSize,
    rotationY: 0,
    colorHex: entry.colorHex,
    accentHex: entry.accentHex,
  };
}

function countTris(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry;
      const posAttr = geo.attributes.position;
      tris += geo.index
        ? geo.index.count / 3
        : posAttr
          ? posAttr.count / 3
          : 0;
    }
  });
  return tris;
}

function assertNoRescale(root: THREE.Object3D) {
  root.traverse((o) => {
    expect(o.scale.x).toBe(1);
    expect(o.scale.y).toBe(1);
    expect(o.scale.z).toBe(1);
  });
}

describe("Polyfork furniture registry", () => {
  it("covers all 27 catalog items and every catalog entry has Polyfork metadata", () => {
    expect(FURNITURE_CATALOG).toHaveLength(27);
    expect(Object.keys(POLYFORK_FURNITURE_REGISTRY).sort()).toEqual(
      FURNITURE_CATALOG.map((e) => e.catalogId).sort(),
    );
    for (const entry of FURNITURE_CATALOG) {
      expect(entry.polyforkAssetId).toBeTruthy();
      expect(entry.polyforkKnobs).toBeDefined();
      const def = POLYFORK_FURNITURE_REGISTRY[entry.catalogId];
      expect(def).toBeDefined();
      expect(def!.assetIds).toContain(entry.polyforkAssetId);
      // Catalog size == measured Polyfork size.
      expect(def!.size.x).toBeCloseTo(entry.defaultSize.x, 3);
      expect(def!.size.y).toBeCloseTo(entry.defaultSize.y, 3);
      expect(def!.size.z).toBeCloseTo(entry.defaultSize.z, 3);
    }
  });

  it("keeps all 15 legacy catalogIds and valid categories for the 12 new items", () => {
    const ids = new Set(FURNITURE_CATALOG.map((e) => e.catalogId));
    for (const id of LEGACY_IDS) expect(ids.has(id)).toBe(true);
    for (const id of NEW_IDS) expect(ids.has(id)).toBe(true);
    const valid = new Set([
      "seating",
      "table",
      "storage",
      "kitchen",
      "sanitary",
      "bed",
      "decor",
      "vehicle",
      "plant",
    ]);
    for (const id of NEW_IDS) {
      const entry = FURNITURE_CATALOG.find((e) => e.catalogId === id)!;
      expect(valid.has(entry.category)).toBe(true);
    }
  });

  it("has a manifest entry with a Polyfork URL per item", () => {
    expect(Object.keys(POLYFORK_FURNITURE_MANIFEST)).toHaveLength(27);
    for (const entry of Object.values(POLYFORK_FURNITURE_MANIFEST)) {
      for (const url of entry.assetUrls) {
        expect(url).toMatch(/^https:\/\/polyfork\.dev\/asset\/[a-z0-9-]+$/);
      }
      expect(entry.license).toContain("Polyfork");
    }
  });
});

describe("Polyfork furniture builds", () => {
  const stats = measurePolyforkFurniture(stubPalette);

  it("measures 27 items with HD triangles > base triangles", () => {
    expect(stats).toHaveLength(27);
    // Printed for the report table (base -> HD tris per item).
    console.log(
      stats
        .map((s) => `${s.catalogId}: ${s.baseTris} -> ${s.hdTris} tris`)
        .join("\n"),
    );
    for (const s of stats) {
      expect(s.hdTris).toBeGreaterThan(s.baseTris);
      expect(s.baseTris).toBeGreaterThan(0);
    }
  });

  it.each(FURNITURE_CATALOG.map((e) => [e.catalogId, e] as const))(
    "builds %s as a non-empty LOD with a bbox matching its catalog size",
    (_id, entry) => {
      const item = makeItem(entry);
      const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
      const lod = buildPolyforkFurniture(item, stubPalette, disposables);
      expect(lod).not.toBeNull();
      const levels = lod!.levels;
      expect(levels).toHaveLength(3);
      expect(levels[0]!.distance).toBe(0);
      expect(levels[1]!.distance).toBe(9.5);
      expect(levels[2]!.distance).toBe(19);
      const hd = levels[0]!.object;
      expect(countTris(hd)).toBeGreaterThan(0);
      expect(countTris(levels[1]!.object)).toBeGreaterThan(0);
      expect(countTris(levels[2]!.object)).toBeGreaterThan(0);
      assertNoRescale(lod!);
      const box = new THREE.Box3().setFromObject(hd);
      const size = box.getSize(new THREE.Vector3());
      expect(Math.abs(size.x - entry.defaultSize.x)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(size.y - entry.defaultSize.y)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(size.z - entry.defaultSize.z)).toBeLessThanOrEqual(0.02);
      // Item sits on the floor: bbox min y ~ 0.
      expect(Math.abs(box.min.y)).toBeLessThanOrEqual(0.02);
      // Geometries exist on the meshes (disposables are only appended
      // on the first build of a colour template — the cache is shared).
      let meshCount = 0;
      hd.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshCount++;
      });
      expect(meshCount).toBeGreaterThan(0);
    },
  );

  it.each(FURNITURE_CATALOG.map((e) => [e.catalogId, e] as const))(
    "buildFurnitureMesh renders %s as a non-empty group",
    (_id, entry) => {
      const item = makeItem(entry);
      const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
      const obj = buildFurnitureMesh(item, stubPalette, disposables);
      expect(obj).toBeDefined();
      expect(countTris(obj)).toBeGreaterThan(0);
      assertNoRescale(obj);
    },
  );

  it("kitchen_l: wall cabinet is 2.0 m wide and the hood clears it in 3D", () => {
    const entry = FURNITURE_CATALOG.find((e) => e.catalogId === "kitchen_l")!;
    const item = makeItem(entry);
    const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
    const lod = buildPolyforkFurniture(item, stubPalette, disposables);
    expect(lod).not.toBeNull();
    // LOD0 children are the part wrappers in registry order.
    const parts = lod!.levels[0]!.object.children;
    expect(parts).toHaveLength(6);
    const names = ["mainRun", "return", "sink", "hob", "hood", "wallCab"];
    const boxes = parts.map((p) => new THREE.Box3().setFromObject(p));
    const boxOf = (name: string) => boxes[names.indexOf(name)]!;
    // Full 2.0 m wall run above the main run (was width=1.2, which the
    // knob floors to a single 1.0 m bay — corrected 2026-12-07).
    expect(boxOf("wallCab").getSize(new THREE.Vector3()).x).toBeCloseTo(2.0, 3);
    // Hood capture band 0.55–0.75 m above the hob top: sane mounting,
    // untouched y (own origin_y = 1.6).
    const hoodGap = boxOf("hood").min.y - boxOf("hob").max.y;
    expect(hoodGap).toBeGreaterThanOrEqual(0.55);
    expect(hoodGap).toBeLessThanOrEqual(0.75);
    // Pairs that must be disjoint in 3D. The hood was shifted forward
    // (z=-0.12) so its back clears the wall-cabinet front by 5 mm.
    // (The remaining bbox overlaps — hob inset in the counter, sink
    // basin in its bay, the L corner joint — are by design, not defects.)
    const disjoint: [string, string][] = [
      ["hood", "wallCab"],
      ["hood", "mainRun"],
      ["hood", "return"],
      ["hood", "sink"],
      ["hood", "hob"],
      ["wallCab", "mainRun"],
      ["wallCab", "return"],
      ["wallCab", "sink"],
      ["wallCab", "hob"],
    ];
    for (const [a, b] of disjoint) {
      expect(boxOf(a).intersectsBox(boxOf(b))).toBe(false);
    }
    // Total height is the hood flue top (2.60), not the old spec 2.10:
    // every hood canopy variant spans y 1.6–2.6 and the wall cabinet
    // alone tops at 2.20 (measured 2026-12-07, all 9 canopy × width
    // combos), so 2.10 was never reachable with this hood.
    const total = new THREE.Box3().setFromObject(lod!.levels[0]!.object);
    expect(total.getSize(new THREE.Vector3()).y).toBeCloseTo(2.6, 2);
  });

  it("returns a placeholder (not a crash) for an unknown catalogId", () => {    const item: FurnitureItem = {
      id: "test-unknown",
      catalogId: "does_not_exist",
      name: "Unknown",
      category: "decor",
      position: { x: 0, y: 0, z: 0 },
      size: { x: 0.5, y: 0.5, z: 0.5 },
      rotationY: 0,
      colorHex: "#ffffff",
    };
    const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
    const obj = buildFurnitureMesh(item, stubPalette, disposables);
    expect(countTris(obj)).toBeGreaterThan(0);
  });
});
