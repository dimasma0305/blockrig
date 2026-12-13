import * as THREE from "three";

// https://create.roblox.com/docs/reference/engine/classes/Model#GetBoundingBox
// https://create.roblox.com/docs/reference/engine/classes/BasePart#CastShadow
/** BlockRig extra. Check static set dressing by userData.asset. A rule specifies acceptable
 * width, height and depth ranges in metres and optional lighting requirements. Bounds follow
 * the tagged model's axes, including inherited scale. Use a humanScale converter for the set.
 * Call once per build, before hiding locations. Mesh bounds omit skinning and shader motion. */
export function auditAssets(root, metres, rules) {
  const issues = [], unit = metres(1);
  if (!(unit > 0 && Number.isFinite(unit))) throw new RangeError("Expected positive studs per metre");
  root.updateWorldMatrix(true, true);
  const relative = new THREE.Matrix4(), instance = new THREE.Matrix4(), transform = new THREE.Matrix4();
  const tmp = new THREE.Box3(), scale = new THREE.Vector3();
  root.traverseVisible(model => {
    const who = model.userData.asset;
    if (!who || !Object.prototype.hasOwnProperty.call(rules, who)) return;
    // An imported model and its wrapper may both carry the asset name.
    for (let p = model; p !== root; p = p.parent) if (p.parent.userData.asset === who) return;
    const rule = rules[who], box = new THREE.Box3();
    const issue = (kind, what, amount) => issues.push({ kind, who, what, amount });
    scale.setFromMatrixScale(model.matrixWorld);
    if (!Number.isFinite(scale.lengthSq()) || Math.min(scale.x, scale.y, scale.z) <= 0) {
      issue("asset-scale", "invalid model scale");
      return;
    }
    const local = new THREE.Matrix4().copy(model.matrixWorld).invert();
    const toMetres = new THREE.Matrix4().makeScale(scale.x / unit, scale.y / unit, scale.z / unit).multiply(local);
    model.traverseVisible(mesh => {
      if (!mesh.isMesh || (mesh.isInstancedMesh && !mesh.count)) return;
      const part = mesh.name || mesh.geometry.type;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (!materials.length || materials.some(m => !m)) issue("asset-material", part + " missing material");
      else if (rule.lit && materials.some(m => !(m.isMeshStandardMaterial || m.isMeshLambertMaterial ||
        m.isMeshPhongMaterial || m.isMeshToonMaterial || m.lights))) issue("asset-material", part + " unlit");
      if (rule.shadows && !(mesh.castShadow && mesh.receiveShadow)) {
        const missing = [!mesh.castShadow && "cast", !mesh.receiveShadow && "receive"].filter(Boolean);
        issue("asset-shadow", part + " must " + missing.join(" and ") + " shadows");
      }
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      relative.multiplyMatrices(toMetres, mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, instance);
          box.union(tmp.copy(g.boundingBox).applyMatrix4(transform.multiplyMatrices(relative, instance)));
        }
      } else box.union(tmp.copy(g.boundingBox).applyMatrix4(relative));
    });
    if (box.isEmpty()) { issue("asset-empty", "no visible mesh bounds"); return; }
    const size = box.getSize(new THREE.Vector3());
    for (const [key, value] of [["width", size.x], ["height", size.y], ["depth", size.z]]) {
      const range = rule[key];
      if (!Number.isFinite(value)) issue("asset-scale", "invalid " + key);
      else if (range && (value < range[0] - 1e-5 || value > range[1] + 1e-5)) {
        issue("asset-scale", key + " expected " + range.join(" to ") + " m", +value.toFixed(4));
      }
    }
  });
  return issues;
}
