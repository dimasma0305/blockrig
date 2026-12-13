// BlockRig extra. Like ParticleEmitter.LockedToPart = false, falling particles live in the world.
// https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter#LockedToPart
import * as THREE from "three";
import { rng, smooth } from "./motion.js";

// Choose the nearest copy of a world point. A camera move can only change its tile
// by an integer period, at the edge where both copies are already transparent.
const nearest = (x, eye, period) => x + period * Math.round((eye - x) / period);
// Offset each new fall by a non-repeating fraction of the field width.
const landing = (seed, cycle, step, area) => {
  const u = seed + cycle * step;
  return (u - Math.floor(u) - .5) * area;
};

function particles(root, name, count, vertices, Type, color, vertex, fragment) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * vertices * 3), 3);
  const alpha = new THREE.BufferAttribute(new Float32Array(count * vertices), 1);
  geometry.setAttribute("position", position.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("alpha", alpha.setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color(color) } },
    vertexShader: `
      attribute float alpha;
      varying float opacity;
      ${vertex}
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        opacity = alpha * smoothstep(1.6, 5., -mv.z);
        gl_Position = projectionMatrix * mv;
        #ifdef FLAKES
          gl_PointSize = clamp(pointScale * diameter / max(.1, -mv.z), 1., 32.);
        #endif
        #ifdef RINGS
          offset = uv;
        #endif
      }`,
    fragmentShader: `
      varying float opacity;
      uniform vec3 tint;
      #ifdef RINGS
        varying vec2 offset;
      #endif
      void main() {
        float a = opacity;
        ${fragment}
        if (a < .006) discard;
        gl_FragColor = vec4(tint, a);
      }`,
  });
  const object = new Type(geometry, material);
  object.name = name;
  object.frustumCulled = false;
  root.add(object);
  return { object, position, alpha, geometry, material };
}

/**
 * BlockRig extra. Frame-pure rain and snow over a flat floor and optional rainCover surfaces. Add root to the scene
 * at identity. area is the width of the repeating world field in studs. Pass at to
 * update for a single bounded shower, with its ground at `at.y`. Time is in seconds.
 * Each splash is the last landing of one of the falling drops. A cover follows the
 * current pose. Moving surfaces are sampled at render time, without history.
 */
