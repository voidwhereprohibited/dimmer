// The beacon: a wound-spring machine with a lantern on a mast. Its seven gauge
// lamps are the seven seconds of work a round needs.
import * as THREE from 'three';
import { paint, weld, at, rod, worn, glow } from './kit.js';

export function makeBeacon() {
  const iron = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .55 });
  const steel = worn('#4f6b66', '#5a2f1a', 4), dark = worn('#2f3f3e', '#46261a', 5), brass = worn('#c98d3a', '#54340f', 7);
  const group = new THREE.Group();
  const p = [
    paint(at(new THREE.CylinderGeometry(1.0, 1.15, .22, 6), 0, .11, 0), dark),
    paint(at(new THREE.CylinderGeometry(.62, .74, .95, 20), 0, .68, 0), steel),
    paint(at(new THREE.TorusGeometry(.64, .06, 8, 28).rotateX(Math.PI / 2), 0, 1.13, 0), brass),
    paint(at(new THREE.SphereGeometry(.6, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .5, 1), 0, 1.14, 0), steel),
  ];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .26; p.push(paint(at(new THREE.CylinderGeometry(.07, .07, .12, 6), Math.cos(a) * .93, .26, Math.sin(a) * .93), brass)); }
  for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; p.push(paint(new THREE.SphereGeometry(.03, 6, 5).translate(Math.cos(a) * .69, .4, Math.sin(a) * .69), brass)); }
  // lattice mast
  const H = 5.6, foot = .34, top = .16, c = (i, y) => { const r = foot + (top - foot) * ((y - 1.2) / (H - 1.2)), a = i * Math.PI / 2 + Math.PI / 4; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < 4; i++) {
    p.push(paint(rod(c(i, 1.2), c(i, H), .035), dark));
    for (let k = 0; k < 7; k++) { const y = 1.3 + k * .6; p.push(paint(rod(c(i, y), c((i + 1) % 4, y + .6), .015, .015, 5), steel)); }
  }
  // lantern head, hung out over the diver on an arm
  const X = .98, q = [paint(at(new THREE.CylinderGeometry(.34, .34, .07, 18), 0, H + .02, 0), brass), paint(at(new THREE.ConeGeometry(.42, .3, 18), 0, H + .78, 0), brass), paint(at(new THREE.SphereGeometry(.07, 8, 6), 0, H + .98, 0), brass)];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.push(paint(rod([Math.cos(a) * .3, H, Math.sin(a) * .3], [Math.cos(a) * .3, H + .66, Math.sin(a) * .3], .016, .016, 5), brass)); }
  p.push(...q.map((g) => g.translate(X, 0, 0)));
  p.push(paint(rod([0, H - .1, 0], [0, H + 1.25, 0], .09, .05), dark), paint(rod([-.3, H + 1.12, 0], [X + .05, H + 1.12, 0], .045), dark), paint(rod([0, H + .35, 0], [X - .3, H + 1.1, 0], .03), steel), paint(rod([X, H + .95, 0], [X, H + 1.14, 0], .025), brass));
  group.add(weld(p, iron));

  // flywheel with real teeth, and the crank the diver turns
  const s = new THREE.Shape(), T = 18;
  for (let i = 0; i < T * 4; i++) { const a = i / (T * 4) * Math.PI * 2, r = i % 4 < 2 ? .6 : .5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * .28, Math.sin(a) * .28, .1, 0, Math.PI * 2, true); s.holes.push(h); }
  const wheel = new THREE.Group();
  wheel.add(weld([
    paint(new THREE.ExtrudeGeometry(s, { depth: .09, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }).rotateY(Math.PI / 2), brass),
    paint(rod([-.35, 0, 0], [.22, 0, 0], .06), steel),
    paint(rod([.2, 0, 0], [.2, .36, 0], .045), steel),
    paint(rod([.18, .34, 0], [.5, .34, 0], .05), worn('#6b4a2c', '#2c1d10')),
  ], iron));
  wheel.position.set(.78, .95, 0);
  group.add(wheel);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd89a' }));
  bulb.position.set(X, H + .33, 0);
  const halo = glow('#ffc26b', 3.4, .9);
  bulb.add(halo);
  group.add(bulb);

  const gauges = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.105, 12, 10), new THREE.MeshBasicMaterial({ color: '#12201d' }));
    m.position.set(.1, 1.75 + i * .5, .36 - i * .022);
    const g = glow('#7dffc4', .9, 0);
    m.add(g);
    group.add(m);
    gauges.push({ m, g });
  }
  const off = new THREE.Color('#1c2b28'), on = new THREE.Color('#c9ffe4'), hot = new THREE.Color('#fff4dc'), low = new THREE.Color('#c9702a');
  return {
    group,
    height: H + .3,
    /** done 0..1, turning in radians, power 0..1 (what the lantern has left) */
    set(done, turning, power) {
      wheel.rotation.x = turning;
      gauges.forEach(({ m, g }, i) => {
        const f = Math.max(0, Math.min(1, done * 7 - i));
        m.material.color.lerpColors(off, on, f);
        g.material.opacity = f * .8;
      });
      bulb.material.color.lerpColors(low, hot, power);
      halo.material.opacity = .25 + .7 * power;
      halo.scale.setScalar(1.6 + 2.4 * power);
    },
  };
}
