import * as THREE from "three";

// https://create.roblox.com/docs/reference/engine/classes/Lighting#EnvironmentSpecularScale
// Roblox does not specify a planar reflection pass. This extra supplements
// environment reflections with a small render of selected nearby objects.
// https://threejs.org/docs/pages/WebGLRenderTarget.html
const vertexShader = `
  uniform mat4 reflectionVP;
  varying vec4 reflected;
  varying vec3 world;
  void main(){
    vec4 point = modelMatrix * vec4(position,1.);
    reflected = reflectionVP * point;
    world = point.xyz;
    gl_Position = projectionMatrix * viewMatrix * point;
  }`;
const fragmentShader = `
  uniform sampler2D image;
  uniform vec2 blur;
  uniform float strength, ripple, seconds, puddles;
  float poolHash(vec2 p){
    vec3 v=fract(vec3(p.xyx)*.1031);
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float poolNoise(vec2 p){
    vec2 k=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(poolHash(k),poolHash(k+vec2(1.,0.)),f.x),
               mix(poolHash(k+vec2(0.,1.)),poolHash(k+1.),f.x),f.y);
  }
  uniform vec3 normalWS;
  varying vec4 reflected;
  varying vec3 world;
  void main(){
    if(reflected.w <= 0.) discard;
    vec2 p = .5 + .5 * reflected.xy/reflected.w;
    float a = dot(world,vec3(.79,.46,.22));
    float b = dot(world,vec3(.17,.35,.95));
    // World-anchored variation in the wet surface, independent of screen motion.
    p += ripple * vec2(sin(8.*a+32.*b+seconds*2.), sin(11.*b-23.*a+seconds*1.8)) * .002;
    float fade = smoothstep(0.,.025,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
    vec4 c = texture2D(image,p)*.36;
    c += .16*(texture2D(image,p+blur)+texture2D(image,p-blur)
      +texture2D(image,p+vec2(blur.x,-blur.y))+texture2D(image,p+vec2(-blur.x,blur.y)));
    float facing = clamp(dot(normalize(cameraPosition-world),normalWS),0.,1.);
    float pooling = 0.;
    if(puddles>0.){
      vec2 ground = world.xz * vec2(.54,.83);
      float n = .68*poolNoise(ground)+.24*poolNoise(2.63*ground)+.08*poolNoise(8.4*ground);
      pooling = smoothstep(.49,.58,n);
    }
    // Clear pixels are transparent black. Undo premultiplication after filtering.
    float fresnel = .22+.78*pow(1.-facing,2.);
    vec3 color = c.rgb/max(.001,c.a);
    float mirror = c.a*mix(1.,.46+1.32*pooling,puddles);
    float sky = (1.-c.a)*puddles*pooling*.45;
    gl_FragColor = vec4((mirror*color+sky*vec3(.34,.53,.69))/max(.001,mirror+sky),
      min(1.,(mirror+sky)*strength*fade*fresnel));
  }`;

/**
 * BlockRig extra. A local planar reflection for wet pavement or display glass.
 * Place mesh with local +Z toward the viewer. Call update before the main
 * render using selected nearby meshes. The unlit pass borrows geometry and
 * maps from single-material actors, omitting outlines and particle effects.
 * Set puddles (0..1) on horizontal wet pavement to pool reflections in world space.
 * Width and height are in studs, resolution is the buffer height in pixels.
 */
