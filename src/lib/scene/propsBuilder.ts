import * as THREE from "three";
import type { FurnitureItem, HvacUnit, LightFixture } from "@/lib/model/types";
import type { MaterialPalette } from "@/lib/scene/materials";
import { createChamferBox, mergeGeometryBatch } from "@/lib/scene/geometryHelpers";
import { buildPolyforkFurniture } from "@/lib/scene/polyforkAssets";

/**
 * Props builder: furniture comes from vendored Polyfork assets
 * (see `src/lib/scene/polyforkAssets.ts` + `polyforkHd.ts`) as a
 * 3-level THREE.LOD (HD < 9.5 m, base < 19 m, low box >= 19 m).
 * `PropBatcher` remains for the HVAC + light-fixture builders below,
 * which are systems, not furniture, and are intentionally unchanged.
 */

class PropBatcher {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);

  add(
    mat: THREE.Material,
    geo: THREE.BufferGeometry,
    x = 0,
    y = 0,
    z = 0,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
  ) {
    if (x !== 0 || y !== 0 || z !== 0 || rotX !== 0 || rotY !== 0 || rotZ !== 0) {
      this.e.set(rotX, rotY, rotZ);
      this.q.setFromEuler(this.e);
      this.p.set(x, y, z);
      this.m4.compose(this.p, this.q, this.s);
      geo.applyMatrix4(this.m4);
    }
    let arr = this.buckets.get(mat);
    if (!arr) {
      arr = [];
      this.buckets.set(mat, arr);
    }
    arr.push(geo);
  }

  flush(
    disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[],
    opts?: { castShadow?: boolean; receiveShadow?: boolean },
  ): THREE.Group {
    const grp = new THREE.Group();
    const cast = opts?.castShadow ?? true;
    const recv = opts?.receiveShadow ?? true;
    for (const [mat, geos] of this.buckets.entries()) {
      const merged = mergeGeometryBatch(geos);
      if (!merged) continue;
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = cast && !(mat instanceof THREE.MeshBasicMaterial);
      m.receiveShadow = recv;
      grp.add(m);
      disposables.push(merged);
    }
    this.buckets.clear();
    return grp;
  }
}

function addContactDisc(
  grp: THREE.Group,
  w: number,
  d: number,
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[],
  contactShadowMat?: THREE.Material,
) {
  if (!contactShadowMat) return;
  const g = new THREE.PlaneGeometry(w * 1.18, d * 1.15);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, contactShadowMat);
  m.position.y = 0.008;
  grp.add(m);
  disposables.push(g);
}

