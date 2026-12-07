/**
 * Type declarations for vendored Polyfork `.mjs` asset factories.
 *
 * Each file under `src/lib/scene/polyfork/*.mjs` is a self-contained
 * parametric Polyfork model (Polyfork licence only — NOT CC BY 4.0;
 * see `docs/POLYFORK_FURNITURE.md`). It exports `createAsset(options?)`
 * returning a ready `THREE.Group` at real-world scale (metres), origin
 * bottom-centre, facing +Z. Options are the asset's documented knobs
 * (see `~/workspace/gomahan-polyfork/work/polyfork-src/*-params.json`
 * and the header comment of each `.mjs` file).
 */
declare module "*.mjs" {
  import type * as THREE from "three";

  export type PolyforkAssetOptions = Record<string, unknown>;

  export function createAsset(
    options?: PolyforkAssetOptions,
  ): THREE.Group;

  export default createAsset;
}
