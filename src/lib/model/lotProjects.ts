import { polygonCentroid } from "@/lib/geometry/rooms";
import { FURNITURE_CATALOG } from "./catalog";
import { createDefaultProject, door, vent, wall, win } from "./defaultProject";
import type { FurnitureItem, Level, Project, Room, Vec2 } from "./types";

export const LOTS = [
  { width: 5, id: "rumah-5x17-surabaya", floors: 2 },
  { width: 8, id: "rumah-8x17-surabaya", floors: 1 },
] as const;

function rect(x: number, z: number, right: number, back: number): Vec2[] {
  return [{ x, z }, { x: right, z }, { x: right, z: back }, { x, z: back }];
}

function room(id: string, name: string, program: Room["program"], polygon: Vec2[], floorMaterialId = "tile_40_cream"): Room {
  return { id, name, program, polygon, floorMaterialId, ceilingHeight: 3 };
}

function item(id: string, catalogId: string, x: number, z: number, turns = 0, size?: [number, number]): FurnitureItem {
  const { name, category, defaultSize, colorHex, accentHex } = FURNITURE_CATALOG.find(f => f.catalogId === catalogId)!;
  return {
    id, catalogId, name, category, colorHex, accentHex,
    position: { x, y: 0, z }, rotationY: turns * Math.PI / 2,
    size: size ? { x: size[0], y: defaultSize.y, z: size[1] } : { ...defaultSize },
  };
}

