// BlockRig extra. VRM normalized humanoids are independent of Roblox Motor6D rigs.
// https://pixiv.github.io/three-vrm/docs/classes/three-vrm.VRMHumanoid.html
import { Group, Quaternion, Vector3 } from "three";
import { bonePoint, solveLimb } from "../video/limb.js";

const unit = x => Math.max(0, Math.min(1, x));

/** BlockRig extra. GLTFLoader plugin for older VRoid files with names on primitives. */
export function animeMorphPlugin(parser) {
  return {
    name: "BlockRigAnimeMorphs",
    async beforeRoot() {
      for (const mesh of parser.json.meshes ?? []) {
        if (mesh.extras?.targetNames) continue;
        const names = mesh.primitives?.[0]?.extras?.targetNames;
        if (!Array.isArray(names) || !names.length || !names.every(n => typeof n === "string" && n)
          || new Set(names).size !== names.length) continue;
        if (!mesh.primitives.every(p => p.targets?.length === names.length &&
          p.extras?.targetNames?.length === names.length && names.every((n,i) => p.extras.targetNames[i] === n))) continue;
        mesh.extras = { ...mesh.extras, targetNames: names.slice() };
      }
    }
  };
}

/** BlockRig extra. Load through a caller's GLTFLoader with VRMLoaderPlugin registered. */
export async function loadAnimeAvatar(loader, url) {
  const gltf = await loader.loadAsync(url);
  if (!gltf.userData?.vrm) throw new Error("Expected a VRM avatar. Register VRMLoaderPlugin before loading.");
  return createAnimeActor(gltf.userData.vrm);
}

/** BlockRig extra. Wrap a fresh three-vrm instance. Call pose once per sample, in any order. */
export function createAnimeActor(vrm) {
  const { humanoid, expressionManager: face, springBoneManager: springs } = vrm;
  if (!humanoid || !vrm.scene) throw new TypeError("A loaded VRM humanoid is required");
  const root = new Group(), basis = new Group();
  const legacy = vrm.meta?.metaVersion === "0";
  if (legacy) basis.rotation.y = Math.PI;
  root.add(basis);
  basis.add(vrm.scene);
  const bone = name => humanoid.getNormalizedBoneNode(name);
  const loose = [...new Set(Array.from(springs?.joints ?? [], joint => joint.bone))];
  const rest = loose.map(obj => obj.quaternion.clone());
  // Some VRM exports only bind full-face presets. Keep individual facial
  // controls accessible, including targets shared by multiple material groups.
  // https://threejs.org/docs/pages/Mesh.html#morphTargetDictionary
  const targets = new Map(), overridden = [];
  vrm.scene.traverse(mesh => {
    const values = mesh.morphTargetInfluences;
    if (!values) return;
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      if (!targets.has(name)) targets.set(name, []);
      targets.get(name).push({values, index, initial: values[index]});
    }
  });
  const morphNames = Object.freeze([...targets.keys()]);
  function pose({ bones = {}, grips = {}, reaches = {}, expressions = {}, morphs } = {}) {
    loose.forEach((obj, i) => obj.quaternion.copy(rest[i]));
    humanoid.resetNormalizedPose();
    for (const [name, value] of Object.entries(bones)) {
      const node = bone(name);
      if (!node) continue;
      if (value.isQuaternion) node.quaternion.copy(value);
      else node.rotation.set(...value, "XYZ");
    }
    for (const side of ["right", "left"]) {
      const sign = (side === "right" ? 1 : -1) * (legacy ? 1 : -1);
      const curl = unit(grips[side] ?? 0);
      if (curl) {
        for (const finger of ["Index", "Middle", "Ring", "Little"]) {
          for (const [joint, angle] of [["Proximal", 1.05], ["Intermediate", 1.45], ["Distal", 0.84]]) {
            bone(side + finger + joint)?.rotateZ(-sign * angle * curl);
          }
        }
        bone(side + "ThumbMetacarpal")?.rotateY(-0.42 * curl);
        bone(side + "ThumbProximal")?.rotateZ(-sign * curl * 0.84);
        bone(side + "ThumbDistal")?.rotateZ(-sign * curl * 0.52);
      }
      const reach = reaches[side];
      if (!reach) continue;
      const chain = ["UpperArm", "LowerArm", "Hand"].map(suffix => bone(side + suffix));
      if (chain.some(node => !node)) throw new Error("Missing " + side + " arm chain");
      solveLimb(...chain, reach.target, reach.orientation, reach.pole.clone());
    }
    humanoid.update();
    for (const {values,index,initial} of overridden) values[index] = initial;
    overridden.length = 0;
    face?.resetValues();
    if (face) {
      for (const [name, weight] of Object.entries(expressions)) face.setValue(name, unit(weight));
      face.update();
    }
    if (morphs) for (const [name, value] of Object.entries(morphs)) {
      for (const target of targets.get(name) ?? []) {
        target.values[target.index] = unit(value);
        overridden.push(target);
      }
    }
    root.updateMatrixWorld(true);
  }

  /** Simulate sequentially once, replay local rotations after pose() by absolute seconds. */
  function bakeSprings(frames, fps, direct) {
    if (!Number.isSafeInteger(frames) || frames < 1 || !Number.isFinite(fps) || fps <= 0)
      throw new RangeError("Expected positive frames and fps");
    if (!loose.length) return () => {};
    const data = new Float32Array(frames * loose.length * 4);
    const q = new Quaternion();
    for (let f = 0; f < frames; f++) {
      direct(f / fps);
      if (!f) { springs.setInitState(); springs.reset(); }
      springs.update(1 / fps);
      loose.forEach((obj, j) => obj.quaternion.toArray(data, (f * loose.length + j) * 4));
    }
    return seconds => {
      const frame = Math.max(0, Math.min(frames - 1, seconds * fps));
      const a = Math.floor(frame), b = Math.min(frames - 1, a + 1);
      loose.forEach((obj, j) => obj.quaternion.fromArray(data, (a * loose.length + j) * 4)
        .slerp(q.fromArray(data, (b * loose.length + j) * 4), frame - a).normalize());
      root.updateMatrixWorld(true);
    };
  }

  /** A normalized bone-local offset in metres, returned in world space. */
  const point = (name, offset = new Vector3()) => {
    const node = bone(name);
    if (!node) throw new RangeError("Missing VRM bone " + name);
    return bonePoint(node, offset);
  };
  return { root, vrm, bone, pose, point, bakeSprings, morphNames };
}
