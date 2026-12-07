/**
 * Polyfork furniture registry for Gomahan.
 *
 * Every furniture item is built from vendored Polyfork `.mjs` assets
 * (`src/lib/scene/polyfork/*.mjs`, Polyfork licence only — see
 * `docs/POLYFORK_FURNITURE.md`). No procedural furniture builders
 * remain; composites (dining set, kitchen L, TV console, desk set,
 * kloset set) are assembled from several real-size Polyfork parts.
 *
 * Hard rules:
 * - Asset `group.scale` is NEVER touched (always 1). Sizes come from
 *   rebuild knobs only; `size` below is the MEASURED bounding box of
 *   the built composition (see `measure-tmp` runs, 2026-12-07).
 * - Parts are placed at y = 0, origin bottom-centre, facing +Z.
 *   Wall fixtures (hood, wall cabinet) carry their own `origin_y`
 *   inside the asset — no manual y offset is added.
 * - Each part is re-centred on its measured bbox centre (x/z) so the
 *   composition is centred on the item origin, like the old builders.
 * - `item.colorHex` -> `mainKnobs`, `item.accentHex` -> `accentKnobs`;
 *   colours are passed as `createAsset` colour knobs, never painted
 *   over afterwards.
 */
import * as THREE from "three";
import type { FurnitureItem } from "@/lib/model/types";
import type { MaterialPalette } from "@/lib/scene/materials";
import {
  upgradePolyforkPart,
  type PolyforkZoneRole,
} from "@/lib/scene/polyforkHd";

import { createAsset as createSofa } from "./polyfork/sofa-9c0e7e.mjs";
import { createAsset as createCoffeeTable } from "./polyfork/coffee-table-acc698.mjs";
import { createAsset as createMediaUnit } from "./polyfork/low-media-unit-645e61.mjs";
import { createAsset as createTv } from "./polyfork/flat-screen-television-97b1f3.mjs";
import { createAsset as createDiningTable } from "./polyfork/dining-table-7af83a.mjs";
import { createAsset as createDiningChair } from "./polyfork/dining-chair-530532.mjs";
import { createAsset as createBaseCabinet } from "./polyfork/base-cabinet-run-71d050.mjs";
import { createAsset as createKitchenSink } from "./polyfork/kitchen-sink-7ea438.mjs";
import { createAsset as createHob } from "./polyfork/hob-01fe88.mjs";
import { createAsset as createHood } from "./polyfork/extractor-hood-04a9b8.mjs";
import { createAsset as createWallCabinet } from "./polyfork/wall-cabinet-run-cc0425.mjs";
import { createAsset as createFridge } from "./polyfork/fridge-freezer-fb9b5a.mjs";
import { createAsset as createBed } from "./polyfork/bed-6e10e8.mjs";
import { createAsset as createWardrobe } from "./polyfork/wardrobe-f3b2f2.mjs";
import { createAsset as createOfficeDesk } from "./polyfork/office-desk-021eb3.mjs";
import { createAsset as createOfficeChair } from "./polyfork/office-chair-7c9874.mjs";
import { createAsset as createToilet } from "./polyfork/toilet-2edbd9.mjs";
import { createAsset as createVanity } from "./polyfork/vanity-basin-unit-3becd9.mjs";
import { createAsset as createCar } from "./polyfork/compact-hatchback-386417.mjs";
import { createAsset as createMoped } from "./polyfork/delivery-moped-1aa2ce.mjs";
import { createAsset as createPlant } from "./polyfork/floor-houseplant-8fad17.mjs";
import { createAsset as createArmchair } from "./polyfork/lounge-armchair-5a72ca.mjs";
import { createAsset as createSideTable } from "./polyfork/side-table-2ea5c0.mjs";
import { createAsset as createBookcase } from "./polyfork/alcove-bookcase-83894d.mjs";
import { createAsset as createSideboard } from "./polyfork/sideboard-dd343b.mjs";
import { createAsset as createBedsideTable } from "./polyfork/bedside-table-3f2b80.mjs";
import { createAsset as createChest } from "./polyfork/chest-of-drawers-cbe3e7.mjs";
import { createAsset as createArcLamp } from "./polyfork/arc-floor-lamp-fa0b5f.mjs";
import { createAsset as createAreaRug } from "./polyfork/area-rug-5c56e2.mjs";
import { createAsset as createBath } from "./polyfork/bath-fad968.mjs";
import { createAsset as createBarStool } from "./polyfork/bar-stool-878f03.mjs";
import { createAsset as createKitchenIsland } from "./polyfork/kitchen-island-47f4c8.mjs";

export type PolyforkCreateFn = (
  options?: Record<string, unknown>,
) => THREE.Group;

export interface PolyforkPartDef {
  assetId: string;
  create: PolyforkCreateFn;
  /** Fixed knobs (geometry / colourway / toggles). */
  knobs: Record<string, unknown>;
  /** Colour-knob name -> default hex (overridden by main/accent below). */
  colorKnobs: Record<string, string>;
  /** Colour-knob name -> PBR zone role. */
  zoneRoles: Record<string, PolyforkZoneRole>;
  /** Colour knobs that receive `item.colorHex`. */
  mainKnobs?: string[];
  /** Colour knobs that receive `item.accentHex`. */
  accentKnobs?: string[];
  /** Colour knobs whose zones are soft (Loop level 2 + interior relax). */
  softKnobs?: string[];
  /** Local position of the part inside the item composition. */
  position?: [number, number, number];
  /** Local Y rotation of the part inside the item composition. */
  rotationY?: number;
}

