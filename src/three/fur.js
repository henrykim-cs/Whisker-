import * as THREE from 'three';

// Shell fur: the same skin is drawn many times, each copy pushed a little further out.
// Every copy keeps only the pixels that belong to a strand, so the stack reads as fur.

const HASH = /* glsl */`
  float furHash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }`;

export function furMaterial({ map = null, vertexColors = false, color = 0xffffff, density = 34, shared }) {
  const m = new THREE.MeshLambertMaterial({
    map, vertexColors, color,
    // soft strand edges from the canvas's own antialiasing, with no sorting to do
    alphaToCoverage: true, blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const own = { uDensity: { value: density } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aLen; attribute vec3 aComb; attribute float aShell; attribute vec3 aRest;
        uniform float uLength; uniform vec3 uSway;
        varying float vShell; varying vec3 vSkin; varying float vLen;`)
      .replace('#include <begin_vertex>', `
        vShell = aShell; vSkin = aRest; vLen = aLen;
        vec3 lie = aComb * aShell + uSway * aShell * aShell;
        vec3 grow = normalize(normal + lie);
        vec3 transformed = position + grow * uLength * aLen * aShell;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uDensity; varying float vShell; varying vec3 vSkin; varying float vLen; ${HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // bend the grid and nudge each strand off centre, or the rows show
        vec3 q = vSkin * uDensity;
        q += .34 * sin(q.yzx * 1.7 + 1.3);
        vec3 cell = floor(q);
        float seed = furHash(cell);
        float tall = .3 + .7 * seed;
        if (vShell > .001) {
          if (vLen < .02) discard;
          vec3 off = (fract(seed * vec3(17.3, 31.7, 59.1)) - .5) * .5;
          float r = length(fract(q) - .5 - off);
          float keep = .82 * (1. - pow(vShell / tall, 1.7)) - r;
          diffuseColor.a = clamp(keep / fwidth(r) + .5, 0., 1.);
          if (keep < -fwidth(r) * .5 || vShell > tall) discard;
        }
        // dark at the roots, light at the tips, and no two strands quite alike
        float tip = mix(1., vShell / tall, step(.02, vLen));
        diffuseColor.rgb *= mix(.74, 1.1, tip) * (.92 + .16 * fract(seed * 91.7));`);
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}

// The skin itself plus its shells, as one group.
export function furMesh(geometry, material, shells) {
  const group = new THREE.Group();
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
  if (!g.attributes.aRest) g.setAttribute('aRest', geometry.attributes.position);
  const height = new THREE.InstancedBufferAttribute(new Float32Array(shells + 1), 1);
  g.setAttribute('aShell', height);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  // fewer shells means bigger steps between them, not shorter fur
  group.userData.thin = (k) => {
    const n = Math.max(4, Math.round(shells * k));
    for (let i = 0; i <= n; i++) height.array[i] = i / n;
    height.needsUpdate = true;
    g.instanceCount = n + 1;
  };
  group.userData.thin(1);
  const fur = new THREE.Mesh(g, material);
  fur.receiveShadow = true;
  fur.frustumCulled = false;
  // a plain copy that only exists to cast the shadow
  const caster = new THREE.Mesh(geometry, SHADOW_ONLY);
  caster.castShadow = true;
  caster.frustumCulled = false;
  group.add(fur, caster);
  return group;
}

const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
