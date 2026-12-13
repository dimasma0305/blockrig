// Only an explicitly paired mouth decal can share the head with an eye accessory.
// https://create.roblox.com/docs/reference/engine/classes/Decal
/** @param {import("./characters").Person} p @param {string | undefined} face */
export function showExpression(p, face) {
  const name = face ?? "neutral";
  p.expression = name;
  const omit = p.refinement?.expression(name) ?? [];
  const hasDecal = !!p.face?.images?.[name];
  if (p.decal) p.decal.visible = hasDecal;
  if (hasDecal) { p.face.set(name); p.rig.updateFace(); }
  if (p.faceSets) {
    const show = new Set(hasDecal
      ? (p.layeredDecals?.has(name) ? p.faceSets[name] : [])
      : p.faceSets[name] ?? p.faceSets.neutral ?? []);
    for (const mesh of omit) show.delete(mesh);
    for (const set of Object.values(p.faceSets)) for (const o of set) o.visible = show.has(o);
  }
}
