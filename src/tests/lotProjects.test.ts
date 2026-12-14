import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildFurnitureMesh } from "@/lib/scene/propsBuilder";
import type { MaterialPalette } from "@/lib/scene/materials";
import { createLotProject } from "@/lib/model/lotProjects";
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
    expect(metrics.find(r => r.room.id === "keluarga")?.grossAreaM2).toBeCloseTo(17.55);
    expect(metrics.find(r => r.room.id === "cuci")?.bounds).toMatchObject({ minX: 4, maxX: 6, minZ: 15 });
    expect(metrics.find(r => r.room.id === "wc-belakang")?.bounds).toMatchObject({ minX: 6, maxZ: 17 });
    expect(metrics.find(r => r.room.id === "makan")?.bounds.maxZ).toBe(11.5);
    expect(metrics.find(r => r.room.id === "dapur")?.bounds.minZ).toBe(11.5);
    expect(metrics.reduce((sum, r) => sum + r.grossAreaM2, 0)).toBe(136);
    expect(model.totalLotAreaM2).toBe(136);
    expect(model.roof.rearGardenCut).toMatchObject({ x0: 0, x1: 4, z0: 15 });
    expect(model.validation.filter(v => v.severity === "critical")).toEqual([]);
    expect(runLightingSimulation(model).gridWidth).toBe(40);
    expect(runAirflowSimulation(model).gridW).toBe(40);
    expect(computeStructuralReport(model).beams.some(b => b.end.x > 7)).toBe(true);
    expect(buildWalkCollisionWorld(house).siteWidth).toBe(8);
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
    expect(find("meja-makan").position.z).toBeLessThan(find("dapur").position.z);
    const screen = find("sekat-dapur");
    const palette = {
      woodTeak: { map: null },
      getPropMaterial: (_key: string, factory: () => THREE.Material) => factory(),
    } as unknown as MaterialPalette;
    const mesh = buildFurnitureMesh(screen, palette, []);
    const bounds = new THREE.Box3().setFromObject(mesh);
    expect(mesh.children).toHaveLength(2);
    expect(bounds.max.y).toBeCloseTo(3);
    expect(bounds.min.z - (sofa.position.z + sofa.size.z / 2)).toBeGreaterThan(0.9);
    expect(bounds.max.x).toBeCloseTo(5.4);
    expect(buildWalkCollisionWorld(house).colliders.some(c => c.furnitureId === screen.id)).toBe(true);
  });

  it("isolates undo history and resets only the selected lot", () => {
    const store = useStudioStore.getState();
    store.loadProject(createLotProject(8));
    store.resetLotClean();
    expect(useStudioStore.getState().project.levels[0]!.rooms).toHaveLength(0);
    store.resetProject();
    expect(useStudioStore.getState().project.site.width).toBe(8);
    expect(useStudioStore.getState().project.levels[0]!.rooms).toHaveLength(14);
    store.loadProject(createLotProject(5));
    expect(useStudioStore.temporal.getState().pastStates).toHaveLength(0);
    expect(useStudioStore.getState().project.site.width).toBe(5);
  });
});
