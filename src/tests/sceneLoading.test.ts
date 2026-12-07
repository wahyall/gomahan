/**
 * Progressive scene loading indicator tests (see sceneLoadingStore +
 * sceneLoadingPlan + BuildScene.runInitialBuildProgressively).
 *
 * What is verified here (jsdom, no real WebGL — the scenes themselves need a
 * GPU context, so they are not constructed in this file):
 * - the store: progress is monotonic 0 → 100, `done` never exceeds `total`,
 *   `complete()` lands exactly on 100, `reset()` restores the initial state,
 *   `fail()` keeps the overlay visible with the error;
 * - the planner: the Build plan counts exactly 1 house step + one step per
 *   furniture / HVAC / light item + 1 sim step + 1 first-frame step, with
 *   Indonesian item names; the Walk plan is the documented 3 coarse steps;
 * - the driver loop (the same start → advance-per-step → complete sequence
 *   the scenes run): every planned prop step advances progress exactly once,
 *   in order, and the load ends at 100.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultProject } from "@/lib/model/defaultProject";
import type { Project } from "@/lib/model/types";
import {
  planBuildSteps,
  planWalkSteps,
  yieldToPaint,
} from "@/lib/scene/sceneLoadingPlan";
import {
  SCENE_LOADING_PHASES,
  useSceneLoadingStore,
} from "@/lib/store/sceneLoadingStore";

beforeEach(() => {
  useSceneLoadingStore.getState().reset();
});

/** Minimal project the planner only reads levels[].furniture/hvac/lights from. */
function smallProject(): Project {
  return {
    levels: [
      {
        index: 0,
        furniture: [
          { id: "f-sofa", catalogId: "sofa_l", name: "Sofa L Tropis" },
          { id: "f-car", catalogId: "car_city", name: "Mobil Kota" },
        ],
        hvac: [{ id: "h-ac", type: "split", name: "AC Split Ruang Tamu" }],
        lights: [{ id: "l-down", type: "downlight", name: "Downlight Plafon" }],
      },
      { index: 1, furniture: [], hvac: [], lights: [] },
    ],
  } as unknown as Project;
}

describe("sceneLoadingStore", () => {
  it("starts hidden at 0%", () => {
    const s = useSceneLoadingStore.getState();
    expect(s.visible).toBe(false);
    expect(s.done).toBe(0);
    expect(s.total).toBe(0);
    expect(s.percent).toBe(0);
    expect(s.error).toBeNull();
  });

  it("start() shows the overlay at 0% with the planned total", () => {
    const s = useSceneLoadingStore.getState();
    s.start({ total: 10 });
    const after = useSceneLoadingStore.getState();
    expect(after.visible).toBe(true);
    expect(after.total).toBe(10);
    expect(after.done).toBe(0);
    expect(after.percent).toBe(0);
    expect(after.phase).toBe("structure");
  });

  it("advance() is monotonic and never exceeds 100%", () => {
    const s = useSceneLoadingStore.getState();
    s.start({ total: 4 });
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) {
      useSceneLoadingStore.getState().advance(`Langkah ${i + 1}`);
      const cur = useSceneLoadingStore.getState();
      seen.push(cur.percent);
      expect(cur.done).toBeLessThanOrEqual(4);
      expect(cur.percent).toBeLessThanOrEqual(100);
    }
    expect(seen).toEqual([25, 50, 75, 100, 100, 100]);
    expect(useSceneLoadingStore.getState().detail).toBe("Langkah 6");
  });

  it("setPhase() switches phase and label", () => {
    const s = useSceneLoadingStore.getState();
    s.start({ total: 5 });
    s.setPhase("furniture", "Furnitur");
    const after = useSceneLoadingStore.getState();
    expect(after.phase).toBe("furniture");
    expect(after.phaseLabel).toBe("Furnitur");
    expect(after.detail).toBe("Furnitur");
  });

  it("complete() lands exactly on 100% with elapsed time", () => {
    const s = useSceneLoadingStore.getState();
    s.start({ total: 7 });
    s.advance();
    s.advance();
    s.complete();
    const after = useSceneLoadingStore.getState();
    expect(after.done).toBe(7);
    expect(after.percent).toBe(100);
    expect(after.phase).toBe("ready");
    expect(after.elapsedMs).not.toBeNull();
    expect(after.elapsedMs!).toBeGreaterThanOrEqual(0);
  });

  it("fail() keeps the overlay visible with the error", () => {
    const s = useSceneLoadingStore.getState();
    s.start({ total: 7 });
    s.advance();
    s.fail("Gagal memuat scene 3D.");
    const after = useSceneLoadingStore.getState();
    expect(after.visible).toBe(true);
    expect(after.error).toBe("Gagal memuat scene 3D.");
    expect(after.done).toBe(1);
  });

  it("reset() restores the initial state and a new start() begins fresh", () => {
    const s = useSceneLoadingStore.getState();
    s.start({ total: 7 });
    s.advance();
    s.complete();
    s.reset();
    const afterReset = useSceneLoadingStore.getState();
    expect(afterReset.visible).toBe(false);
    expect(afterReset.done).toBe(0);
    expect(afterReset.percent).toBe(0);
    expect(afterReset.error).toBeNull();
    s.start({ total: 3 });
    expect(useSceneLoadingStore.getState().percent).toBe(0);
    expect(useSceneLoadingStore.getState().total).toBe(3);
  });

  it("phase checklist covers Struktur → Furnitur → Lampu & HVAC → Pencahayaan → Siap", () => {
    expect(SCENE_LOADING_PHASES.map((p) => p.id)).toEqual([
      "structure",
      "furniture",
      "lights",
      "finishing",
      "ready",
    ]);
  });
});

