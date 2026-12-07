import type { FurnitureCategory, HvacType, LightType, Vec3 } from "@/lib/model/types";

export interface FurnitureCatalogEntry {
  catalogId: string;
  name: string;
  category: FurnitureCategory;
  defaultSize: Vec3;
  colorHex: string;
  accentHex?: string;
  description: string;
  swatches: { name: string; hex: string }[];
  /** Polyfork asset id(s) backing this item (see src/lib/scene/polyforkAssets.ts). */
  polyforkAssetId?: string;
  /** Fixed Polyfork knobs for this item (geometry / colourway). */
  polyforkKnobs?: Record<string, unknown>;
}

export const FURNITURE_CATALOG: FurnitureCatalogEntry[] = [
  {
    catalogId: "sofa_l",
    name: "Sofa L Tropis",
    category: "seating",
    defaultSize: { x: 2.0, y: 0.96, z: 1.75 },
    colorHex: "#d8d1c5",
    accentHex: "#7c9473",
    description: "Sofa L linen dengan kaki kayu jati",
    swatches: [
      { name: "Oat Linen", hex: "#d8d1c5" },
      { name: "Sage Leaf", hex: "#7c9473" },
      { name: "Terracotta", hex: "#b86b52" },
      { name: "Charcoal", hex: "#4a4e54" },
    ],
    polyforkAssetId: "sofa-9c0e7e",
    polyforkKnobs: { seats: 2, chaise: true, colorway: "oat-wool" },
  },
  {
    catalogId: "sofa_2",
    name: "Sofa 2 Dudukan",
    category: "seating",
    defaultSize: { x: 2.0, y: 0.96, z: 1.0 },
    colorHex: "#c9bba6",
    accentHex: "#8d623b",
    description: "Sofa ruang tamu / ruang santai kompak",
    swatches: [
      { name: "Warm Sand", hex: "#c9bba6" },
      { name: "Teak & Cream", hex: "#e4ddd0" },
      { name: "Forest Moss", hex: "#5f745c" },
    ],
    polyforkAssetId: "sofa-9c0e7e",
    polyforkKnobs: { seats: 2, chaise: false, colorway: "oat-wool" },
  },
  {
    catalogId: "coffee_table",
    name: "Meja Kopi Jati",
    category: "table",
    defaultSize: { x: 1.2, y: 0.4, z: 0.6 },
    colorHex: "#9b6b43",
    description: "Meja tamu kayu jati solid berpinggul halus",
    swatches: [
      { name: "Jati Natural", hex: "#9b6b43" },
      { name: "Walnut Gelap", hex: "#5a3c24" },
      { name: "Putih Oak", hex: "#d8c3a5" },
    ],
    polyforkAssetId: "coffee-table-acc698",
    polyforkKnobs: { length: 1.2, legStyle: "hairpin" },
  },
  {
    catalogId: "tv_console",
    name: "Credenza & TV 55\"",
    category: "decor",
    defaultSize: { x: 2.0, y: 1.27, z: 0.5 },
    colorHex: "#7c5231",
    accentHex: "#202428",
    description: "Kabinet TV kayu jati dengan layar tipis",
    swatches: [
      { name: "Jati Hangat", hex: "#7c5231" },
      { name: "Oak Muda", hex: "#c4a379" },
      { name: "Graphite", hex: "#3c4046" },
    ],
    polyforkAssetId: "low-media-unit-645e61",
    polyforkKnobs: { width: 2 },
  },
  {
    catalogId: "dining_table",
    name: "Meja Makan 4-6 Kursi",
    category: "table",
    defaultSize: { x: 1.5, y: 0.86, z: 1.8 },
    colorHex: "#94643b",
    accentHex: "#e6dfd3",
    description: "Meja makan keluarga lengkap dengan kursi",
    swatches: [
      { name: "Jati Solid", hex: "#94643b" },
      { name: "Oak Terang", hex: "#cca97e" },
    ],
    polyforkAssetId: "dining-table-7af83a",
    polyforkKnobs: { seats: 5 },
  },
  {
    catalogId: "kitchen_l",
    name: "Kitchen Set L-Shape",
    category: "kitchen",
    defaultSize: { x: 2.0, y: 2.6, z: 1.5 },
    colorHex: "#f0ece3",
    accentHex: "#555d63",
    description: "Meja dapur top granite + sink + kompor 2 tungku",
    swatches: [
      { name: "Ivory & Granite", hex: "#f0ece3" },
      { name: "Sage Matte", hex: "#8da187" },
      { name: "Walnut Modern", hex: "#6b4a32" },
    ],
    polyforkAssetId: "base-cabinet-run-71d050",
    polyforkKnobs: { width: 2, bay: "doors" },
  },
  {
    catalogId: "fridge",
    name: "Kulkas 2 Pintu",
    category: "kitchen",
    defaultSize: { x: 0.6, y: 1.9, z: 0.65 },
    colorHex: "#aeb5bc",
    description: "Lemari es inverter dua pintu",
    swatches: [
      { name: "Brushed Silver", hex: "#aeb5bc" },
      { name: "Matte Black", hex: "#2d3035" },
    ],
    polyforkAssetId: "fridge-freezer-fb9b5a",
    polyforkKnobs: { colorway: "brushed-steel", front: "freestanding", swing: "shut" },
  },
  {
    catalogId: "bed_queen",
    name: "Ranjang Queen (160×200)",
    category: "bed",
    defaultSize: { x: 1.5, y: 1.05, z: 2.25 },
    colorHex: "#8c613c",
    accentHex: "#f4f1ea",
    description: "Tempat tidur utama kayu jati dengan sprei katun linen",
    swatches: [
      { name: "Linen Putih", hex: "#f4f1ea" },
      { name: "Sage Tropis", hex: "#92a48a" },
      { name: "Terracotta", hex: "#c47d64" },
    ],
    polyforkAssetId: "bed-6e10e8",
    polyforkKnobs: { size: "double" },
  },
  {
    catalogId: "bed_single",
    name: "Ranjang Single / Anak (120×200)",
    category: "bed",
    defaultSize: { x: 1.0, y: 1.05, z: 2.25 },
    colorHex: "#9e734e",
    accentHex: "#dce5ea",
    description: "Tempat tidur anak/tamu ukuran 120×200 cm",
    swatches: [
      { name: "Biru Pucat", hex: "#dce5ea" },
      { name: "Krem Hangat", hex: "#ede5d6" },
      { name: "Olive Muda", hex: "#b4c1a5" },
    ],
    polyforkAssetId: "bed-6e10e8",
    polyforkKnobs: { size: "single" },
  },
  {
    catalogId: "wardrobe",
    name: "Lemari Pakaian",
    category: "storage",
    defaultSize: { x: 1.0, y: 2.1, z: 0.6 },
    colorHex: "#a87e55",
    description: "Lemari pakaian 2-3 pintu kayu rotan/HPL",
    swatches: [
      { name: "Jati Rotan", hex: "#a87e55" },
      { name: "Putih Doff", hex: "#eceae4" },
    ],
    polyforkAssetId: "wardrobe-f3b2f2",
    polyforkKnobs: { bays: 2, front: "closed" },
  },
  {
    catalogId: "desk",
    name: "Meja Kerja & Kursi",
    category: "table",
    defaultSize: { x: 1.4, y: 0.87, z: 1.3 },
    colorHex: "#a87e55",
    accentHex: "#3e4247",
    description: "Meja belajar/kerja dengan kursi ergonomis",
    swatches: [
      { name: "Oak Natural", hex: "#c39d72" },
      { name: "Walnut", hex: "#6a482f" },
    ],
    polyforkAssetId: "office-desk-021eb3",
    polyforkKnobs: { width: 1.4 },
  },
  {
    catalogId: "kloset_set",
    name: "Kloset Duduk + Wastafel",
    category: "sanitary",
    defaultSize: { x: 1.15, y: 1.03, z: 0.7 },
    colorHex: "#f7f7f5",
    description: "Kloset keramik dual-flush hemat air",
    swatches: [{ name: "Keramik Putih", hex: "#f7f7f5" }],
    polyforkAssetId: "toilet-2edbd9",
    polyforkKnobs: {},
  },
  {
    catalogId: "car_city",
    name: "Mobil Keluarga (LCGC/MPV)",
    category: "vehicle",
    defaultSize: { x: 1.97, y: 1.6, z: 4.0 },
    colorHex: "#d6dade",
    accentHex: "#202428",
    description: "Referensi skala parkir carport 3,5×4,5 m",
    swatches: [
      { name: "Silver Metalik", hex: "#d6dade" },
      { name: "Putih Mutiara", hex: "#f2f4f6" },
      { name: "Abu Grafit", hex: "#4d5359" },
    ],
    polyforkAssetId: "compact-hatchback-386417",
    polyforkKnobs: { doors: "5-door", colorway: "grey" },
  },
  {
    catalogId: "motorbike",
    name: "Sepeda Motor Skutik",
    category: "vehicle",
    defaultSize: { x: 0.66, y: 1.25, z: 1.8 },
    colorHex: "#2f353b",
    accentHex: "#c95b3c",
    description: "Motor harian di carport samping mobil",
    swatches: [
      { name: "Hitam Matte", hex: "#2f353b" },
      { name: "Merah Marun", hex: "#8e3429" },
    ],
    polyforkAssetId: "delivery-moped-1aa2ce",
    polyforkKnobs: { cargo: "frame", colorway: "cream-white", wheelbase: 1.2 },
  },
  {
    catalogId: "tropical_plant",
    name: "Pot Tanaman Tropis (Monstera/Palem)",
    category: "plant",
    defaultSize: { x: 0.81, y: 1.5, z: 0.73 },
    colorHex: "#4f7a47",
    accentHex: "#b86b52",
    description: "Tanaman hias pot terakota untuk taman/balkon/void",
    swatches: [{ name: "Daun Hijau Tropis", hex: "#4f7a47" }],
    polyforkAssetId: "floor-houseplant-8fad17",
    polyforkKnobs: { species: "fig" },
  },
  {
    catalogId: "armchair",
    name: "Kursi Lengan Santai",
    category: "seating",
    defaultSize: { x: 0.75, y: 0.79, z: 0.75 },
    colorHex: "#d9a02b",
    accentHex: "#ece7e0",
    description: "Kursi lengan santai berlapis kain dengan bantal empuk",
    swatches: [
      { name: "Mustard Linen", hex: "#d9a02b" },
      { name: "Sage Leaf", hex: "#7c9473" },
      { name: "Terracotta", hex: "#b86b52" },
    ],
    polyforkAssetId: "lounge-armchair-5a72ca",
    polyforkKnobs: { backLine: "tub" },
  },
  {
    catalogId: "dining_chair",
    name: "Kursi Makan",
    category: "seating",
    defaultSize: { x: 0.45, y: 0.86, z: 0.45 },
    colorHex: "#f3eee8",
    accentHex: "#d2b084",
    description: "Kursi makan berlapis kain dengan rangka kayu oak",
    swatches: [
      { name: "Linen Krem", hex: "#f3eee8" },
      { name: "Sage Leaf", hex: "#7c9473" },
    ],
    polyforkAssetId: "dining-chair-530532",
    polyforkKnobs: { back: "padded" },
  },
  {
    catalogId: "side_table",
    name: "Meja Samping",
    category: "table",
    defaultSize: { x: 0.49, y: 0.51, z: 0.49 },
    colorHex: "#e8e2d6",
    accentHex: "#c9a24b",
    description: "Meja samping bundar kaki tripod kuningan",
    swatches: [
      { name: "Putih Batu", hex: "#e8e2d6" },
      { name: "Walnut Gelap", hex: "#5a3c24" },
    ],
    polyforkAssetId: "side-table-2ea5c0",
    polyforkKnobs: { base: "tripod", shape: "round" },
  },
  {
    catalogId: "bookcase",
    name: "Rak Buku Alcove",
    category: "storage",
    defaultSize: { x: 1.0, y: 2.2, z: 0.67 },
    colorHex: "#e3cba5",
    accentHex: "#7e9179",
    description: "Rak buku alcove 5 susun dengan aksen kuningan",
    swatches: [
      { name: "Oak Muda", hex: "#e3cba5" },
      { name: "Walnut Gelap", hex: "#8a6244" },
    ],
    polyforkAssetId: "alcove-bookcase-83894d",
    polyforkKnobs: { shelves: 5 },
  },
  {
    catalogId: "sideboard",
    name: "Sideboard Ruang Makan",
    category: "storage",
    defaultSize: { x: 1.5, y: 0.85, z: 0.5 },
    colorHex: "#8a6244",
    accentHex: "#6b4a32",
    description: "Sideboard 3 bay pintu geser untuk ruang makan",
    swatches: [
      { name: "Walnut Smoke", hex: "#8a6244" },
      { name: "Oak Muda", hex: "#c4a379" },
    ],
    polyforkAssetId: "sideboard-dd343b",
    polyforkKnobs: { bays: 3 },
  },
  {
    catalogId: "bedside_table",
    name: "Nakas / Meja Samping Ranjang",
    category: "storage",
    defaultSize: { x: 0.5, y: 0.55, z: 0.45 },
    colorHex: "#e3cba5",
    accentHex: "#d2b084",
    description: "Nakas berlaci untuk samping tempat tidur",
    swatches: [
      { name: "Oak Muda", hex: "#e3cba5" },
      { name: "Putih Doff", hex: "#eceae4" },
    ],
    polyforkAssetId: "bedside-table-3f2b80",
    polyforkKnobs: { bay: "drawer" },
  },
  {
    catalogId: "chest_drawers",
    name: "Lemari Laci / Chest",
    category: "storage",
    defaultSize: { x: 1.0, y: 0.85, z: 0.61 },
    colorHex: "#e3cba5",
    accentHex: "#d2b084",
    description: "Lemari laci 3 susun kayu oak",
    swatches: [
      { name: "Oak Muda", hex: "#e3cba5" },
      { name: "Walnut Gelap", hex: "#8a6244" },
    ],
    polyforkAssetId: "chest-of-drawers-cbe3e7",
    polyforkKnobs: { drawers: 3, width: 1 },
  },
  {
    catalogId: "floor_lamp",
    name: "Lampu Lantai Arc",
    category: "decor",
    defaultSize: { x: 0.9, y: 1.7, z: 0.48 },
    colorHex: "#f3eee8",
    accentHex: "#c9a24b",
    description: "Lampu lantai lengkung kuningan dengan kap linen",
    swatches: [
      { name: "Linen Krem", hex: "#f3eee8" },
      { name: "Sage Leaf", hex: "#7c9473" },
    ],
    polyforkAssetId: "arc-floor-lamp-fa0b5f",
    polyforkKnobs: { stem: "arc", height: 1.7 },
  },
  {
    catalogId: "area_rug",
    name: "Karpet Area",
    category: "decor",
    defaultSize: { x: 2.0, y: 0.12, z: 1.5 },
    colorHex: "#f3eee8",
    accentHex: "#7e9179",
    description: "Karpet area motif geometris tepi sage",
    swatches: [
      { name: "Linen Sage", hex: "#f3eee8" },
      { name: "Terracotta", hex: "#c47d64" },
    ],
    polyforkAssetId: "area-rug-5c56e2",
    polyforkKnobs: { size: "small", pattern: "geometric" },
  },
  {
    catalogId: "bath_tub",
    name: "Bak Mandi / Bathtub",
    category: "sanitary",
    defaultSize: { x: 1.75, y: 0.67, z: 0.75 },
    colorHex: "#d2b084",
    accentHex: "#faf8f3",
    description: "Bak mandi built-in panel kayu dengan keran kuningan",
    swatches: [
      { name: "Oak Panel", hex: "#d2b084" },
      { name: "Walnut Gelap", hex: "#6b4a32" },
    ],
    polyforkAssetId: "bath-fad968",
    polyforkKnobs: { length: 1.75, install: "built-in" },
  },
  {
    catalogId: "bar_stool",
    name: "Kursi Bar / Stool Dapur",
    category: "seating",
    defaultSize: { x: 0.45, y: 0.8, z: 0.41 },
    colorHex: "#b4aaa0",
    accentHex: "#e3cba5",
    description: "Kursi bar rendah berlapis wol untuk island dapur",
    swatches: [
      { name: "Wol Abu", hex: "#b4aaa0" },
      { name: "Krem Hangat", hex: "#ede5d6" },
    ],
    polyforkAssetId: "bar-stool-878f03",
    polyforkKnobs: { back: "low", seatHeight: 0.65 },
  },
  {
    catalogId: "kitchen_island",
    name: "Kitchen Island",
    category: "kitchen",
    defaultSize: { x: 2.0, y: 0.9, z: 1.0 },
    colorHex: "#b8946a",
    accentHex: "#d2b084",
    description: "Kitchen island 2 m dengan top kayu dan rak kuningan",
    swatches: [
      { name: "Oak Natural", hex: "#b8946a" },
      { name: "Sage Matte", hex: "#8da187" },
    ],
    polyforkAssetId: "kitchen-island-47f4c8",
    polyforkKnobs: { length: 2 },
  },
];