export interface PolyforkFurnitureDef {
  catalogId: string;
  title: string;
  assetIds: string[];
  /** Measured real size {x, y, z} of the built composition. */
  size: { x: number; y: number; z: number };
  parts: PolyforkPartDef[];
}

const WOOD = "wood" as const;
const FABRIC = "fabric" as const;
const FABRIC_SOFT = "fabricSoft" as const;

function part(
  assetId: string,
  create: PolyforkCreateFn,
  knobs: Record<string, unknown>,
  colorKnobs: Record<string, string>,
  zoneRoles: Record<string, PolyforkZoneRole>,
  extra?: Partial<PolyforkPartDef>,
): PolyforkPartDef {
  return { assetId, create, knobs, colorKnobs, zoneRoles, ...extra };
}

export const POLYFORK_FURNITURE_REGISTRY: Record<string, PolyforkFurnitureDef> = {
  sofa_l: {
    catalogId: "sofa_l",
    title: "Sofa by Polyfork",
    assetIds: ["sofa-9c0e7e"],
    size: { x: 2.0, y: 0.96, z: 1.75 },
    parts: [
      part(
        "sofa-9c0e7e",
        createSofa,
        { seats: 2, chaise: true, colorway: "oat-wool" },
        { frame: "#ECE7E0", cushion: "#F8F4EF", scatterFabric: "#CFC3B0", leg: "#B8946A" },
        { frame: FABRIC, cushion: FABRIC_SOFT, scatterFabric: FABRIC_SOFT, leg: WOOD },
        { mainKnobs: ["cushion", "frame"], accentKnobs: ["scatterFabric"], softKnobs: ["cushion", "scatterFabric"] },
      ),
    ],
  },
  sofa_2: {
    catalogId: "sofa_2",
    title: "Sofa by Polyfork",
    assetIds: ["sofa-9c0e7e"],
    size: { x: 2.0, y: 0.96, z: 1.0 },
    parts: [
      part(
        "sofa-9c0e7e",
        createSofa,
        { seats: 2, chaise: false, colorway: "oat-wool" },
        { frame: "#ECE7E0", cushion: "#F8F4EF", scatterFabric: "#CFC3B0", leg: "#B8946A" },
        { frame: FABRIC, cushion: FABRIC_SOFT, scatterFabric: FABRIC_SOFT, leg: WOOD },
        { mainKnobs: ["cushion", "frame"], accentKnobs: ["scatterFabric"], softKnobs: ["cushion", "scatterFabric"] },
      ),
    ],
  },
  coffee_table: {
    catalogId: "coffee_table",
    title: "Coffee Table by Polyfork",
    assetIds: ["coffee-table-acc698"],
    size: { x: 1.2, y: 0.4, z: 0.6 },
    parts: [
      part(
        "coffee-table-acc698",
        createCoffeeTable,
        { length: 1.2, legStyle: "hairpin", colorway: "pale-oak" },
        { topWood: "#E3CBA5", shelfWood: "#D2B084", caseWood: "#8A6244", brass: "#C9A24B", timber: "#6B4A32" },
        { topWood: WOOD, shelfWood: WOOD, caseWood: WOOD, brass: "brass", timber: WOOD },
        { mainKnobs: ["topWood", "caseWood"], accentKnobs: ["shelfWood"] },
      ),
    ],
  },
  tv_console: {
    catalogId: "tv_console",
    title: "Low Media Unit + Flat Screen Television by Polyfork",
    assetIds: ["low-media-unit-645e61", "flat-screen-television-97b1f3"],
    size: { x: 2.0, y: 1.27, z: 0.5 },
    parts: [
      part(
        "low-media-unit-645e61",
        createMediaUnit,
        { width: 2, colorway: "walnut" },
        { carcass: "#8A6244", frame: "#6B4A32", interior: "#47423C", legs: "#4E3423", glass: "#2E2A26" },
        { carcass: WOOD, frame: WOOD, interior: WOOD, legs: WOOD, glass: "glass" },
        { mainKnobs: ["carcass"], accentKnobs: ["frame"] },
      ),
      part(
        "flat-screen-television-97b1f3",
        createTv,
        { width: 1.1, mount: "plate", colorway: "graphite" },
        { frame: "#1B1E22", screen: "#5E5851", shell: "#47423C", stand: "#2E2A26", foot: "#7C7263", led: "#E0C078" },
        { frame: "plastic", screen: "screen", shell: "plastic", stand: "metal", foot: "metal", led: "detail" },
        { position: [0, 0.45, 0] },
      ),
    ],
  },
  dining_table: {
    catalogId: "dining_table",
    title: "Dining Table + Dining Chairs by Polyfork",
    assetIds: ["dining-table-7af83a", "dining-chair-530532"],
    size: { x: 1.5, y: 0.86, z: 1.8 },
    parts: [
      part(
        "dining-table-7af83a",
        createDiningTable,
        { seats: 5, colorway: "pale-oak" },
        { top: "#E3CBA5", legs: "#D2B084", apron: "#F3EEE8", wear: "#B8946A" },
        { top: WOOD, legs: WOOD, apron: "paint", wear: WOOD },
        { mainKnobs: ["top", "legs"], accentKnobs: ["apron"] },
      ),
      ...([-0.375, 0.375].flatMap((x) =>
        [-0.677, 0.677].map((z) =>
          part(
            "dining-chair-530532",
            createDiningChair,
            { back: "padded", colorway: "honey-oak-linen" },
            { oak: "#D2B084", leg: "#B8946A", linen: "#F3EEE8", pad: "#F8F4EF" },
            { oak: WOOD, leg: WOOD, linen: FABRIC, pad: FABRIC_SOFT },
            {
              mainKnobs: ["oak", "leg"],
              accentKnobs: ["linen", "pad"],
              softKnobs: ["pad"],
              position: [x, 0, z],
              rotationY: z > 0 ? Math.PI : 0,
            },
          ),
        ),
      )),
    ],
  },
  kitchen_l: {
    catalogId: "kitchen_l",
    title: "Base Cabinet Run + Kitchen Sink + Hob + Extractor Hood + Wall Cabinet Run by Polyfork",
    assetIds: [
      "base-cabinet-run-71d050",
      "kitchen-sink-7ea438",
      "hob-01fe88",
      "extractor-hood-04a9b8",
      "wall-cabinet-run-cc0425",
    ],
    size: { x: 2.0, y: 2.6, z: 1.5 },
    parts: [
      // Main run along X, back edge at local z = -0.75.
      part(
        "base-cabinet-run-71d050",
        createBaseCabinet,
        { width: 2, bay: "doors", colorway: "plaster-oak" },
        { carcass: "#E3CBA5", front: "#B8946A", interior: "#8A6244", brass: "#E0C078" },
        { carcass: WOOD, front: "paint", interior: WOOD, brass: "brass" },
        { mainKnobs: ["front"], position: [0, 0, -0.45] },
      ),
      // Return along Z on the left (rotated 90 deg, front faces +X).
      // Sink bay is 0.64 high so the 0.26 Belfast basin lands flush
      // with the 0.85 counter (sink y = 0.85 - 0.26 = 0.59).
      part(
        "base-cabinet-run-71d050",
        createBaseCabinet,
        { width: 1, bay: "sink", colorway: "plaster-oak" },
        { carcass: "#E3CBA5", front: "#B8946A", interior: "#8A6244", brass: "#E0C078" },
        { carcass: WOOD, front: "paint", interior: WOOD, brass: "brass" },
        { mainKnobs: ["front"], position: [-0.7, 0, 0.25], rotationY: Math.PI / 2 },
      ),
      part(
        "kitchen-sink-7ea438",
        createKitchenSink,
        { layout: "single-drainer", colorway: "chalk-brass" },
        { ceramic: "#FAF8F3", glaze: "#F8F4EF", brass: "#C9A24B", watermark: "#F3EEE8" },
        { ceramic: "ceramic", glaze: "ceramic", brass: "brass", watermark: "ceramic" },
        { position: [-0.7, 0.59, 0.25], rotationY: Math.PI / 2 },
      ),
      // Hob sits on the main-run counter (its own origin_y = 0.845).
      part(
        "hob-01fe88",
        createHob,
        { zones: 2, burners: "gas", colorway: "slate-cast" },
        { glass: "#47423C", ironwork: "#1B1E22", cap: "#B4AAA0", dials: "#2E2A26", chassis: "#8C837A", markings: "#ECE7E0" },
        { glass: "glass", ironwork: "metal", cap: "metal", dials: "plastic", chassis: "metal", markings: "detail" },
        { position: [0.5, 0, -0.45] },
      ),
      // Chimney hood above the hob. FIXED 2026-12-07 (was z=-0.45):
      // the hood is shifted forward so its back face (z=-0.395) clears
      // the wall cabinet front (z=-0.40) by 5 mm — zero 3D bbox overlap
      // with the full 2.0 m wall run (see the kitchen intersection test).
      // Trade-off, measured: the hood back now sits 0.35 m off the wall
      // and covers the hob fully in x but only ~40% in z (front burners).
      // Hood y is UNTOUCHED (own origin_y = 1.6, top 2.6): lowering it
      // to hit the old spec height 2.10 would put the capture band at
      // y=1.10, only 0.145 m above the hob top (0.955) — far below the
      // sane 0.55–0.75 m. All 3 canopy variants (chimney/box/shelf) ×
      // all widths measure the same 1.600–2.600 span, so no variant
      // reaches 2.10; and the wall cabinet alone already tops at 2.20.
      // Kitchen height 2.60 is therefore the designed height, and the
      // spec/catalog were corrected to 2.60 on 2026-12-07.
      part(
        "extractor-hood-04a9b8",
        createHood,
        { width: 0.6, canopy: "chimney", colorway: "chalk-white" },
        { shell: "#E3E6E4", trim: "#5E5851", interior: "#8C837A", throat: "#47423C", filter: "#2E2A26", brass: "#E0C078", lamp: "#F8F4EF" },
        { shell: "paint", trim: "metal", interior: "metal", throat: "metal", filter: "metal", brass: "brass", lamp: "detail" },
        { position: [0.5, 0, -0.12] },
      ),
      // Wall cabinet above the main run, full width=2 (FIXED 2026-12-07,
      // was width=1.2 which the knob floors to a single 1.0 m bay).
      // Spans x -1..1, y 1.5–2.2, z -0.75..-0.40 — back edge flush with
      // the main run back, front face 5 mm clear of the shifted hood.
      part(
        "wall-cabinet-run-cc0425",
        createWallCabinet,
        { width: 2, colorway: "chalk-oak" },
        { carcass: "#D2B084", front: "#FAF8F3", interior: "#8A6244", brass: "#C9A24B", lens: "#F3EEE8", glass: "#E3E6E4" },
        { carcass: WOOD, front: "paint", interior: WOOD, brass: "brass", lens: "detail", glass: "glass" },
        { mainKnobs: ["front"], position: [0, 0, -0.575] },
      ),
    ],
  },
  fridge: {
    catalogId: "fridge",
    title: "Fridge Freezer by Polyfork",
    assetIds: ["fridge-freezer-fb9b5a"],
    size: { x: 0.6, y: 1.9, z: 0.65 },
    parts: [
      part(
        "fridge-freezer-fb9b5a",
        createFridge,
        { colorway: "brushed-steel", front: "freestanding", swing: "shut" },
        { body: "#E3E6E4", door: "#B4AAA0", cavity: "#F8F4EF", recess: "#47423C", shelf: "#8C837A", panel: "#D2B084" },
        { body: "paintClearcoat", door: "paintClearcoat", cavity: "plastic", recess: "plastic", shelf: "plastic", panel: WOOD },
        { mainKnobs: ["body", "door"] },
      ),
    ],
  },
  bed_queen: {
    catalogId: "bed_queen",
    title: "Bed by Polyfork",
    assetIds: ["bed-6e10e8"],
    size: { x: 1.5, y: 1.05, z: 2.25 },
    parts: [
      part(
        "bed-6e10e8",
        createBed,
        { size: "double", colorway: "oak-linen" },
        { sheet: "#FAF8F3", pillow: "#F8F4EF", duvet: "#F3EEE8", headboard: "#ECE7E0", oak: "#B8946A", plinth: "#8A6244" },
        { sheet: FABRIC_SOFT, pillow: FABRIC_SOFT, duvet: FABRIC_SOFT, headboard: FABRIC, oak: WOOD, plinth: WOOD },
        { mainKnobs: ["oak"], accentKnobs: ["duvet"], softKnobs: ["sheet", "pillow", "duvet"] },
      ),
    ],
  },
  bed_single: {
    catalogId: "bed_single",
    title: "Bed by Polyfork",
    assetIds: ["bed-6e10e8"],
    size: { x: 1.0, y: 1.05, z: 2.25 },
    parts: [
      part(
        "bed-6e10e8",
        createBed,
        { size: "single", colorway: "oak-linen" },
        { sheet: "#FAF8F3", pillow: "#F8F4EF", duvet: "#F3EEE8", headboard: "#ECE7E0", oak: "#B8946A", plinth: "#8A6244" },
        { sheet: FABRIC_SOFT, pillow: FABRIC_SOFT, duvet: FABRIC_SOFT, headboard: FABRIC, oak: WOOD, plinth: WOOD },
        { mainKnobs: ["oak"], accentKnobs: ["duvet"], softKnobs: ["sheet", "pillow", "duvet"] },
      ),
    ],
  },
  wardrobe: {
    catalogId: "wardrobe",
    title: "Wardrobe by Polyfork",
    assetIds: ["wardrobe-f3b2f2"],
    size: { x: 1.0, y: 2.1, z: 0.6 },
    parts: [
      part(
        "wardrobe-f3b2f2",
        createWardrobe,
        { bays: 2, front: "closed", colorway: "plaster-oak" },
        { carcass: "#E3CBA5", doorPaint: "#D2B084", interior: "#8A6244", plinth: "#47423C", glass: "#2E2A26", brass: "#E0C078", clothA: "#F8F4EF", clothB: "#7E9179" },
        { carcass: WOOD, doorPaint: "paint", interior: WOOD, plinth: "metal", glass: "glass", brass: "brass", clothA: FABRIC, clothB: FABRIC },
        { mainKnobs: ["carcass", "doorPaint"] },
      ),
    ],
  },
  desk: {
    catalogId: "desk",
    title: "Office Desk + Office Chair by Polyfork",
    assetIds: ["office-desk-021eb3", "office-chair-7c9874"],
    size: { x: 1.4, y: 0.87, z: 1.3 },
    parts: [
      part(
        "office-desk-021eb3",
        createOfficeDesk,
        { width: 1.4, colorway: "pale-oak-white" },
        { top: "#E3CBA5", carcass: "#D2B084", frame: "#FAF8F3", recess: "#6B4A32" },
        { top: WOOD, carcass: WOOD, frame: "paint", recess: WOOD },
        { mainKnobs: ["top"], accentKnobs: ["frame"] },
      ),
      part(
        "office-chair-7c9874",
        createOfficeChair,
        { colorway: "oak-cream" },
        { wool: "#F8F4EF", timber: "#D2B084", stem: "#E3E6E4", mech: "#8C837A", castor: "#47423C" },
        { wool: FABRIC, timber: WOOD, stem: "metal", mech: "metal", castor: "rubber" },
        { mainKnobs: ["timber"], accentKnobs: ["wool"], position: [0, 0, 0.64], rotationY: Math.PI },
      ),
    ],
  },
  kloset_set: {
    catalogId: "kloset_set",
    title: "Toilet + Vanity Basin Unit by Polyfork",
    assetIds: ["toilet-2edbd9", "vanity-basin-unit-3becd9"],
    size: { x: 1.15, y: 1.03, z: 0.7 },
    parts: [
      part(
        "toilet-2edbd9",
        createToilet,
        { colorway: "porcelain-white" },
        { ceramic: "#FAF8F3", seat: "#F3EEE8", brass: "#E0C078", duct: "#ECE7E0" },
        { ceramic: "ceramic", seat: "plastic", brass: "brass", duct: "plastic" },
        { mainKnobs: ["ceramic"], accentKnobs: ["seat"], position: [-0.375, 0, 0] },
      ),
      part(
        "vanity-basin-unit-3becd9",
        createVanity,
        { width: 0.75, colorway: "oak-brass" },
        { paint: "#D2B084", interior: "#8A6244", ceramic: "#FAF8F3", glaze: "#F8F4EF", watermark: "#F3EEE8", brass: "#C9A24B" },
        { paint: "paint", interior: WOOD, ceramic: "ceramic", glaze: "ceramic", watermark: "ceramic", brass: "brass" },
        { mainKnobs: ["paint"], position: [0.2, 0, -0.1] },
      ),
    ],
  },
  car_city: {
    catalogId: "car_city",
    title: "Compact Hatchback by Polyfork",
    assetIds: ["compact-hatchback-386417"],
    size: { x: 1.97, y: 1.6, z: 4.0 },
    parts: [
      part(
        "compact-hatchback-386417",
        createCar,
        { doors: "5-door", colorway: "grey" },
        { body: "#b58941", glass: "#2f3f52", trim: "#5a544b", liner: "#1b1b1e", tyre: "#322d2c", rim: "#9b9085", headlight: "#edeae3", indicator: "#c25a3d", taillight: "#b83833" },
        { body: "paintClearcoat", glass: "glass", trim: "plastic", liner: "rubber", tyre: "rubber", rim: "metal", headlight: "detail", indicator: "detail", taillight: "detail" },
        { mainKnobs: ["body"], accentKnobs: ["trim"] },
      ),
    ],
  },
  motorbike: {
    catalogId: "motorbike",
    title: "Delivery Moped by Polyfork",
    assetIds: ["delivery-moped-1aa2ce"],
    // CORRECTED 2026-12-07: the old spec height 1.33 is the food-box
    // variant's height (measured 1.330); every plain-skutik variant
    // (cargo=frame/crate, windscreen on/off, any wheelbase) measures
    // 1.254–1.270. cargo stays frame — a plain daily skutik, not a
    // delivery bike — so the height is 1.25, not 1.33.
    size: { x: 0.66, y: 1.25, z: 1.8 },
    parts: [
      part(
        "delivery-moped-1aa2ce",
        createMoped,
        { cargo: "frame", colorway: "cream-white", wheelbase: 1.2 },
        { body: "#3F8A5E", trim: "#F0EFEC", tyre: "#2E3134", rim: "#D8DADD", engine: "#6B7278", seat: "#3C4145", boxShell: "#B5462F", lens: "#E3EDF2", tail: "#D6452F", indicator: "#F0C24B" },
        { body: "paintClearcoat", trim: "paint", tyre: "rubber", rim: "metal", engine: "metal", seat: FABRIC, boxShell: "paint", lens: "detail", tail: "detail", indicator: "detail" },
        { mainKnobs: ["body"], accentKnobs: ["trim"] },
      ),
    ],
  },
  tropical_plant: {
    catalogId: "tropical_plant",
    title: "Floor Houseplant by Polyfork",
    assetIds: ["floor-houseplant-8fad17"],
    // CORRECTED 2026-12-07: measured HD bbox 0.807 × 1.498 × 0.732
    // (was recorded 0.82 × 1.50 × 0.75). No size knob exists on this
    // asset (species=fig is fixed), so the spec/catalog follow the
    // measured size instead of the other way round.
    size: { x: 0.81, y: 1.5, z: 0.73 },
    parts: [
      part(
        "floor-houseplant-8fad17",
        createPlant,
        { species: "fig", colorway: "slate-planter" },
        { leaf: "#3F6440", leafUnder: "#7E9179", stem: "#6B4A32", pot: "#D2B084", soil: "#4E3423" },
        { leaf: "leaf", leafUnder: "leaf", stem: WOOD, pot: "ceramic", soil: "detail" },
        { mainKnobs: ["leaf", "leafUnder"], accentKnobs: ["pot"], softKnobs: ["leaf", "leafUnder"] },
      ),
    ],
  },
  armchair: {
    catalogId: "armchair",
    title: "Lounge Armchair by Polyfork",
    assetIds: ["lounge-armchair-5a72ca"],
    size: { x: 0.75, y: 0.79, z: 0.75 },
    parts: [
      part(
        "lounge-armchair-5a72ca",
        createArmchair,
        { backLine: "tub", colorway: "linen-mustard" },
        { shellOuter: "#ECE7E0", shellInner: "#F8F4EF", cushion: "#D9A02B", leg: "#6B4A32" },
        { shellOuter: FABRIC, shellInner: FABRIC, cushion: FABRIC_SOFT, leg: WOOD },
        { mainKnobs: ["cushion"], accentKnobs: ["shellInner"], softKnobs: ["cushion"] },
      ),
    ],
  },
  dining_chair: {
    catalogId: "dining_chair",
    title: "Dining Chair by Polyfork",
    assetIds: ["dining-chair-530532"],
    size: { x: 0.45, y: 0.86, z: 0.45 },
    parts: [
      part(
        "dining-chair-530532",
        createDiningChair,
        { back: "padded", colorway: "honey-oak-linen" },
        { oak: "#D2B084", leg: "#B8946A", linen: "#F3EEE8", pad: "#F8F4EF" },
        { oak: WOOD, leg: WOOD, linen: FABRIC, pad: FABRIC_SOFT },
        { mainKnobs: ["linen", "pad"], accentKnobs: ["oak", "leg"], softKnobs: ["pad"] },
      ),
    ],
  },
  side_table: {
    catalogId: "side_table",
    title: "Side Table by Polyfork",
    assetIds: ["side-table-2ea5c0"],
    size: { x: 0.49, y: 0.51, z: 0.49 },
    parts: [
      part(
        "side-table-2ea5c0",
        createSideTable,
        { base: "tripod", shape: "round", colorway: "walnut-stone" },
        { metal: "#C9A24B", plate: "#FAF8F3", mark: "#CFC3B0" },
        { metal: "brass", plate: "ceramic", mark: "detail" },
        { mainKnobs: ["plate"], accentKnobs: ["metal"] },
      ),
    ],
  },
  bookcase: {
    catalogId: "bookcase",
    title: "Alcove Bookcase by Polyfork",
    assetIds: ["alcove-bookcase-83894d"],
    size: { x: 1.0, y: 2.2, z: 0.67 },
    parts: [
      part(
        "alcove-bookcase-83894d",
        createBookcase,
        { shelves: 5, colorway: "plaster-oak" },
        { carcass: "#E3CBA5", interior: "#D2B084", bookTeal: "#3E7C86", bookRust: "#C4623F", bookSage: "#7E9179", brass: "#C9A24B" },
        { carcass: WOOD, interior: WOOD, bookTeal: "detail", bookRust: "detail", bookSage: "detail", brass: "brass" },
        { mainKnobs: ["carcass"], accentKnobs: ["interior"] },
      ),
    ],
  },
  sideboard: {
    catalogId: "sideboard",
    title: "Sideboard by Polyfork",
    assetIds: ["sideboard-dd343b"],
    size: { x: 1.5, y: 0.85, z: 0.5 },
    parts: [
      part(
        "sideboard-dd343b",
        createSideboard,
        { bays: 3, colorway: "walnut-smoke" },
        { carcass: "#8A6244", front: "#6B4A32", panel: "#47423C", interior: "#4E3423", legs: "#B8946A", hardware: "#8C837A" },
        { carcass: WOOD, front: WOOD, panel: "paint", interior: WOOD, legs: WOOD, hardware: "metal" },
        { mainKnobs: ["carcass"], accentKnobs: ["front"] },
      ),
    ],
  },
  bedside_table: {
    catalogId: "bedside_table",
    title: "Bedside Table by Polyfork",
    assetIds: ["bedside-table-3f2b80"],
    size: { x: 0.5, y: 0.55, z: 0.45 },
    parts: [
      part(
        "bedside-table-3f2b80",
        createBedsideTable,
        { bay: "drawer", colorway: "pale-oak" },
        { carcass: "#E3CBA5", front: "#D2B084", legs: "#B8946A", interior: "#8A6244", brass: "#C9A24B" },
        { carcass: WOOD, front: WOOD, legs: WOOD, interior: WOOD, brass: "brass" },
        { mainKnobs: ["carcass"], accentKnobs: ["front"] },
      ),
    ],
  },
  chest_drawers: {
    catalogId: "chest_drawers",
    title: "Chest of Drawers by Polyfork",
    assetIds: ["chest-of-drawers-cbe3e7"],
    size: { x: 1.0, y: 0.85, z: 0.61 },
    parts: [
      part(
        "chest-of-drawers-cbe3e7",
        createChest,
        { drawers: 3, width: 1, colorway: "pale-oak" },
        { carcass: "#E3CBA5", front: "#D2B084", legs: "#B8946A", interior: "#8A6244", brass: "#C9A24B" },
        { carcass: WOOD, front: WOOD, legs: WOOD, interior: WOOD, brass: "brass" },
        { mainKnobs: ["carcass"], accentKnobs: ["front"] },
      ),
    ],
  },
  floor_lamp: {
    catalogId: "floor_lamp",
    title: "Arc Floor Lamp by Polyfork",
    assetIds: ["arc-floor-lamp-fa0b5f"],
    // CORRECTED 2026-12-07: width 0.48 belongs to stem=straight
    // (measured 0.483 wide, 1.670 tall). The arc stem at its minimum
    // reach 0.35 still measures 0.817 wide; at the default reach 0.43
    // it is 0.904. Height is fixed by the rebuild knob height=1.70
    // (was the 1.73 default).
    size: { x: 0.9, y: 1.7, z: 0.48 },
    parts: [
      part(
        "arc-floor-lamp-fa0b5f",
        createArcLamp,
        { stem: "arc", height: 1.7, colorway: "brushed-brass" },
        { base: "#6B4A32", brass: "#C9A24B", linen: "#F3EEE8", diffuser: "#ECE7E0", readShade: "#4E3423", switch: "#FAF8F3" },
        { base: WOOD, brass: "brass", linen: FABRIC, diffuser: FABRIC, readShade: FABRIC, switch: "detail" },
        { mainKnobs: ["linen", "diffuser"], accentKnobs: ["brass"] },
      ),
    ],
  },
  area_rug: {
    catalogId: "area_rug",
    title: "Area Rug by Polyfork",
    assetIds: ["area-rug-5c56e2"],
    size: { x: 2.0, y: 0.12, z: 1.5 },
    parts: [
      part(
        "area-rug-5c56e2",
        createAreaRug,
        { size: "small", pattern: "geometric", colorway: "linen-sage" },
        { field: "#F3EEE8", border: "#7E9179", motif: "#B8946A", backing: "#A89A85" },
        { field: FABRIC_SOFT, border: FABRIC_SOFT, motif: FABRIC_SOFT, backing: FABRIC },
        { mainKnobs: ["field"], accentKnobs: ["border"], softKnobs: ["field", "border", "motif"] },
      ),
    ],
  },
  bath_tub: {
    catalogId: "bath_tub",
    title: "Bath by Polyfork",
    assetIds: ["bath-fad968"],
    size: { x: 1.75, y: 0.67, z: 0.75 },
    parts: [
      part(
        "bath-fad968",
        createBath,
        { length: 1.75, install: "built-in", colorway: "oak-panel" },
        { ceramic: "#FAF8F3", enamel: "#F8F4EF", panel: "#D2B084", brass: "#E0C078", water: "#3E7C86", linen: "#ECE7E0" },
        { ceramic: "ceramic", enamel: "ceramic", panel: WOOD, brass: "brass", water: "water", linen: FABRIC },
        { mainKnobs: ["panel"], accentKnobs: ["linen"] },
      ),
    ],
  },
  bar_stool: {
    catalogId: "bar_stool",
    title: "Bar Stool by Polyfork",
    assetIds: ["bar-stool-878f03"],
    size: { x: 0.45, y: 0.8, z: 0.41 },
    parts: [
      part(
        "bar-stool-878f03",
        createBarStool,
        { back: "low", seatHeight: 0.65, colorway: "pale-oak-brass" },
        { oak: "#E3CBA5", brass: "#C9A24B", ferrule: "#E0C078", wool: "#B4AAA0" },
        { oak: WOOD, brass: "brass", ferrule: "brass", wool: FABRIC },
        { mainKnobs: ["wool"], accentKnobs: ["oak"] },
      ),
    ],
  },
  kitchen_island: {
    catalogId: "kitchen_island",
    title: "Kitchen Island by Polyfork",
    assetIds: ["kitchen-island-47f4c8"],
    size: { x: 2.0, y: 0.9, z: 1.0 },
    parts: [
      part(
        "kitchen-island-47f4c8",
        createKitchenIsland,
        { length: 2, colorway: "plaster-oak" },
        { carcass: "#E3CBA5", worktop: "#D2B084", front: "#B8946A", interior: "#8A6244", brass: "#E0C078" },
        { carcass: WOOD, worktop: WOOD, front: "paint", interior: WOOD, brass: "brass" },
        { mainKnobs: ["front"], accentKnobs: ["worktop"] },
      ),
    ],
  },
};

