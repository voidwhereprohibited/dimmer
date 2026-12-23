// Small modelling kit: seeded noise, painted vertex colour, and merging.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

const hash = (x, y, z) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
export function noise(x, y = 0, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - i), v = f(y - j), w = f(z - k);
  const L = (a, b, t) => a + (b - a) * t;
  const row = (b, c) => L(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return L(L(row(0, 0), row(1, 0), v), L(row(0, 1), row(1, 1), v), w) * 2 - 1;
}

/** Colours every vertex: paint(x, y, z) returns [hex, hex, mix]. */
export function paint(geo, fn) {
  const p = geo.attributes.position, out = new Float32Array(p.count * 3);
  const a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [c, d, t] = fn(p.getX(i), p.getY(i), p.getZ(i));
    a.set(c).lerp(b.set(d), Math.max(0, Math.min(1, t))).toArray(out, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

export const worn = (base, dirt, scale = 3) => (x, y, z) => [base, dirt, 0.35 + 0.75 * noise(x * scale, y * scale, z * scale)];

/** Joins parts that share a material into one mesh. */
export function weld(parts, material) {
  const geos = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export const at = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  if (rx) geo.rotateX(rx);
  if (rz) geo.rotateZ(rz);
  if (ry) geo.rotateY(ry);
  return geo.translate(x, y, z);
};

/** A rod between two points. */
export function rod(a, b, r, r2 = r, sides = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(...A.add(B).multiplyScalar(0.5).toArray());
}

/** A soft round glow that always faces the camera. */
export function glow(colour, size, strength = 1) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.5)'); r.addColorStop(0.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: colour, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: strength }));
  s.scale.setScalar(size);
  return s;
}