export interface HvacCatalogEntry {
  type: HvacType;
  name: string;
  pkRating?: 0.5 | 1 | 1.5 | 2;
  flowRateM3h: number;
  coolingCapacityW: number;
  powerW: number;
  setpointC: number;
  defaultElevationM: number;
  notes: string;
}

export const HVAC_CATALOG: HvacCatalogEntry[] = [
  {
    type: "ac_split",
    name: "AC Split Inverter 0.5 PK",
    pkRating: 0.5,
    flowRateM3h: 420,
    coolingCapacityW: 1465,
    powerW: 360,
    setpointC: 24,
    defaultElevationM: 2.35,
    notes: "Cocok untuk kamar tidur 7–11 m²",
  },
  {
    type: "ac_split",
    name: "AC Split Inverter 1 PK",
    pkRating: 1,
    flowRateM3h: 580,
    coolingCapacityW: 2638,
    powerW: 720,
    setpointC: 24,
    defaultElevationM: 2.35,
    notes: "Cocok untuk kamar utama / ruang kerja 12–18 m²",
  },
  {
    type: "ac_split",
    name: "AC Split Inverter 1.5 PK",
    pkRating: 1.5,
    flowRateM3h: 780,
    coolingCapacityW: 3517,
    powerW: 1050,
    setpointC: 24,
    defaultElevationM: 2.45,
    notes: "Cocok untuk ruang keluarga / open plan 20–30 m²",
  },
  {
    type: "ceiling_fan",
    name: "Kipas Plafon Tropis (Ceiling Fan)",
    flowRateM3h: 2200,
    coolingCapacityW: 0,
    powerW: 48,
    setpointC: 26,
    defaultElevationM: 2.88,
    notes: "Menciptakan efek sejuk -2 hingga -3°C lewat kecepatan udara",
  },
  {
    type: "stand_fan",
    name: "Kipas Angin Berdiri",
    flowRateM3h: 1350,
    coolingCapacityW: 0,
    powerW: 45,
    setpointC: 27,
    defaultElevationM: 0.0,
    notes: "Fleksibel diletakkan di lantai & diarahkan ke bukaan/area duduk",
  },
  {
    type: "wall_fan",
    name: "Kipas Angin Dinding",
    flowRateM3h: 1550,
    coolingCapacityW: 0,
    powerW: 50,
    setpointC: 27,
    defaultElevationM: 2.0,
    notes: "Tempel langsung di permukaan dinding mana saja untuk mendorong sirkulasi udara",
  },
  {
    type: "exhaust_fan",
    name: "Exhaust Fan KM / Dapur",
    flowRateM3h: 260,
    coolingCapacityW: 0,
    powerW: 28,
    setpointC: 27,
    defaultElevationM: 2.65,
    notes: "Membuang kelembapan & bau ke void/area luar",
  },
];