export const POLYFORK_CATALOG_IDS = Object.keys(POLYFORK_FURNITURE_REGISTRY);

export interface PolyforkFurnitureManifestEntry {
  catalogId: string;
  title: string;
  assetIds: string[];
  assetUrls: string[];
  size: { x: number; y: number; z: number };
  license: string;
}

export const POLYFORK_FURNITURE_MANIFEST: Record<string, PolyforkFurnitureManifestEntry> =
  Object.fromEntries(
    Object.values(POLYFORK_FURNITURE_REGISTRY).map((def) => [
      def.catalogId,
      {
        catalogId: def.catalogId,
        title: def.title,
        assetIds: def.assetIds,
        assetUrls: def.assetIds.map((id) => `https://polyfork.dev/asset/${id}`),
        size: def.size,
        license: "Polyfork licence only (NOT CC BY 4.0) — ask Polyfork before public shipment",
      },
    ]),
  );

export interface PolyforkBuildStats {
  catalogId: string;
  baseTris: number;
  hdTris: number;
  size: { x: number; y: number; z: number };
}

/* ------------------------------------------------------------------ */
/* Build (cached templates + clone, LOD 0 / 9.5 m / 19 m)              */
/* ------------------------------------------------------------------ */

interface Template {
  hd: THREE.Group;
  base: THREE.Group;
  low: THREE.Group;
  geometries: THREE.BufferGeometry[];
  baseTris: number;
  hdTris: number;
}

