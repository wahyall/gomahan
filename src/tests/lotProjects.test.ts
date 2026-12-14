import { describe, expect, it } from "vitest";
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
    expect(metrics.find(r => r.room.id === "keluarga")?.grossAreaM2).toBe(23.5);
    expect(metrics.reduce((sum, r) => sum + r.grossAreaM2, 0)).toBe(136);
    expect(model.totalLotAreaM2).toBe(136);
    expect(model.roof.rearGardenCut).toMatchObject({ x0: 0, x1: 6, z0: 15 });
    expect(model.validation.filter(v => v.severity === "critical")).toEqual([]);
    expect(runLightingSimulation(model).gridWidth).toBe(40);
    expect(runAirflowSimulation(model).gridW).toBe(40);
    expect(computeStructuralReport(model).beams.some(b => b.end.x > 7)).toBe(true);
    expect(buildWalkCollisionWorld(house).siteWidth).toBe(8);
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