export function createPrecipitation({ area = 46, top = 28, drops = 9000, flakes = 5000,
  splashes = 1400, scale = 900, ground = 0, cover } = {}) {
  if (![area, top, scale].every(n => Number.isFinite(n) && n > 0) || !Number.isFinite(ground))
    throw new RangeError("Expected a finite ground height and positive precipitation dimensions");
  if (![drops, flakes, splashes].every(n => Number.isInteger(n) && n >= 0))
    throw new RangeError("Expected non-negative particle counts");
  const root = new THREE.Group(), eye = new THREE.Vector3();
  root.name = "Weather";
  root.userData.noCollide = true;
  const rain = particles(root, "Rain", drops, 2, THREE.LineSegments, "#b8c8e8", "", "");
  const snow = particles(root, "Snow", flakes, 1, THREE.Points, "#ffffff",
    "attribute float diameter; uniform float pointScale;",
    "a *= 1. - smoothstep(.15, .5, length(gl_PointCoord - .5));");
  snow.material.defines = { FLAKES: 1 };
  snow.material.uniforms.pointScale = { value: scale * .12 };
  const count = Math.min(splashes, drops);
  const rings = particles(root, "Splashes", count, 4, THREE.Mesh, "#dfe8ff", "varying vec2 offset;",
    "float r = length(offset); a *= smoothstep(.60, .77, r) * (1. - smoothstep(.78, 1., r));");
  rings.material.defines = { RINGS: 1 };
  const indices = [], corners = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const v = 4*i;
    indices.push(v, v+1, v+2, v, v+2, v+3);
    corners.set([-1,-1, -1,1, 1,1, 1,-1], 8*i);
  }
  rings.geometry.setIndex(indices);
  rings.geometry.setAttribute("uv", new THREE.BufferAttribute(corners, 2));
  function seeds(n, seed, speed, variance) {
    const random = rng(seed);
    return Array.from({length: n}, () => ({
      x: random(), z: random(), phase: random(), threshold: random(),
      speed: speed + variance * (random() - .5), size: .6 + random(),
    }));
  }
  const water = seeds(drops, 11, 30, 9), ice = seeds(flakes, 37, 1.7, 1);
  snow.geometry.setAttribute("diameter", new THREE.Float32BufferAttribute(ice.map(s => s.size), 1));

  function update({rain: intensity = 0, wind = 0, snow: snowfall = 0, wet = 1}, time, camera, at) {
    rain.object.visible = intensity > .001 && drops > 0;
    rings.object.visible = rain.object.visible && count > 0;
    snow.object.visible = snowfall > .001 && flakes > 0;
    if (!rain.object.visible && !snow.object.visible) return;
    camera.getWorldPosition(eye);
    const floor = at ? at.y : ground;
    const fade = (x, z) => at ? 1 : 1 - smooth((Math.hypot(x-eye.x, z-eye.z) / area - .36) / .14);
    const slope = wind * .48;
    if (rain.object.visible) cover?.prepare(slope);
    if (rain.object.visible) for (let i = 0; i < drops; i++) {
      const s = water[i], cycle = s.phase + time * s.speed / top;
      const k = Math.floor(cycle), phase = cycle-k, y = (1-phase)*top;
      // Consecutive falls hit different points. Wind tilts the whole path about its
      // impact, so the streak and the actual trajectory have the same direction.
      const x = landing(s.x, k, .618034, area) - slope*y;
      const z = landing(s.z, k, .414214, area);
      const px = at ? at.x+x : nearest(x, eye.x, area);
      const pz = at ? at.z+z : nearest(z, eye.z, area);
      const visible = smooth((intensity-s.threshold)*24 + .5);
      const roof = cover ? cover.height(px+slope*y,pz,floor)-floor : 0;
      const landed = y <= roof;
      const a = landed ? 0 : visible * fade(px,pz) * smooth(phase*16) * .36;
      const length = Math.min(s.speed/48, top-y);
      rain.position.setXYZ(2*i, px, floor+y, pz);
      rain.position.setXYZ(2*i+1, px-slope*length, floor+y+length, pz);
      rain.alpha.setX(2*i, a);
      rain.alpha.setX(2*i+1, a*.12);
      if (i >= count) continue;
      const hx = landing(s.x, k - 1, .618034, area);
      const hz = landing(s.z, k - 1, .414214, area);
      // A roof is struck before the nominal end of this cycle. Once the
      // next fall starts, carry the previous impact for the rest of its life.
      const gx = landed ? px+slope*y : at ? at.x+hx : nearest(hx, eye.x, area);
      const cz = landed ? pz : at ? at.z+hz : nearest(hz, eye.z, area);
      const rise = landed ? roof : cover ? cover.height(gx,cz,floor)-floor : 0;
      const cx = gx - slope*rise;
      const age = rise >= top ? 1 : Math.min(1, (landed ? rise-y : phase*top+rise) / s.speed / .29);
      const radius = (.025 + (.135 + .038 * s.size) * Math.sqrt(age)) * (rise > .45 ? .48 : 1);
      const alpha = .37 * visible * Math.max(.3, wet) * (1-age) * fade(cx,cz);
      for (let j = 4*i; j < 4*i+4; j++) {
        rings.position.setXYZ(j, cx+corners[2*j]*radius, floor+rise+.012, cz+corners[2*j+1]*radius);
        rings.alpha.setX(j, alpha);
      }
    }
    if (snow.object.visible) cover?.prepare(0);
    if (snow.object.visible) for (let i = 0; i < flakes; i++) {
      const s = ice[i], cycle = s.phase + time * s.speed / top, phase = cycle - Math.floor(cycle);
      const x = (s.x-.5)*area + .6*Math.sin(time*s.speed + s.z*40) + wind*phase*top*.6;
      const z = (s.z-.5)*area + .4*Math.cos(time*.7 + s.x*30);
      const px = at ? at.x+x : nearest(x, eye.x, area);
      const pz = at ? at.z+z : nearest(z, eye.z, area);
      snow.position.setXYZ(i, px, floor + (1-phase)*top, pz);
      const under = cover && floor+(1-phase)*top <= cover.height(px,pz,floor);
      snow.alpha.setX(i, under ? 0 : .9*smooth((snowfall-s.threshold)*24+.5)*fade(px,pz)*smooth(phase*12));
    }
    for (const layer of [rain, rings, snow]) if (layer.object.visible) {
      layer.position.needsUpdate = layer.alpha.needsUpdate = true;
    }
  }
  return { root, update, dispose() {
    if (root.parent) root.parent.remove(root);
    for (const layer of [rain, rings, snow]) { layer.geometry.dispose(); layer.material.dispose(); }
  } };
}
