// The anglerfish. Body is a skin stretched over measured rings; the jaw hinges,
// the lure hangs on a bent spine, and the tail swims in the vertex shader.
import * as THREE from 'three';
import { noise, paint, weld, at, rng, glow } from './kit.js';

// ring: [x from the lip back, half height, half width, centre height]
const RINGS = [[0, .62, .74, .1], [-.18, .84, .88, .1], [-.5, 1.02, 1, .1], [-.95, 1.05, .98, .08], [-1.45, .9, .82, .05], [-1.95, .64, .56, .03], [-2.4, .4, .32, .02], [-2.8, .24, .17, .02], [-3.05, .2, .1, .02]];

function skinOver(rings, sides, from, to, rough) {
  const pos = [], idx = [], rows = [];
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < 4; k++) {
    const t = k / 4, a = rings[i], b = rings[i + 1];
    rows.push(a.map((v, n) => v + (b[n] - v) * (n ? t * t * (3 - 2 * t) * .4 + t * .6 : t)));
  }
  rows.push(rings.at(-1));
  rows.forEach(([x, h, w, c]) => {
    for (let j = 0; j <= sides; j++) {
      const a = from + (to - from) * (j / sides);
      const y = Math.sin(a), z = Math.cos(a);
      const lump = 1 + rough * (noise(x * 2.3, y * 2.6, z * 2.6) + .6 * noise(x * 6, y * 6, z * 6));
      pos.push(x, c + y * h * lump, z * w * lump);
    }
  });
  const n = sides + 1;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < sides; j++) {
    const p = i * n + j;
    idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fin(points, colour = '#8a2219') {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
  return paint(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }), (x, y) => [colour, '#c4533a', .5 + .7 * Math.sin(x * 17 + y * 5)]);
}

/** Teeth along an arc of the lip. up = 1 points up, -1 points down. */
function teeth(count, w, h, up, seed) {
  const r = rng(seed), out = [];
  for (let i = 0; i < count; i++) {
    const a = Math.PI * (.06 + .88 * (i / (count - 1)));
    const long = (.2 + .34 * r()) * (i % 2 ? .65 : 1);
    const g = new THREE.ConeGeometry(.045, long, 5).translate(0, long / 2, 0);
    if (up < 0) g.rotateX(Math.PI);
    g.rotateZ(up * .22);
    out.push(g.translate(Math.sin(a) * .1 + r() * .03, -up * h * Math.sin(a), Math.cos(a) * w));
  }
  return out.map((g) => paint(g, (x, y) => ['#e9dfb8', '#8d6b3c', .25 + .5 * noise(x * 9, y * 9)]));
}