export function localReflection({width,height,resolution=384,blur=1}={}) {
  if (![width,height,resolution,blur].every(Number.isFinite) || width<=0 || height<=0 || resolution<1 || blur<0)
    throw new RangeError("Expected positive reflection dimensions and nonnegative blur");
  const buffer = new THREE.WebGLRenderTarget(1,1);
  const scene = new THREE.Scene(), mirror = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane(), normal = plane.normal, origin = new THREE.Vector3();
  const vp = new THREE.Matrix4(), step = new THREE.Vector2(), clear = new THREE.Color();
  const uniforms = {image:{value:buffer.texture},reflectionVP:{value:vp},normalWS:{value:normal},
    blur:{value:step},seconds:{value:0},strength:{value:0},puddles:{value:0},ripple:{value:0}};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height),
    new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name="Local reflection";
  mesh.visible=false;
  mesh.userData.noCollide=true;
  const copies = new Map();
  function project(source) {
    const m=source.material;
    if (!source.isMesh || source.isInstancedMesh || Array.isArray(m) || !m?.color ||
        !m.visible || !m.colorWrite || m.side===THREE.BackSide || m.opacity<.5) return;
    let proxy=copies.get(source);
    if (!proxy) {
      const mat=new THREE.MeshBasicMaterial({side:m.side,alphaTest:Math.max(.35,m.alphaTest || 0),map:m.map ?? null});
      proxy=source.isSkinnedMesh ? new THREE.SkinnedMesh(source.geometry,mat) : new THREE.Mesh(source.geometry,mat);
      if (source.isSkinnedMesh) {
        if ("skinning" in mat) mat.skinning=true;
        proxy.bindMode=source.bindMode;
        proxy.bind(source.skeleton,source.bindMatrix);
      }
      proxy.matrixAutoUpdate=false;
      proxy.frustumCulled=!source.isSkinnedMesh;
      copies.set(source,proxy); scene.add(proxy);
    }
    proxy.visible=true;
    proxy.matrix.copy(source.matrixWorld);
    proxy.matrixWorldNeedsUpdate=true;
    proxy.material.color.copy(m.color);
    if (proxy.material.map!==m.map) { proxy.material.map=m.map ?? null; proxy.material.needsUpdate=true; }
    if (source.morphTargetInfluences) proxy.morphTargetInfluences=source.morphTargetInfluences;
  }
  return {
    mesh,
    update(gl,camera,roots,{strength=.4,ripple=0,seconds=0,puddles=0}={}) {
      mesh.visible=false;
      if (!(strength>0) || !roots.length) return;
      mesh.updateWorldMatrix(true,false); camera.updateWorldMatrix(true,false);
      normal.set(0,0,1).transformDirection(mesh.matrixWorld);
      origin.setFromMatrixPosition(mesh.matrixWorld);
      plane.setFromNormalAndCoplanarPoint(normal,origin);
      camera.getWorldPosition(mirror.position);
      const d=plane.distanceToPoint(mirror.position);
      if (d<=0) return;
      mirror.position.addScaledVector(normal,-2*d);
      const ahead=camera.getWorldDirection(new THREE.Vector3()).reflect(normal);
      mirror.up.setFromMatrixColumn(camera.matrixWorld,1).normalize().reflect(normal);
      mirror.lookAt(ahead.add(mirror.position));
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      mirror.updateMatrixWorld(true);
      vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      buffer.setSize(Math.max(1,Math.round(resolution*camera.aspect)),Math.round(resolution));
      step.set(blur/buffer.width,blur/buffer.height);
      uniforms.seconds.value=seconds;
      uniforms.ripple.value=ripple;
      uniforms.puddles.value=Math.min(1,Math.max(0,puddles));
      uniforms.strength.value=Math.min(1,strength);
      for (const proxy of copies.values()) proxy.visible=false;
      for (const root of roots) {
        root.updateWorldMatrix(true,true);
        root.traverseVisible(project);
      }
      const target=gl.getRenderTarget(), planes=gl.clippingPlanes, auto=gl.autoClear;
      gl.getClearColor(clear); const alpha=gl.getClearAlpha();
      try {
        gl.clippingPlanes=[plane]; gl.autoClear=true;
        gl.setClearColor(0,0); gl.setRenderTarget(buffer);
        gl.render(scene,mirror);
        mesh.visible=true;
      } finally {
        gl.setRenderTarget(target); gl.setClearColor(clear,alpha);
        gl.clippingPlanes=planes; gl.autoClear=auto;
      }
    },
    dispose(){
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose(); mesh.material.dispose(); buffer.dispose();
      for (const proxy of copies.values()) { scene.remove(proxy); proxy.material.dispose(); }
      copies.clear();
    },
  };
}