export function buildFurnitureMesh(
  item: FurnitureItem,
  palette: MaterialPalette,
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[],
  contactShadowMat?: THREE.Material,
): THREE.Object3D {
  // All furniture is vendored Polyfork (see src/lib/scene/polyforkAssets.ts):
  // HD stylized-PBR upgrade of the real asset, 3-level LOD (HD / base /
  // low box), cached templates + clones. No procedural furniture builder
  // remains here; HVAC and lights keep their own builders below.
  // Asset scale is never touched (always 1); sizes come from rebuild knobs.
  const lod = buildPolyforkFurniture(item, palette, disposables);
  if (lod) {
    const hdLevel = lod.levels[0]?.object as THREE.Group | undefined;
    if (hdLevel) {
      addContactDisc(hdLevel, item.size.x, item.size.z, disposables, contactShadowMat);
    }
    lod.position.set(item.position.x, item.position.y, item.position.z);
    lod.rotation.y = item.rotationY;
    return lod;
  }

  // Fallback for a catalogId with no Polyfork definition: a marked
  // placeholder box, never a resurrected procedural builder.
  console.warn(
    `[Gomahan] No Polyfork definition for catalogId "${item.catalogId}" — placeholder box used.`,
  );
  const { x: w, y: h, z: d } = item.size;
  const placeholderMat = palette.getPropMaterial(
    `placeholder|${item.colorHex.toLowerCase()}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.colorHex),
        roughness: 0.6,
        metalness: 0.02,
      }),
  );
  const b = new PropBatcher();
  b.add(placeholderMat, createChamferBox(w, h, d, 0.015, 1), 0, h * 0.5, 0);
  const g = b.flush(disposables);
  g.position.set(item.position.x, item.position.y, item.position.z);
  g.rotation.y = item.rotationY;
  return g;
}

export function buildHvacMesh(
  unit: HvacUnit,
  palette: MaterialPalette,
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[],
  animatedFanBlades: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();
  const whitePlastic = palette.getPropMaterial(
    `hvac:plastic:${unit.on ? "on" : "off"}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: unit.on ? 0xf7f8fa : 0xc2c6cc,
        roughness: 0.34,
        metalness: 0.05,
      }),
  );
  const indKey = unit.on ? (unit.type === "ac_split" ? "ac_on" : "fan_on") : "off";
  const indicatorMat = palette.getPropMaterial(
    `hvac:ind:${indKey}`,
    () =>
      new THREE.MeshBasicMaterial({
        color: unit.on ? (unit.type === "ac_split" ? 0x38bdf8 : 0x34d399) : 0x6b7280,
      }),
  );

  const b = new PropBatcher();
  if (unit.type === "ac_split") {
    b.add(whitePlastic, createChamferBox(0.88, 0.29, 0.22, 0.022, 2));
    b.add(palette.aluDark, createChamferBox(0.76, 0.036, 0.04, 0.005, 1), 0, -0.1, 0.11, unit.on ? 0.38 : 0);
    b.add(indicatorMat, new THREE.BoxGeometry(0.06, 0.02, 0.012), 0.32, -0.02, 0.112);
    g.add(b.flush(disposables));
  } else if (unit.type === "ceiling_fan") {
    const canopyPts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.08, 0), new THREE.Vector2(0.04, 0.04), new THREE.Vector2(0, 0.05)];
    b.add(palette.aluDark, new THREE.LatheGeometry(canopyPts, 12), 0, 0.21, 0);
    b.add(palette.aluDark, new THREE.CylinderGeometry(0.026, 0.026, 0.22, 8), 0, 0.11, 0);
    b.add(whitePlastic, new THREE.CylinderGeometry(0.11, 0.12, 0.085, 16), 0, -0.02, 0);
    g.add(b.flush(disposables));

    const rotor = new THREE.Group();
    rotor.position.y = -0.03;
    const rb = new PropBatcher();
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const bladeGeo = createChamferBox(0.56, 0.015, 0.11, 0.005, 1);
      rb.add(palette.woodTeak, bladeGeo, Math.cos(ang) * 0.32, 0, Math.sin(ang) * 0.32, 0.15, -ang, 0);
    }
    rotor.add(rb.flush(disposables));
    g.add(rotor);
    if (unit.on) animatedFanBlades.push(rotor);
  } else if (unit.type === "stand_fan") {
    b.add(palette.aluDark, new THREE.CylinderGeometry(0.18, 0.21, 0.045, 16), 0, 0.022, 0);
    b.add(palette.steelLight, new THREE.CylinderGeometry(0.022, 0.028, 1.05, 10), 0, 0.55, 0);
    b.add(palette.aluDark, new THREE.TorusGeometry(0.22, 0.018, 8, 22), 0, 1.12, 0.04);
    b.add(whitePlastic, new THREE.CylinderGeometry(0.06, 0.06, 0.09, 12), 0, 1.12, 0.02, Math.PI / 2);
    g.add(b.flush(disposables));

    const rotor = new THREE.Group();
    rotor.position.set(0, 1.12, 0.065);
    const rb = new PropBatcher();
    for (let i = 0; i < 3; i++) {
      rb.add(indicatorMat, createChamferBox(0.055, 0.18, 0.015, 0.004, 1), 0, 0, 0, 0, 0, (i / 3) * Math.PI * 2);
    }
    rotor.add(rb.flush(disposables));
    g.add(rotor);
    if (unit.on) animatedFanBlades.push(rotor);
  } else if (unit.type === "wall_fan") {
    // Wall bracket + tilted arm + circular grille + animated 3-blade rotor
    b.add(palette.aluDark, createChamferBox(0.14, 0.18, 0.03, 0.006, 1), 0, -0.06, 0.015);
    b.add(palette.steelLight, new THREE.CylinderGeometry(0.018, 0.022, 0.18, 8), 0, 0.02, 0.09, Math.PI * 0.35);
    b.add(whitePlastic, new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12), 0, 0.06, 0.14, Math.PI * 0.56);
    b.add(palette.aluDark, new THREE.TorusGeometry(0.21, 0.016, 8, 22), 0, 0.05, 0.2, 0.18);
    g.add(b.flush(disposables));

    const rotor = new THREE.Group();
    rotor.position.set(0, 0.05, 0.21);
    rotor.rotation.x = 0.18;
    const rb = new PropBatcher();
    for (let i = 0; i < 3; i++) {
      rb.add(indicatorMat, createChamferBox(0.05, 0.17, 0.014, 0.004, 1), 0, 0, 0, 0, 0, (i / 3) * Math.PI * 2);
    }
    rotor.add(rb.flush(disposables));
    g.add(rotor);
    if (unit.on) animatedFanBlades.push(rotor);
  } else {
    b.add(whitePlastic, createChamferBox(0.32, 0.32, 0.08, 0.012, 1));
    b.add(palette.aluDark, new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14), 0, 0, 0.01, Math.PI / 2);
    g.add(b.flush(disposables));
  }

  g.position.set(unit.position.x, unit.position.y, unit.position.z);
  g.rotation.y = unit.rotationY;
  return g;
}