// Looking in from the street, x runs left to right and z runs front to back.
// Left depth chain 3 + 2 + 3 + 3.5 + 3.5 + 2. Right chain 5 + 3 + 3.5 + 3.5 + 2.
function gardenHouse(): Level {
  const rooms = [
    room("taman-depan", "Taman Depan", "garden", rect(0, 0, 4, 3), "grass_tropical"),
    room("teras", "Teras Depan", "circulation", rect(0, 3, 4, 5), "wood_deck"),
    room("carport", "Carport", "carport", rect(4, 0, 8, 5), "carport_stone"),
    room("tamu", "R. Tamu", "living", rect(0, 5, 4, 8)),
    room("utama", "R. Tidur Utama", "bedroom", rect(4, 5, 8, 8), "tile_wood_warm"),
    room("tidur-1", "R. Tidur 1", "bedroom", rect(0, 8, 3, 11.5), "tile_wood_warm"),
    room("tidur-2", "R. Tidur 2", "bedroom", rect(0, 11.5, 3, 15), "tile_wood_warm"),
    room("keluarga", "R. Keluarga", "living", [
      { x: 3, z: 8 }, { x: 6, z: 8 }, { x: 6, z: 11.5 },
      { x: 5.35, z: 11.5 }, { x: 5.35, z: 14.5 }, { x: 3, z: 14.5 },
    ]),
    room("makan", "R. Makan", "dining", rect(6, 8, 8, 11.5)),
    room("dapur", "Dapur", "kitchen", [
      { x: 5.35, z: 11.5 }, { x: 8, z: 11.5 }, { x: 8, z: 15 },
      { x: 6, z: 15 }, { x: 6, z: 14.5 }, { x: 5.35, z: 14.5 },
    ]),
    room("wc-belakang", "Toilet Belakang", "bathroom", rect(6, 15, 8, 17), "tile_30_grey"),
    room("cuci", "R. Cuci", "service", rect(4, 15, 6, 17), "tile_30_grey"),
    room("teras-belakang", "Teras Belakang", "circulation", rect(3, 14.5, 6, 15), "wood_deck"),
    room("taman-belakang", "Taman Belakang", "garden", rect(0, 15, 4, 17), "grass_tropical"),
  ];
  const walls = [
    wall("kiri", "Batas Kiri", 0.05, 5, 0.05, 15, true, [], { partyWallSide: "left" }),
    wall("kanan", "Batas Kanan", 7.95, 5, 7.95, 16.95, true, [], { partyWallSide: "right" }),
    wall("depan", "Fasad Depan", 0.05, 5, 7.95, 5, true, [
      win("j-tamu", 0.85, 1, 1.6, 0.65, "Jendela Tamu"),
      door("masuk", 2.05, 1.15, "Pintu Utama"),
      win("j-utama", 5.35, 1.65, 1.5, 0.8, "Jendela Utama"),
    ]),
    wall("utama", "Pemisah Tamu", 4, 5, 4, 8, false),
    wall("depan-utama", "Akses Kamar Utama", 4, 8, 7.95, 8, false, [door("p-utama", 0.65, 0.9, "Kamar Utama", -1)]),
    wall("tamu", "Ruang Tamu", 0.05, 8, 3, 8, false),
    wall("tengah", "Pemisah Kamar", 0.05, 11.5, 3, 11.5, false),
    wall("kamar", "Akses Kamar", 3, 8, 3, 15, false, [
      door("p-1", 0.7, 0.85, "Kamar 1"), door("p-2", 4.2, 0.85, "Kamar 2"),
    ]),
    wall("dapur", "Belakang Dapur", 6, 15, 7.95, 15, false, [door("p-wc-b", 0.57, 0.8, "Toilet Belakang")]),
    wall("sisi-teras", "Sisi Teras", 6, 14.5, 6, 15, true),
    wall("wc-belakang", "Toilet Belakang", 6, 15, 6, 16.95, false, [vent("v-wc", 1, 0.75, 2.3, "Roster Toilet")]),
    wall("cuci", "Ruang Cuci", 4, 15, 6, 15, true, [vent("v-cuci", 1, 0.85, 2.3, "Roster Ruang Cuci")]),
    wall("cuci-kiri", "Akses Cuci", 4, 15, 4, 16.95, true, [door("p-cuci", 0.65, 0.85, "Ruang Cuci", -1)]),
    wall("kamar-belakang", "Kamar ke Taman", 0.05, 15, 3, 15, true, [win("j-2", 1.45, 1.45, 1.5, 0.85, "Kamar 2")]),
    wall("keluarga", "Akses Taman", 3, 14.5, 6, 14.5, true, [
      door("p-taman", 0.56, 0.86, "Taman Belakang"), win("j-keluarga", 1.72, 1.08, 1.9, 0.4, "Ruang Keluarga"),
    ]),
    wall("belakang", "Batas Belakang", 0.05, 16.95, 4, 16.95, true, [], { height: 2.1 }),
    wall("belakang-servis", "Belakang Cuci dan Toilet", 4, 16.95, 7.95, 16.95, true),
    wall("pagar", "Batas Taman", 0.05, 15, 0.05, 16.95, true, [], { height: 2.1, partyWallSide: "left" }),
  ];
  const lights = rooms.filter(r => r.program !== "garden" && r.id !== "teras-belakang").map(r => {
    const { x, z } = polygonCentroid(r.polygon);
    return {
      id: "lampu-" + r.id, name: "Lampu " + r.name, type: "ceiling" as const,
      position: { x, y: 3, z },
      lumens: r.program === "living" ? 2000 : 1100, colorTempK: 3500, beamAngleDeg: 110, dimmer: 1, on: true,
    };
  });
  return {
    id: "lt1", index: 0, name: "Lantai 1", height: 3.6, elevation: 0, rooms, walls,
    slabs: rooms.map(r => ({
      id: "s-" + r.id, name: r.name, polygon: r.polygon.map(p => ({ ...p })), materialId: r.floorMaterialId, thickness: 0.12,
    })),
    stairs: [], hvac: [], lights,
    mepPoints: [
      { id: "meter", kind: "meter_air", label: "Meter Air", x: 0.3, y: 0.25, z: 0.4 },
      { id: "mcb", kind: "panel_mcb", label: "Panel MCB", x: 0.2, y: 1.55, z: 5.1 },
      { id: "kran", kind: "kran", label: "Kran Cuci", x: 5.8, y: 1, z: 16 },
      { id: "drain", kind: "drain", label: "Drain Cuci", x: 5.1, y: 0, z: 16 },
    ],
    furniture: [
      item("mobil", "car_city", 6, 2.5, 0, [1.9, 4.35]),
      item("sofa", "sofa_2", 1.58, 7.37, 0, [2.2, 0.9]),
      item("meja", "coffee_table", 1.55, 6.4, 0, [1, 0.45]),
      item("kursi", "armchair", 0.58, 6.15, 1, [0.75, 0.8]),
      item("kasur-utama", "bed_queen", 6.85, 6.5, 1, [1.6, 2.05]),
      item("lemari-utama", "wardrobe", 4.42, 6.05, 1, [1.6, 0.55]),
      item("kasur-1", "bed_queen", 1.55, 10.3, 0, [1.6, 2]),
      item("lemari-1", "wardrobe", 1, 8.39, 0, [1.7, 0.55]),
      item("kasur-2", "bed_queen", 1.18, 13.53, -1, [1.6, 2]),
      item("lemari-2", "wardrobe", 1, 11.9, 0, [1.7, 0.55]),
      // Polyfork fronts face local +Z. The sofa faces the street (-Z), TV faces the sofa.
      item("sofa-keluarga", "sofa_2", 5.23, 11.18, 2),
      item("meja-keluarga", "coffee_table", 5.55, 9.9, 0, [1.1, 0.52]),
      item("tv", "tv_console", 6.18, 8.33),
      item("meja-makan", "dining_table", 7.04, 10.12),
      item("dapur", "kitchen_l", 7.12, 12.96, -1),
      item("kulkas", "fridge", 7.52, 14.45, -1),
      item("wc-belakang", "kloset_set", 7.48, 16, -1, [1.05, 0.75]),
      item("cuci", "sideboard", 5.58, 16, -1, [1.6, 0.7]),
      {
        id: "sekat-dapur", catalogId: "timber_screen", category: "decor", name: "Sekat Kisi Kayu",
        position: { x: 5.35, y: 0, z: 13.55 }, size: { x: 1.8, y: 3, z: 0.1 },
        rotationY: -Math.PI / 2, colorHex: "#85502e",
      },
      ...[[0.7, 0.75], [1.85, 0.6], [2.15, 2.45], [0.7, 16], [2, 16.4], [1.3, 15.5]].map(
        ([x, z], i) => item("tanaman-" + i, "tropical_plant", x!, z!),
      ),
    ],
  };
}

export function createLotProject(width: number): Project {
  const project = createDefaultProject();
  if (width === 5) return project;
  if (width !== 8) throw new Error("Lebar kavling tidak didukung");
  project.id = LOTS[1].id;
  project.name = "Rumah Taman 8×17 m (1 Lantai, 3 KT) — Surabaya";
  project.site.width = width;
  project.levels = [gardenHouse()];
  return project;
}

// Only update the untouched first release of the 8×17 template on autosave load.
// File imports and snapshots always retain the layout that was explicitly saved.
export function refreshGardenTemplate(project: Project): Project {
  const floor = project.levels[0];
  if (project.id !== LOTS[1].id || project.site.width !== 8 || project.levels.length !== 1 ||
      project.updatedAt !== project.createdAt || floor?.rooms.length !== 13 ||
      !floor.rooms.some(r => r.id === "cuci" && r.polygon[0]?.x === 6) ||
      !floor.walls.some(w => w.id === "wc-belakang" && w.start.z === 13.5)) return project;
  return { ...project, levels: [gardenHouse()] };
}
