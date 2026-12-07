import { FURNITURE_CATALOG } from "@/lib/model/catalog";
import type { FurnitureItem, HvacUnit, LightFixture, Project } from "@/lib/model/types";
import type { SceneLoadingPhaseId } from "@/lib/store/sceneLoadingStore";

/**
 * Plans the real build steps of the progressive initial scene load.
 *
 * The loading percent is `done / total` over these steps — one unit per
 * finished piece of work. The house build (`buildProjectHouse`) is one
 * monolithic synchronous call, so it counts as a single step; every
 * furniture / HVAC / light item is its own step because each one builds a
 * Polyfork HD model of its own. Nothing here is a timer or an estimate.
 */

export interface SceneBuildStep {
  id: string;
  phase: SceneLoadingPhaseId;
  label: string;
  detail: string;
}

export interface SceneBuildPlan {
  /** Total steps; the store's percent is `done / totalSteps`. */
  totalSteps: number;
  /** Furniture / HVAC / light steps, in build order (category-major). */
  propSteps: SceneBuildStep[];
}

const CATALOG_NAME = new Map(FURNITURE_CATALOG.map((c) => [c.catalogId, c.name]));

/** Indonesian display name for one furniture item (catalog name, fallback: item name). */
export function furnitureStepDetail(f: FurnitureItem): string {
  return CATALOG_NAME.get(f.catalogId) ?? f.name;
}

/** Indonesian display name for one HVAC unit (project name, fallback: type). */
export function hvacStepDetail(hv: HvacUnit): string {
  return hv.name || hv.type;
}

/** Indonesian display name for one light fixture (project name, fallback: type). */
export function lightStepDetail(l: LightFixture): string {
  return l.name || l.type;
}

/**
 * Build-mode plan: 1 house step + one step per furniture / HVAC / light
 * item + 1 sim-overlay step + 1 first-frame step.
 */
export function planBuildSteps(project: Project): SceneBuildPlan {
  const propSteps: SceneBuildStep[] = [];
  for (const lv of project.levels) {
    for (const f of lv.furniture) {
      propSteps.push({
        id: `furn:${f.id}`,
        phase: "furniture",
        label: "Furnitur",
        detail: `Memuat ${furnitureStepDetail(f)}`,
      });
    }
  }
  for (const lv of project.levels) {
    for (const hv of lv.hvac) {
      propSteps.push({
        id: `hvac:${hv.id}`,
        phase: "lights",
        label: "Lampu & HVAC",
        detail: `Memasang ${hvacStepDetail(hv)}`,
      });
    }
    for (const l of lv.lights) {
      propSteps.push({
        id: `light:${l.id}`,
        phase: "lights",
        label: "Lampu & HVAC",
        detail: `Memasang ${lightStepDetail(l)}`,
      });
    }
  }
  return { totalSteps: 1 + propSteps.length + 1 + 1, propSteps };
}

/**
 * Walk-mode plan (coarse but real — see WalkScene for why per-item chunking
 * is not done there: `buildProjectHouse` builds the house AND all props in
 * one monolithic call, so the only honest split is by build stage):
 * 1 world/colliders step + 1 house+props step + 1 first-frame step.
 */
export function planWalkSteps(_project: Project): { totalSteps: number; steps: SceneBuildStep[] } {
  const steps: SceneBuildStep[] = [
    { id: "world", phase: "structure", label: "Struktur", detail: "Menyiapkan dunia & tabrakan" },
    { id: "house", phase: "furniture", label: "Furnitur", detail: "Membangun rumah & furnitur" },
    { id: "frame", phase: "ready", label: "Siap", detail: "Menyiapkan tampilan" },
  ];
  return { totalSteps: steps.length, steps };
}

/**
 * Yield to the event loop so React can commit + the browser can paint the
 * progress update before the next heavy build step runs. This is what makes
 * the indicator actually move — without a yield, every store update would
 * stay queued behind one long synchronous task and the bar would jump from
 * 0 straight to 100.
 *
 * `setTimeout(0)` (not `requestAnimationFrame`) on purpose: a rAF yield
 * would add up to one full frame (~16 ms) of latency per item, i.e. up to
 * ~0.5 s of pure overhead for ~30 items. A macrotask yield still lets the
 * browser paint between tasks, at ~0–4 ms per item.
 */
export function yieldToPaint(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
