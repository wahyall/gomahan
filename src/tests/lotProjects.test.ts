import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildFurnitureMesh } from "@/lib/scene/propsBuilder";
import type { MaterialPalette } from "@/lib/scene/materials";
import { createLotProject, refreshGardenTemplate } from "@/lib/model/lotProjects";
import { parseVersionedProjectSave } from "@/lib/model/schema";
import { buildDerivedModel } from "@/lib/geometry/projectModel";
import { runLightingSimulation } from "@/lib/simulation/lightingEngine";
import { runAirflowSimulation } from "@/lib/simulation/airflowEngine";
import { computeStructuralReport } from "@/lib/structure/sniEngine";
import { buildWalkCollisionWorld } from "@/features/walkMode/collisionBuilder";
import { useStudioStore } from "@/lib/store/useStudioStore";

describe("Lot workspaces", () => {
  it("round-trips the single-storey garden house without changing the original", () => {
    const original = createLotProject(5);
    const house = createLotProject(8);
    expect(house.id).not.toBe(original.id);
    expect(original.levels).toHaveLength(2);
    expect(house.levels).toHaveLength(1);
    expect(parseVersionedProjectSave(JSON.parse(JSON.stringify(house)))).toMatchObject({ status: "ok" });
    const rooms = house.levels[0]!.rooms;
    expect(rooms.filter(r => r.program === "bedroom")).toHaveLength(3);
    expect(rooms.filter(r => r.program === "bathroom").map(r => r.name)).toEqual(["Toilet Belakang"]);
    expect(house.levels[0]!.furniture.filter(f => f.category === "sanitary")).toHaveLength(1);
    expect(rooms.find(r => r.program === "carport")?.polygon).toEqual([
      { x: 4, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 5 }, { x: 4, z: 5 },
    ]);
    const model = buildDerivedModel(house);
    const metrics = model.floors[0]!.rooms;
    expect(metrics.find(r => r.room.id === "utama")?.grossAreaM2).toBe(12);
    expect(metrics.find(r => r.room.id === "keluarga")?.grossAreaM2).toBeCloseTo(17.5);
    expect(metrics.find(r => r.room.id === "cuci")?.bounds).toMatchObject({ minX: 4, maxX: 6, minZ: 15 });
    expect(metrics.find(r => r.room.id === "wc-belakang")?.bounds).toMatchObject({ minX: 6, maxZ: 17 });
    expect(metrics.find(r => r.room.id === "makan")?.bounds).toMatchObject({ minZ: 11.5, maxZ: 15, maxX: 6.3 });
    expect(metrics.find(r => r.room.id === "dapur")?.bounds).toMatchObject({ minZ: 11.5, maxZ: 15, minX: 6.3 });
    expect(metrics.reduce((sum, r) => sum + r.grossAreaM2, 0)).toBeCloseTo(136);
    expect(model.totalLotAreaM2).toBe(136);
    expect(model.roof.rearGardenCut).toMatchObject({ x0: 0, x1: 4, z0: 15 });
    expect(model.validation.filter(v => v.severity === "critical")).toEqual([]);
    expect(runLightingSimulation(model).gridWidth).toBe(40);
    expect(runAirflowSimulation(model).gridW).toBe(40);
    expect(computeStructuralReport(model).beams.some(b => b.end.x > 7)).toBe(true);
    expect(buildWalkCollisionWorld(house).siteWidth).toBe(8);
  });

  it("keeps the garden untiled and shares one rear wall with the laundry", () => {
    const house = createLotProject(8);
    const floor = house.levels[0]!;
    const garden = buildDerivedModel(house).floors[0]!.rooms.find(r => r.room.id === "taman-belakang");
    expect(garden).toMatchObject({ room: { program: "garden", floorMaterialId: "soil" }, grossAreaM2: 8, tileCount: 0 });
    expect(floor.slabs.some(s => s.id === "s-taman-belakang")).toBe(false);
    expect(floor.rooms.some(r => r.id === "teras-belakang")).toBe(false);
    const rearWalls = floor.walls.filter(w => w.start.z === w.end.z && w.start.z > 14 && w.start.z <= 15);
    expect(rearWalls.filter(w => w.start.x < 6 && w.end.x > 4)).toMatchObject([
      { start: { x: 4, z: 15 }, end: { x: 6, z: 15 }, exterior: false },
    ]);
    expect(rearWalls.find(w => w.openings.some(o => o.id === "p-taman"))).toMatchObject({
      start: { x: 3, z: 15 }, end: { x: 4, z: 15 },
    });
  });

  it("updates the previous rear terrace template only for untouched autosaves", () => {
    const project = createLotProject(8);
    expect(refreshGardenTemplate(project)).toBe(project);
    const floor = project.levels[0]!;
    floor.rooms.push({ ...floor.rooms[0]!, id: "teras-belakang" });
    floor.walls.push({ ...floor.walls[0]!, id: "sisi-teras", start: { x: 6, z: 14.5 } });
    floor.furniture.find(f => f.id === "sekat-dapur")!.position.x = 5.35;
    expect(refreshGardenTemplate(project).levels).toEqual(createLotProject(8).levels);
    project.updatedAt = new Date(Date.parse(project.createdAt) + 1000).toISOString();
    expect(refreshGardenTemplate(project)).toBe(project);
  });

  it("faces the family sofa toward the TV and leaves access to the screened kitchen", () => {
    const house = createLotProject(8);
    const furniture = house.levels[0]!.furniture;
    const find = (id: string) => furniture.find(f => f.id === id)!;
    const sofa = find("sofa-keluarga");
    const table = find("meja-keluarga");
    const tv = find("tv");
    expect(sofa.rotationY).toBe(Math.PI);
    expect(tv.rotationY).toBe(0);
    expect(sofa.position.z).toBeGreaterThan(table.position.z);
    expect(table.position.z).toBeGreaterThan(tv.position.z);
    expect(sofa.position.x).toBe(tv.position.x);
    expect(table.position.x).toBe(tv.position.x);
    const dining = find("meja-makan");
    const kitchen = find("dapur");
    expect(dining.position.x + dining.size.x / 2).toBeLessThan(kitchen.position.x - kitchen.size.z / 2);
    expect(Math.abs(dining.position.z - kitchen.position.z)).toBeLessThan(0.5);
    const screen = find("sekat-dapur");
    const palette = {
      woodTeak: { map: null },
      getPropMaterial: (_key: string, factory: () => THREE.Material) => factory(),
    } as unknown as MaterialPalette;
    const mesh = buildFurnitureMesh(screen, palette, []);
    const bounds = new THREE.Box3().setFromObject(mesh);
    expect(mesh.children).toHaveLength(2);
    expect(bounds.max.y).toBeCloseTo(3);
    expect(bounds.min.z - (sofa.position.z + sofa.size.z / 2)).toBeGreaterThan(0.5);
    expect(bounds.max.z).toBeLessThan(dining.position.z - dining.size.z / 2);
    expect(bounds.min.x - 3).toBeGreaterThan(1);
    expect(bounds.max.x).toBeCloseTo(7.915);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(0.1);
    expect(buildWalkCollisionWorld(house).colliders.some(c => c.furnitureId === screen.id)).toBe(true);
  });

  it("isolates undo history and resets only the selected lot", () => {
    const store = useStudioStore.getState();
    store.loadProject(createLotProject(8));
    store.resetLotClean();
    expect(useStudioStore.getState().project.levels[0]!.rooms).toHaveLength(0);
    store.resetProject();
    expect(useStudioStore.getState().project.site.width).toBe(8);
    expect(useStudioStore.getState().project.levels[0]!.rooms).toHaveLength(13);
    store.loadProject(createLotProject(5));
    expect(useStudioStore.temporal.getState().pastStates).toHaveLength(0);
    expect(useStudioStore.getState().project.site.width).toBe(5);
  });
});