export function makeCreature() {
  const swim = { value: 0 }, sway = { value: .16 };
  const hide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .04, side: THREE.DoubleSide, transparent: true, emissive: '#3a0a04', emissiveIntensity: .5 });
  hide.onBeforeCompile = (s) => {
    s.uniforms.uSwim = swim; s.uniforms.uSway = sway;
    s.vertexShader = 'uniform float uSwim, uSway;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float back = smoothstep(0.4, 3.6, -transformed.x);
      transformed.z += sin(uSwim + transformed.x * 1.1) * uSway * back * 3.0;`);
  };
  const bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, transparent: true });

  const skin = (x, y, z) => [y < -.35 ? '#ee9a76' : '#e0492c', '#7a1a18', .35 + .8 * noise(x * 3.2, y * 3.2, z * 3.2) + (y > .7 ? .3 : 0)];
  const parts = [paint(skinOver(RINGS, 28, 0, Math.PI * 2, .055), skin)];
  // Lip, gill folds and warts give the outline something to catch the light.
  const lip = new THREE.TorusGeometry(.7, .09, 8, 26, Math.PI).rotateY(Math.PI / 2).scale(1, .9, 1.05).translate(.02, .1, 0);
  parts.push(paint(lip, () => ['#ff7a52', '#a02a1c', .3]));
  const r = rng(77);
  for (let i = 0; i < 46; i++) {
    const a = -.4 + r() * (Math.PI + .8), x = -.25 - r() * 1.7, k = 1 - Math.max(0, -x - 1) * .42;
    parts.push(paint(new THREE.ConeGeometry(.05 + r() * .05, .1 + r() * .16, 5).rotateX(Math.PI / 2 - a).translate(x, .1 + Math.sin(a) * 1.0 * k, Math.cos(a) * .97 * k), () => ['#ff9a6a', '#a83222', r()]));
  }
  parts.push(at(fin([[0, 0], [-.35, .75], [-.55, .35], [-.8, .95], [-.95, .4], [-1.25, .8], [-1.3, .05]]), -1.35, .72, -.015));
  parts.push(at(fin([[0, .1], [-.95, .95], [-.75, .4], [-1.2, .3], [-.85, 0], [-1.2, -.35], [-.75, -.4], [-.9, -.95], [0, -.1]]), -2.95, 0, -.015));
  for (const s of [1, -1]) parts.push(at(fin([[0, .12], [-.75, .5], [-.6, .16], [-.95, .05], [-.6, -.1], [-.75, -.4], [0, -.14]]), -1.0, -.1, s * .9, 0, s * .75));
  const body = weld(parts, hide);

  const throat = new THREE.Mesh(new THREE.SphereGeometry(.68, 16, 12).scale(.7, .95, 1), new THREE.MeshBasicMaterial({ color: '#0b0203', transparent: true }));
  throat.position.set(-.35, 0, 0);

  const jaw = new THREE.Group();
  const bowl = paint(skinOver([[.42, .5, .72, 0], [.2, .66, .84, 0], [-.2, .74, .9, 0], [-.7, .6, .84, .04]], 18, Math.PI, Math.PI * 2, .05), skin);
  const lowLip = new THREE.TorusGeometry(.62, .09, 8, 22, Math.PI).rotateX(Math.PI).rotateY(Math.PI / 2).scale(1, .82, 1.16).translate(.42, 0, 0);
  jaw.add(weld([bowl, paint(lowLip, () => ['#ff7a52', '#a02a1c', .3])], hide));
  jaw.add(weld(teeth(13, .7, .5, 1, 5).map((g) => g.translate(.42, 0, 0)), bone));
  jaw.position.set(-.35, -.18, 0);
  const upper = weld(teeth(15, .7, .62, -1, 9).map((g) => g.translate(0, .1, 0)), bone);

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#e8f3c8', emissive: '#c6e38a', emissiveIntensity: .7, roughness: .2, transparent: true });
  const eyes = weld([1, -1].map((s) => new THREE.SphereGeometry(.13, 12, 10).translate(-.3, .72, s * .62)), eyeMat);
  const pupils = weld([1, -1].map((s) => new THREE.SphereGeometry(.07, 8, 8).translate(-.21, .75, s * .69)), new THREE.MeshBasicMaterial({ color: '#000', transparent: true }));

  const curve = new THREE.CatmullRomCurve3([[-.55, 1.05, 0], [-.35, 1.75, 0], [.35, 2.05, 0], [1, 1.75, .05], [1.15, 1.35, .05]].map((p) => new THREE.Vector3(...p)));
  const stalk = weld([paint(new THREE.TubeGeometry(curve, 20, .035, 6), () => ['#c8452e', '#6b1a14', .4])], hide);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#b8ffd0', transparent: true });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), bulbMat);
  bulb.position.set(1.16, 1.24, .05);
  const halo = glow('#5dffa0', 1.5, .8);
  bulb.add(halo);

  const group = new THREE.Group();
  group.add(body, throat, jaw, upper, eyes, pupils, stalk, bulb);
  const mats = [hide, bone, eyeMat, bulbMat, pupils.material, throat.material];
  return {
    group,
    /** gape 0..1, alpha 0..1 */
    pose(time, gape, alpha = 1, effort = 1) {
      swim.value = time * (4 + effort * 9);
      sway.value = .07 + effort * .1;
      jaw.rotation.z = -.05 - gape * .75;
      for (const m of mats) m.opacity = alpha;
      halo.material.opacity = alpha * .8;
      group.visible = alpha > .01;
    },
  };
}