const templateCache = new Map<string, Template>();

function resolvePartKnobs(
  partDef: PolyforkPartDef,
  item: FurnitureItem,
): { knobs: Record<string, unknown>; colorKnobs: Record<string, string> } {
  const knobs: Record<string, unknown> = { ...partDef.knobs };
  const colorKnobs: Record<string, string> = {};
  for (const [name, hex] of Object.entries(partDef.colorKnobs)) {
    let value = hex;
    if (partDef.mainKnobs?.includes(name)) value = item.colorHex;
    else if (partDef.accentKnobs?.includes(name) && item.accentHex) {
      value = item.accentHex;
    }
    knobs[name] = value;
    colorKnobs[name] = value;
  }
  return { knobs, colorKnobs };
}

function buildTemplate(
  def: PolyforkFurnitureDef,
  item: FurnitureItem,
  palette: MaterialPalette | null,
): Template {
  const hd = new THREE.Group();
  const base = new THREE.Group();
  const low = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  let baseTris = 0;
  let hdTris = 0;

  for (const partDef of def.parts) {
    const { knobs, colorKnobs } = resolvePartKnobs(partDef, item);
    const asset = partDef.create(knobs);
    // Re-centre the part on its measured bbox centre (x/z only; y stays
    // at 0 so wall fixtures keep their own origin_y). The upgraded
    // groups are built in asset-local space and re-centred by the same
    // offset in `wrapLevel` below.
    const box = new THREE.Box3().setFromObject(asset);
    const center = box.getCenter(new THREE.Vector3());

    const upgraded = upgradePolyforkPart(asset, {
      knobs: colorKnobs,
      zoneRoles: partDef.zoneRoles,
      softKnobs: partDef.softKnobs,
      palette,
    });
    // The upgraded groups are in asset-local space; re-apply the same
    // centring + placement by wrapping them identically.
    const wrapLevel = (level: THREE.Group): THREE.Group => {
      const w = new THREE.Group();
      level.position.set(-center.x, 0, -center.z);
      w.add(level);
      if (partDef.position) {
        w.position.set(partDef.position[0], partDef.position[1], partDef.position[2]);
      }
      if (partDef.rotationY) w.rotation.y = partDef.rotationY;
      return w;
    };
    hd.add(wrapLevel(upgraded.hd));
    base.add(wrapLevel(upgraded.base));
    low.add(wrapLevel(upgraded.low));
    geometries.push(...upgraded.geometries);
    baseTris += upgraded.baseTris;
    hdTris += upgraded.hdTris;
  }

  return { hd, base, low, geometries, baseTris, hdTris };
}