export interface LightCatalogEntry {
  type: LightType;
  name: string;
  lumens: number;
  colorTempK: number;
  beamAngleDeg: number;
  defaultElevationM: number;
}

export const LIGHT_CATALOG: LightCatalogEntry[] = [
  { type: "ceiling", name: "Downlight LED Plafon 12W", lumens: 1080, colorTempK: 4000, beamAngleDeg: 110, defaultElevationM: 3.08 },
  { type: "pendant", name: "Lampu Gantung Ruang Makan", lumens: 900, colorTempK: 3000, beamAngleDeg: 100, defaultElevationM: 2.35 },
  { type: "wall", name: "Lampu Dinding Fasad / Teras", lumens: 700, colorTempK: 3000, beamAngleDeg: 90, defaultElevationM: 2.2 },
  { type: "spot", name: "Spotlight Aksen Hangat", lumens: 650, colorTempK: 2700, beamAngleDeg: 45, defaultElevationM: 3.05 },
  { type: "strip", name: "LED Strip Tangga / Plafon", lumens: 800, colorTempK: 3000, beamAngleDeg: 150, defaultElevationM: 2.95 },
  { type: "garden", name: "Lampu Taman Bollard", lumens: 500, colorTempK: 3000, beamAngleDeg: 120, defaultElevationM: 0.45 },
];

export const PAINT_SWATCHES = [
  { hex: "#f2ece1", name: "Ivory Kapur Hangat" },
  { hex: "#ccd8c2", name: "Sage Hijau Tropis" },
  { hex: "#d8b294", name: "Terakota Pasir" },
  { hex: "#d9cfc1", name: "Greige Semen Halus" },
  { hex: "#bdd2e2", name: "Biru Langit Pucat" },
  { hex: "#e9e6df", name: "Putih Alabaster" },
];

export const ROOF_SWATCHES = [
  { hex: "#363b40", name: "Charcoal Zincalume" },
  { hex: "#4d555e", name: "Slate Metal" },
  { hex: "#7e463b", name: "Terracotta Clay" },
  { hex: "#2f3d37", name: "Deep Moss Metal" },
];