export function buildLightFixtureMesh(
  light: LightFixture,
  palette: MaterialPalette,
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[],
): THREE.Group {
  const g = new THREE.Group();
  const tempBucket = light.colorTempK <= 3200 ? "warm" : light.colorTempK <= 4200 ? "neutral" : "cool";
  const bulbMat = palette.getPropMaterial(
    `light:bulb:${light.on ? tempBucket : "off"}`,
    () =>
      light.on
        ? // GR-05: HDR linear emissive (> 3.0, toneMapped false) so night fixtures
          // punch through the Dual-Kawase bloom threshold with a photographic halo.
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(
              tempBucket === "warm" ? 3.6 : tempBucket === "neutral" ? 3.4 : 3.2,
              tempBucket === "warm" ? 2.7 : tempBucket === "neutral" ? 3.3 : 3.2,
              tempBucket === "warm" ? 1.65 : tempBucket === "neutral" ? 3.0 : 3.4,
            ),
            toneMapped: false,
          })
        : new THREE.MeshBasicMaterial({ color: 0x6b6f75 }),
  );

  const b = new PropBatcher();
  if (light.type === "pendant") {
    b.add(palette.aluDark, new THREE.CylinderGeometry(0.05, 0.05, 0.025, 12), 0, 0.54, 0);
    b.add(palette.aluDark, new THREE.CylinderGeometry(0.01, 0.01, 0.52, 8), 0, 0.28, 0);
    const shadePts = [
      new THREE.Vector2(0.03, 0.13),
      new THREE.Vector2(0.12, 0.08),
      new THREE.Vector2(0.21, -0.02),
      new THREE.Vector2(0.2, -0.03),
      new THREE.Vector2(0.03, 0.11),
    ];
    b.add(palette.aluDark, new THREE.LatheGeometry(shadePts, 18), 0, 0, 0);
    b.add(bulbMat, new THREE.SphereGeometry(0.055, 12, 8), 0, -0.02, 0);
  } else if (light.type === "wall") {
    b.add(palette.aluDark, createChamferBox(0.12, 0.22, 0.08, 0.01, 1));
    b.add(bulbMat, new THREE.BoxGeometry(0.08, 0.14, 0.045), 0, 0, 0.03);
  } else {
    b.add(palette.aluDark, new THREE.CylinderGeometry(0.085, 0.085, 0.026, 16));
    b.add(bulbMat, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), 0, -0.004, 0);
  }

  g.add(b.flush(disposables, { castShadow: false }));
  g.position.set(light.position.x, light.position.y, light.position.z);
  g.rotation.y = light.rotationY ?? 0;
  return g;
}