describe("sceneLoadingPlan", () => {
  it("planBuildSteps counts 1 house + 1 per item + sim + first frame", () => {
    const plan = planBuildSteps(smallProject());
    // 2 furniture + 1 hvac + 1 light = 4 prop steps
    expect(plan.propSteps).toHaveLength(4);
    expect(plan.totalSteps).toBe(1 + 4 + 1 + 1);
    expect(plan.propSteps.map((s) => s.id)).toEqual([
      "furn:f-sofa",
      "furn:f-car",
      "hvac:h-ac",
      "light:l-down",
    ]);
    expect(plan.propSteps[0]!.detail).toBe("Memuat Sofa L Tropis");
    expect(plan.propSteps[2]!.detail).toBe("Memasang AC Split Ruang Tamu");
    expect(plan.propSteps[3]!.detail).toBe("Memasang Downlight Plafon");
  });

  it("planBuildSteps covers every item of the default project", () => {
    const project = createDefaultProject();
    const plan = planBuildSteps(project);
    const furnCount = project.levels.reduce((n, lv) => n + lv.furniture.length, 0);
    const hvacCount = project.levels.reduce((n, lv) => n + lv.hvac.length, 0);
    const lightCount = project.levels.reduce((n, lv) => n + lv.lights.length, 0);
    expect(furnCount).toBeGreaterThan(0);
    expect(plan.propSteps).toHaveLength(furnCount + hvacCount + lightCount);
    expect(plan.totalSteps).toBe(1 + furnCount + hvacCount + lightCount + 1 + 1);
    // Every furniture step names the real Indonesian catalog name.
    const sofaStep = plan.propSteps.find((s) => s.id.startsWith("furn:") && s.detail.includes("Sofa"));
    expect(sofaStep).toBeDefined();
  });

  it("planWalkSteps is the documented 3 coarse steps", () => {
    const { totalSteps, steps } = planWalkSteps(smallProject());
    expect(totalSteps).toBe(3);
    expect(steps.map((s) => s.id)).toEqual(["world", "house", "frame"]);
  });

  it("yieldToPaint() resolves", async () => {
    await expect(yieldToPaint()).resolves.toBeUndefined();
  });
});

describe("progressive driver loop (store + plan, as the scenes run it)", () => {
  it("advances exactly once per planned prop step, in order, ending at 100%", async () => {
    const plan = planBuildSteps(smallProject());
    const store = useSceneLoadingStore.getState();
    store.start({ total: plan.totalSteps });
    const seenDetails: string[] = [];

    // House step.
    store.setPhase("structure", "Struktur rumah");
    store.advance();
    await yieldToPaint();

    // One step per item, in plan order.
    for (const step of plan.propSteps) {
      store.setPhase(step.phase, step.label);
      store.advance(step.detail);
      seenDetails.push(step.detail);
      await yieldToPaint();
    }

    // Sim overlays + first frame.
    store.setPhase("finishing", "Simulasi cahaya & udara");
    store.advance();
    await yieldToPaint();
    store.setPhase("ready", "Menyiapkan tampilan");
    store.advance();
    store.complete();

    expect(seenDetails).toEqual([
      "Memuat Sofa L Tropis",
      // Catalog name wins over the item's own name (car_city catalog name).
      "Memuat Mobil Keluarga (LCGC/MPV)",
      "Memasang AC Split Ruang Tamu",
      "Memasang Downlight Plafon",
    ]);
    const after = useSceneLoadingStore.getState();
    expect(after.done).toBe(plan.totalSteps);
    expect(after.percent).toBe(100);
    expect(after.phase).toBe("ready");
  });
});
