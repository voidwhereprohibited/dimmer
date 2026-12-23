// A hard-hat diver, posed from joints: hips, spine, shoulders, elbows.
import * as THREE from 'three';
import { paint, weld, at, rod, worn } from './kit.js';

export function makeDiver() {
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const brass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .72 });
  const glass = new THREE.MeshStandardMaterial({ color: '#0c1a1c', roughness: .08, metalness: .3, emissive: '#ffb65c', emissiveIntensity: .25 });
  const canvas = worn('#c9b48a', '#6f6247', 5), metal = worn('#d79a3e', '#5e3a16', 7), lead = worn('#5b6064', '#25282a', 6);

  const root = new THREE.Group();
  const legs = [];
  for (const s of [1, -1]) {
    legs.push(paint(at(new THREE.CapsuleGeometry(.15, .5, 5, 12), 0, .55, s * .19, 0, 0, 0), canvas));
    legs.push(paint(at(new THREE.TorusGeometry(.155, .03, 6, 14).rotateX(Math.PI / 2), 0, .42, s * .19), worn('#8a7448', '#4a3d26')));
  }
  root.add(weld(legs, cloth));
  root.add(weld([1, -1].flatMap((s) => [
    paint(at(new THREE.BoxGeometry(.46, .12, .25), .07, .06, s * .19), lead),
    paint(at(new THREE.SphereGeometry(.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), .12, .11, s * .19), metal),
    paint(at(new THREE.CylinderGeometry(.13, .15, .16, 12), 0, .18, s * .19), metal),
  ]), brass));

  const torso = new THREE.Group();
  torso.position.y = .92;
  torso.add(weld([
    paint(new THREE.CapsuleGeometry(.29, .34, 6, 16).scale(.88, 1, 1.08).translate(0, .3, 0), canvas),
    ...[.02, .16].map((y) => paint(new THREE.TorusGeometry(.3, .03, 6, 20).rotateX(Math.PI / 2).scale(.88, 1, 1.05).translate(0, y, 0), worn('#8a7448', '#4a3d26'))),
  ], cloth));
  const helm = [
    // breastplate
    paint(new THREE.LatheGeometry([[.2, .74], [.24, .7], [.36, .62], [.4, .52], [.385, .46]].map((p) => new THREE.Vector2(...p)), 24).scale(.92, 1, 1.05), metal),
    paint(new THREE.TorusGeometry(.225, .045, 8, 22).rotateX(Math.PI / 2).translate(0, .75, 0), metal),
    paint(new THREE.BoxGeometry(.09, .22, .26).translate(.32, .28, 0), lead),
    paint(new THREE.BoxGeometry(.2, .46, .36).translate(-.33, .32, 0), worn('#6f7a52', '#2f3524', 6)),
  ];
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; helm.push(paint(new THREE.SphereGeometry(.025, 6, 5).translate(Math.cos(a) * .35, .56, Math.sin(a) * .39), metal)); }
  torso.add(weld(helm, brass));

  const head = new THREE.Group();
  head.position.y = 1.02;
  const parts = [paint(new THREE.SphereGeometry(.31, 26, 20).scale(1, 1.06, 1), metal), paint(new THREE.CylinderGeometry(.05, .07, .12, 10).translate(-.08, .34, 0), metal)];
  const panes = [];
  for (const [yaw, r] of [[0, .16], [1.35, .11], [-1.35, .11]]) {
    const place = (g) => g.rotateY(Math.PI / 2).translate(.285, 0, 0).rotateY(yaw);
    parts.push(paint(place(new THREE.TorusGeometry(r, .035, 8, 20)), metal));
    for (let k = 0; k < 6; k++) parts.push(paint(place(new THREE.SphereGeometry(.018, 5, 4).translate(Math.cos(k) * r, Math.sin(k * 1.047) * r, .035)), metal));
    for (const o of yaw ? [0] : [-.05, .05]) parts.push(paint(place(new THREE.CylinderGeometry(.012, .012, r * 2, 6).translate(o, 0, .03)), metal));
    panes.push(place(new THREE.CircleGeometry(r, 18).translate(0, 0, .012)));
  }
  head.add(weld(parts, brass), weld(panes, glass));
  torso.add(head);

  const arm = (s) => {
    const shoulder = new THREE.Group(), elbow = new THREE.Group();
    shoulder.position.set(0, .48, s * .36);
    shoulder.add(weld([paint(new THREE.CapsuleGeometry(.105, .26, 5, 10).translate(0, -.17, 0), canvas)], cloth));
    elbow.position.y = -.38;
    elbow.add(weld([paint(new THREE.CapsuleGeometry(.09, .24, 5, 10).translate(0, -.15, 0), canvas)], cloth));
    elbow.add(weld([paint(new THREE.CylinderGeometry(.1, .1, .07, 12).translate(0, -.28, 0), metal), paint(new THREE.SphereGeometry(.095, 10, 8).scale(1, 1.2, .8).translate(0, -.4, 0), worn('#6b4a2c', '#2c1d10'))], brass));
    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };
  const R = arm(1), L = arm(-1);
  root.add(torso);

  const mix = (a, b, t) => a + (b - a) * t;
  let bend = 0, look = 0;
  return {
    root,
    /** work 0..1 leans in and cranks; alarm 0..1 throws an arm up; face = where to look, relative. */
    pose(dt, time, { work, alarm, face = 0 }) {
      const k = 1 - Math.exp(-dt * 14);
      bend = mix(bend, work, k);
      look = mix(look, work ? 0 : face, k);
      const c = time * 8;
      torso.rotation.z = -.42 * bend + Math.sin(c) * .05 * bend + Math.sin(time * 1.3) * .015;
      torso.rotation.y = look * .45;
      head.rotation.y = look * .55;
      head.rotation.z = -.2 * bend;
      R.shoulder.rotation.z = mix(.18, 1.15 + Math.cos(c) * .3, bend) + alarm * 1.7;
      R.elbow.rotation.z = mix(.3, .55 + Math.sin(c) * .4, bend) + alarm * .3;
      L.shoulder.rotation.z = mix(.12, 1.05 - Math.cos(c) * .3, bend) + alarm * 1.2;
      L.elbow.rotation.z = mix(.3, .6 - Math.sin(c) * .4, bend) + alarm * .7;
      R.shoulder.rotation.x = -.12; L.shoulder.rotation.x = .12;
    },
  };
}
