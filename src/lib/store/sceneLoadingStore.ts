"use client";

import { create } from "zustand";

/**
 * Progressive scene loading progress (Build + Walk).
 *
 * The percent is ALWAYS derived from real completed work — `done / total`
 * where each unit is one finished build step (house structure, one furniture
 * / HVAC / light item, sim overlays, first rendered frame). There is no
 * timer, no fake animation: `advance()` is only called after a step really
 * finished building, and `complete()` forces 100 only after the first frame
 * actually rendered. See `src/lib/scene/sceneLoadingPlan.ts` for how the
 * total is counted, and `BuildScene.runInitialBuildProgressively()` /
 * `WalkScene.runInitialBuildProgressively()` for the producers.
 */

export type SceneLoadingPhaseId = "structure" | "furniture" | "lights" | "finishing" | "ready";

export const SCENE_LOADING_PHASES: { id: SceneLoadingPhaseId; label: string }[] = [
  { id: "structure", label: "Struktur" },
  { id: "furniture", label: "Furnitur" },
  { id: "lights", label: "Lampu & HVAC" },
  { id: "finishing", label: "Pencahayaan" },
  { id: "ready", label: "Siap" },
];

export function sceneLoadingPhaseLabel(phase: SceneLoadingPhaseId): string {
  return SCENE_LOADING_PHASES.find((p) => p.id === phase)?.label ?? "Memuat";
}

export interface SceneLoadingState {
  /** Overlay visible (a load is in progress, finished-and-fading, or failed). */
  visible: boolean;
  phase: SceneLoadingPhaseId;
  /** Short label of the current phase, e.g. "Furnitur". */
  phaseLabel: string;
  /** Detail line, e.g. "Memuat Sofa L Tropis…". */
  detail: string;
  /** Finished build steps. */
  done: number;
  /** Total build steps planned for this load (see sceneLoadingPlan). */
  total: number;
  /** 0–100, always `Math.round((done / total) * 100)` — never animated. */
  percent: number;
  /** Non-null when the initial build threw; overlay shows this instead of progress. */
  error: string | null;
  /** `performance.now()` at `start()` (ms), for load-time reporting. */
  startedAtMs: number | null;
  /** Wall time of the finished load in ms; set by `complete()`. */
  elapsedMs: number | null;

  /** Begin a new load (resets progress, shows the overlay). */
  start: (opts: { total: number }) => void;
  /** Switch the current phase (does not change `done`). */
  setPhase: (phase: SceneLoadingPhaseId, detail?: string) => void;
  /** Mark one more step done (clamped to `total`); optionally update the detail line. */
  advance: (detail?: string) => void;
  /** Load finished: done = total, percent = 100. Overlay fades out by itself. */
  complete: () => void;
  /** Load failed: keep the overlay up showing the error. */
  fail: (message: string) => void;
  /** Hide the overlay and clear all state (called after fade-out / dispose). */
  reset: () => void;
}

const INITIAL_STATE = {
  visible: false,
  phase: "structure" as SceneLoadingPhaseId,
  phaseLabel: "Struktur",
  detail: "Menyiapkan…",
  done: 0,
  total: 0,
  percent: 0,
  error: null as string | null,
  startedAtMs: null as number | null,
  elapsedMs: null as number | null,
};

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function percentOf(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

export const useSceneLoadingStore = create<SceneLoadingState>()((set) => ({
  ...INITIAL_STATE,

  start: ({ total }) =>
    set({
      ...INITIAL_STATE,
      visible: true,
      total: Math.max(0, total),
      startedAtMs: nowMs(),
    }),

  setPhase: (phase, detail) =>
    set((s) => ({
      phase,
      phaseLabel: sceneLoadingPhaseLabel(phase),
      detail: detail ?? s.detail,
    })),

  advance: (detail) =>
    set((s) => {
      const done = Math.min(s.total, s.done + 1);
      return {
        done,
        percent: percentOf(done, s.total),
        ...(detail !== undefined ? { detail } : null),
      };
    }),

  complete: () =>
    set((s) => ({
      done: s.total,
      percent: 100,
      phase: "ready",
      phaseLabel: "Siap",
      detail: "Siap",
      elapsedMs: s.startedAtMs === null ? null : Math.max(0, nowMs() - s.startedAtMs),
    })),

  fail: (message) => set({ error: message }),

  reset: () => set({ ...INITIAL_STATE }),
}));