/**
 * Build a furniture item as a 3-level THREE.LOD (HD / base / low box).
 * Templates are built once per (catalogId + colours) and cloned
 * afterwards — clones share geometries and materials.
 * Returns null when the catalogId has no Polyfork definition.
 */
export function buildPolyforkFurniture(
  item: FurnitureItem,
  palette: MaterialPalette | null,
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[],
): THREE.LOD | null {
  const def = POLYFORK_FURNITURE_REGISTRY[item.catalogId];
  if (!def) return null;
  const key = `${item.catalogId}|${item.colorHex.toLowerCase()}|${(item.accentHex ?? "").toLowerCase()}`;
  let tpl = templateCache.get(key);
  if (!tpl) {
    tpl = buildTemplate(def, item, palette);
    templateCache.set(key, tpl);
    disposables.push(...tpl.geometries);
  }
  const lod = new THREE.LOD();
  lod.addLevel(tpl.hd.clone(), 0);
  lod.addLevel(tpl.base.clone(), 9.5);
  lod.addLevel(tpl.low.clone(), 19);
  return lod;
}

/** Measured base/HD triangle counts + bbox for every registered item. */
export function measurePolyforkFurniture(
  palette: MaterialPalette | null,
  colorHex = "#d8d1c5",
  accentHex = "#7c9473",
): PolyforkBuildStats[] {
  const out: PolyforkBuildStats[] = [];
  for (const def of Object.values(POLYFORK_FURNITURE_REGISTRY)) {
    const item: FurnitureItem = {
      id: `measure-${def.catalogId}`,
      catalogId: def.catalogId,
      name: def.title,
      category: "decor",
      position: { x: 0, y: 0, z: 0 },
      size: def.size,
      rotationY: 0,
      colorHex,
      accentHex,
    };
    const key = `${def.catalogId}|${colorHex.toLowerCase()}|${accentHex.toLowerCase()}`;
    let tpl = templateCache.get(key);
    if (!tpl) {
      tpl = buildTemplate(def, item, palette);
      templateCache.set(key, tpl);
    }
    const box = new THREE.Box3().setFromObject(tpl.hd);
    const size = box.getSize(new THREE.Vector3());
    out.push({
      catalogId: def.catalogId,
      baseTris: tpl.baseTris,
      hdTris: tpl.hdTris,
      size: { x: size.x, y: size.y, z: size.z },
    });
  }
  return out;
}
