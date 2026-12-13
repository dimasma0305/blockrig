/** Prefer the selected Roblox item. An installed pack can cover an unavailable
 * catalog decal before we need to reuse another expression.
 * @param {import("./roblox").RobloxCast | null} rb
 * @param {{item:string,alternate?:string}} reaction */
export function reactionItem(rb, {item, alternate}) {
  return alternate && rb?.decals[alternate] && !rb.faces[item] && !rb.decals[item] ? alternate : item;
}

// Neutral is a story cue. Each actor returns to their own resting expression.
/** @param {import("./characters").Person} p @param {string | undefined} face */
export function expressionName(p, face) {
  if (face && face !== "neutral") return face;
  return p.restingFace ?? "neutral";
}

// Only an explicitly paired mouth decal can share the head with an eye accessory.
// https://create.roblox.com/docs/reference/engine/classes/Decal
/** @param {import("./characters").Person} p @param {string | undefined} face */
export function showExpression(p, face) {
  const name = expressionName(p, face);
  p.expression = name;
  const omit = p.refinement?.expression(name) ?? [];
  const hasDecal = !!p.face?.images?.[name];
  if (p.decal) {
    p.decal.visible = hasDecal;
    if (p.decalOffsets) p.decal.position.y = p.decalOffsets.get(name) ?? 0;
  }
  if (hasDecal) { p.face.set(name); p.rig.updateFace(); }
  if (p.faceSets) {
    const show = new Set(hasDecal
      ? (p.layeredDecals?.has(name) ? p.faceSets[name] : [])
      : p.faceSets[name] ?? p.faceSets.neutral ?? []);
    for (const mesh of omit) show.delete(mesh);
    for (const set of Object.values(p.faceSets)) for (const o of set) o.visible = show.has(o);
  }
}
