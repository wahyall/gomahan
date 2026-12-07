"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SCENE_LOADING_PHASES,
  useSceneLoadingStore,
  type SceneLoadingPhaseId,
} from "@/lib/store/sceneLoadingStore";

/**
 * Progressive loading overlay for the 3D viewports (Build + Walk).
 *
 * Covers the canvas area while the initial scene is being built chunk by
 * chunk. The percent, the phase checklist and the detail line all come from
 * `useSceneLoadingStore`, whose progress is advanced only after real build
 * steps finish — never by a timer.
 *
 * Behaviour:
 * - mounts (visible) when a scene starts its progressive initial build;
 * - fades out ~400 ms after percent hits 100, then resets the store (unmount);
 * - on build failure it stays up showing the error instead of freezing on
 *   a percent — the workspace's own WebGL error panel (z-40) still renders
 *   above it, so errors are never hidden behind this overlay.
 */
export function SceneLoadingOverlay() {
  const visible = useSceneLoadingStore((s) => s.visible);
  const phase = useSceneLoadingStore((s) => s.phase);
  const phaseLabel = useSceneLoadingStore((s) => s.phaseLabel);
  const detail = useSceneLoadingStore((s) => s.detail);
  const done = useSceneLoadingStore((s) => s.done);
  const total = useSceneLoadingStore((s) => s.total);
  const percent = useSceneLoadingStore((s) => s.percent);
  const error = useSceneLoadingStore((s) => s.error);
  const elapsedMs = useSceneLoadingStore((s) => s.elapsedMs);

  const [leaving, setLeaving] = useState(false);

  // A fresh load (percent back below 100) or an error cancels the fade
  // immediately. Render-phase adjustment (documented React pattern) so no
  // setState-in-effect is needed for the reset path.
  if ((percent < 100 || error) && leaving) {
    setLeaving(false);
  }

  // Fade out shortly after the first frame rendered (percent 100), then
  // clear the store so the overlay unmounts. Any new load (start()) drops
  // the percent again and the cleanup below cancels the pending fade.
  useEffect(() => {
    if (!visible || error || percent < 100) return;
    const fadeTimer = setTimeout(() => setLeaving(true), 400);
    const hideTimer = setTimeout(() => useSceneLoadingStore.getState().reset(), 850);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, percent, error]);

  if (!visible) return null;

  const currentIdx = SCENE_LOADING_PHASES.findIndex((p) => p.id === phase);
  const phaseState = (id: SceneLoadingPhaseId): "done" | "active" | "pending" => {
    const idx = SCENE_LOADING_PHASES.findIndex((p) => p.id === id);
    if (percent >= 100) return "done";
    if (idx < currentIdx) return "done";
    if (idx === currentIdx) return "active";
    return "pending";
  };

  return (
    <div
      className={cn(
        "absolute inset-0 z-30 flex items-center justify-center bg-[#0d1015] p-6 transition-opacity duration-500",
        leaving ? "pointer-events-none opacity-0" : "opacity-100",
      )}
      role="status"
      aria-live="polite"
      aria-label="Memuat model 3D"
    >
      <div className="w-full max-w-sm">
        {error ? (
          <div className="rounded-2xl border border-rose-500/40 bg-[#111418] p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
            <h2 className="mt-3 text-base font-bold text-rose-300">Gagal Memuat Scene 3D</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-rose-500/90 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
            >
              Muat Ulang Halaman
            </button>
          </div>
        ) : (
          <>
            <h2 className="text-center text-2xl font-bold tracking-tight text-foreground">Gomahan</h2>
            <p className="mt-1 text-center text-xs text-muted-foreground">Memuat model 3D rumah Anda…</p>

            <div className="mt-6 flex items-end justify-center gap-2">
              <span className="text-5xl font-bold tabular-nums leading-none text-amber-400">{percent}</span>
              <span className="pb-1 text-sm font-medium text-muted-foreground">%</span>
            </div>

            <div
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-amber-400 transition-[width] duration-300 ease-out"
                style={{ width: `${percent}%` }}
              />
            </div>

            <p className="mt-3 text-center text-sm font-medium text-foreground">
              {phaseLabel}
              {detail && detail !== phaseLabel ? <span className="text-muted-foreground"> — {detail}</span> : null}
            </p>
            {total > 0 && (
              <p className="mt-1 text-center text-[11px] tabular-nums text-muted-foreground">
                Langkah {done} dari {total}
                {percent >= 100 && elapsedMs !== null
                  ? ` · selesai dalam ${(elapsedMs / 1000).toFixed(1)} dtk`
                  : null}
              </p>
            )}

            <ul className="mt-6 space-y-2">
              {SCENE_LOADING_PHASES.map((p) => {
                const state = phaseState(p.id);
                return (
                  <li key={p.id} className="flex items-center gap-2.5 text-xs">
                    {state === "done" ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                        <Check className="h-3 w-3" />
                      </span>
                    ) : state === "active" ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/20 text-amber-400">
                        <Loader2 className="h-3 w-3 animate-spin" />
                      </span>
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/5 text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      </span>
                    )}
                    <span className={state === "pending" ? "text-muted-foreground" : "font-medium text-foreground"}>
                      {p.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
