// The sea floor and both ways of seeing it. The lit circle is the rule in
// core.js: its edge is exactly where a rush can first be seen.
import * as THREE from 'three';
import { RULES, seenAt } from './core.js';
import { noise, paint, weld, at, rod, rng, glow, worn } from './kit.js';
import { makeCreature } from './creature.js';
import { makeDiver } from './diver.js';
import { makeBeacon } from './beacon.js';

const RIM = 10.5, BITE = 1.35, LAMP = new THREE.Vector3(-1, 5.55, 0);
const reach = (u) => BITE + (RIM - BITE) * (1 - u); // how far out a rush is at progress u
const mix = (a, b, t) => a + (b - a) * t;
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
/** Rushes come from the far side and the right, where nothing blocks the view. */
export const pickAngle = (r = Math.random()) => mix(-1.95, .36, r);

function seabed() {
  const g = new THREE.PlaneGeometry(70, 70, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), out = Math.max(0, Math.min(1, (d - 9) / 8));
    p.setY(i, noise(x * .5, 0, z * .5) * .1 + Math.sin(x * 2.2 + noise(x * .3, 1, z * .3) * 5) * .025 + out * (1 + noise(x * .16, 3, z * .16)) * 1.3);
  }
  g.computeVertexNormals();
  paint(g, (x, y, z) => ['#c5b98c', '#5f6d58', .45 + .6 * noise(x * .7, 5, z * .7) + .25 * noise(x * 3, 1, z * 3)]);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = true;
  return m;
}

function scenery(kelpTime) {
  const r = rng(4242), g = new THREE.Group(), stone = [], wood = [], weedParts = [];
  const lumpy = (size, detail = 2) => {
    const k = new THREE.IcosahedronGeometry(1, detail), p = k.attributes.position, o = r() * 50;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i), n = 1 + .38 * noise(v.x * 1.4 + o, v.y * 1.4, v.z * 1.4) + .12 * noise(v.x * 4 + o, v.y * 4, v.z * 4);
      p.setXYZ(i, v.x * n * size, v.y * n * size * .7, v.z * n * size);
    }
    k.computeVertexNormals();
    return k;
  };
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 2, d = 11 + r() * 12, s = .4 + r() * 1.8;
    if (Math.sin(a) > .5) continue; // keep the camera's side clear
    stone.push(paint(lumpy(s).translate(Math.cos(a) * d, s * .2 + (d > 13 ? .6 : 0), Math.sin(a) * d), worn('#6d7a72', '#2d3b3b', 1.4)));
  }
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 2.6 + r() * 7.5; stone.push(paint(lumpy(.07 + r() * .16, 1).translate(Math.cos(a) * d, .04, Math.sin(a) * d), worn('#7d877a', '#3a4744', 3))); }
  // ribs of a wreck behind the beacon
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) {
    const x = -13 + i * 2.1, h = 3.6 * Math.sin((i + 1.3) / 10.5 * Math.PI) + 1.2, z = -15.5, broken = r() * .35;
    const c = new THREE.CatmullRomCurve3([[x, 0, z], [x + .1, h * .28, z + s * 2.2], [x + .2, h * .75, z + s * 2.7], [x + .1, h, z + s * 2.2]].map((p) => new THREE.Vector3(...p)));
    const cut = new THREE.CatmullRomCurve3(c.getPoints(12).slice(0, Math.round(13 - broken * 14)));
    wood.push(paint(new THREE.TubeGeometry(cut, 12, .17, 6), worn('#5d5140', '#23261f', 3)));
  }
  wood.push(paint(rod([-14, .3, -15.5], [5.5, .5, -15.5], .3), worn('#5d5140', '#23261f', 3)));
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * r() * 1.1 + .1, d = 10.8 + r() * 6, h = 1.5 + r() * 3.6, b = new THREE.PlaneGeometry(.2, h, 1, 10).translate(0, h / 2, 0), p = b.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) * (1 - y / h * .7) + Math.sin(y * 1.7 + i) * .15); }
    b.computeVertexNormals();
    weedParts.push(paint(b.rotateY(r() * 6).translate(Math.cos(a) * d, .1 + (d > 12 ? .5 : 0), Math.sin(a) * d), (x, y) => ['#24402c', '#7f8f3b', y / 5]));
  }
  // tube worms: a little red near the edge of the light
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * r(), d = 8.6 + r() * 2.2;
    for (let k = 0; k < 6; k++) {
      const x = Math.cos(a) * d + r() * .8, z = Math.sin(a) * d + r() * .8, h = .3 + r() * .7;
      stone.push(paint(rod([x, 0, z], [x + r() * .15, h, z], .05, .06), () => ['#d8d2ba', '#7c7a68', r()]));
      stone.push(paint(new THREE.SphereGeometry(.085, 7, 6).scale(1, 1.5, 1).translate(x + .08, h + .06, z), () => ['#b0503f', '#6e2a24', r()]));
    }
  }
  const weed = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide });
  weed.onBeforeCompile = (s) => {
    s.uniforms.uT = kelpTime;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float up = max(0.0, transformed.y - 0.3); transformed.x += sin(uT * 0.8 + position.x + position.y * 0.6) * up * 0.12; transformed.z += cos(uT * 0.6 + position.z) * up * 0.08;');
  };
  g.add(weld(stone, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 })), weld(wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })), weld(weedParts, weed));
  return g;
}

export function makeWorld(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .08, 90);
  const skyDeep = new THREE.Color('#2f8f8c'), skyDawn = new THREE.Color('#dff2dc');
  const deep = new THREE.Color('#031316'), dawn = new THREE.Color('#2a7d78');
  scene.background = deep.clone();
  scene.fog = new THREE.FogExp2(deep.clone(), .042);

  const kelpTime = { value: 0 };
  scene.add(seabed(), scenery(kelpTime));
  const sky = new THREE.HemisphereLight('#2f8f8c', '#0a2420', .32);
  const spot = new THREE.SpotLight('#ffd08a', 1, 0, .8, .22, 1);
  spot.position.copy(LAMP);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = .3; spot.shadow.camera.far = 24;
  spot.shadow.bias = -.002; spot.shadow.normalBias = .03;
  spot.shadow.autoUpdate = true;
  const near = new THREE.PointLight('#ffb765', 5, 9, 1.6); // spill from the lantern on the machine itself
  near.position.set(-.6, 3.2, 1.6);
  scene.add(sky, spot, spot.target, near);

  const beacon = makeBeacon();
  beacon.group.position.set(-1.98, 0, 0);
  const diver = makeDiver();
  diver.root.rotation.y = Math.PI;
  diver.root.position.y = .02;
  const hose = weld([paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.33, 1.5, 0], [.8, 1.7, .1], [1.3, .7, .5], [2.2, .1, 1.1], [4, .1, 1.3], [7, .3, -1], [11, 1.2, -3]].map((p) => new THREE.Vector3(...p))), 60, .05, 7), worn('#a8603a', '#3b2418', 4))], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }));
  scene.add(beacon.group, diver.root, hose);

  const hunter = makeCreature();
  scene.add(hunter.group);
  const lureLight = new THREE.PointLight('#8dffb9', 0, 7, 1.4);
  lureLight.position.set(1.7, 1.5, 0);
  hunter.group.add(lureLight);
  // Everything else that was waiting. You only see them if the beacon lights.
  const crowd = Array.from({ length: 11 }, (_, i) => {
    const c = makeCreature(), a = mix(-2.95, .25, i / 10), d = 11.4 + (i % 3) * 1.7;
    c.group.position.set(Math.cos(a) * d, 2 + (i * 7 % 4) * .75, Math.sin(a) * d);
    c.group.rotation.y = -Math.atan2(-Math.sin(a), -Math.cos(a));
    c.group.scale.setScalar(.95 + (i * 5 % 4) * .22);
    c.group.traverse((o) => { o.castShadow = false; });
    c.group.visible = false;
    scene.add(c.group);
    return c;
  });
  const lures = Array.from({ length: 7 }, (_, i) => { const s = glow('#5dffa0', .7, .5); s.userData = { a: mix(-2.8, .2, i / 6), i }; scene.add(s); return s; });

  // light you can see in the water
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uPower; varying float vY; varying vec3 vN, vV; void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(vec3(1.0,.74,.42) * rim * (0.02 + 0.2 * vY * vY) * uPower, 1.0); }',
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.04, 1, 1, 48, 1, true).translate(0, -.5, 0), beamMat);
  beam.position.copy(LAMP);
  scene.add(beam);

  const N = 700, r = rng(99), snow = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) snow.set([(r() - .5) * 26, r() * 9, (r() - .5) * 26], i * 3);
  const dot = glow('#fff', 1).material.map;
  const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(snow, 3)), new THREE.PointsMaterial({ color: '#cfe6d4', size: .085, map: dot, transparent: true, opacity: .8, depthWrite: false }));
  flakes.frustumCulled = false;
  scene.add(flakes);

  // Your own mouth, when you are the one doing the hunting.
  const maw = new THREE.Group(), mawMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#4a2218', emissiveIntensity: .9, fog: false });
  const jawRow = (up, seed) => {
    const q = rng(seed), parts = [], n = 15, W = 1.5;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) * 2 - 1, long = (.17 + q() * .26) * (i % 2 ? .62 : 1);
      parts.push(paint(new THREE.ConeGeometry(.05, long, 7).translate(0, long / 2, 0).rotateZ(-u * .35 + (q() - .5) * .2).translate(u * W, -.02 + Math.abs(u) ** 2.4 * .42, 0), (x, y) => ['#7c5230', '#f0e6c2', y * 3.4 - .2]));
    }
    const gum = new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => { const u = i / 5 - 1; return new THREE.Vector3(u * W * 1.15, -.1 + Math.abs(u) ** 2.4 * .45, 0); }));
    parts.push(paint(new THREE.TubeGeometry(gum, 40, .13, 9), worn('#7a2418', '#2a0b0c', 9)));
    const g = new THREE.Group();
    g.add(weld(parts, mawMat));
    if (up < 0) g.rotation.z = Math.PI;
    g.traverse((o) => { o.castShadow = o.receiveShadow = false; });
    return g;
  };
  const low = jawRow(1, 31), high = jawRow(-1, 57);
  maw.add(low, high);
  cam.add(maw);
  scene.add(cam);

  let w = 0, h = 0, time = 0, turn = 0, lit = RIM, power = 1, shake = 0, dawnT = 0, prowl = -.9, flee = null, bite = 0, mode = '', drift = 0, seenAlpha = 0, slow = 0, pace = .016, quality = Math.min(devicePixelRatio || 1, 1.25);
  const eye = new THREE.Vector3(0, 6, 16), gaze = new THREE.Vector3(0, 1.2, 0), goal = new THREE.Vector3(), aim = new THREE.Vector3();
  const fit = () => { w = innerWidth; h = innerHeight; gl.setPixelRatio(quality); gl.setSize(w, h, false); cam.aspect = w / h; };
  addEventListener('resize', fit);
  fit();

  return {
    blind: false, // film.mjs skips drawing with this
    get angle() { return prowl; },
    event(name, angle) {
      if (name === 'spotted') flee = { t: 0, angle, from: null };
      if (name === 'caught') { shake = 1; bite = .001; }
    },
    fresh() { flee = null; bite = 0; dawnT = 0; seenAlpha = 0; lit = RIM; },
    /** view: 'worker' | 'hunter' | 'drift' */
    draw(s, { dt, angle, view, calm = false, won = false, idle = false }) {
      time += dt; kelpTime.value = time;
      const cut = mode !== view; mode = view;
      const u = s.dash ? s.dash.t / RULES.dash : 0;
      const seen = s.dash ? s.dash.seen : seenAt(s.hold);
      const target = s.holding || s.dash ? reach(seen / RULES.dash) : RIM + .6;
      lit = target < lit ? target : Math.min(target, lit + dt * 60);
      power = (lit - BITE) / (RIM - BITE);
      const work = s.holding ? 1 : 0;
      turn += dt * work * (2 + 4 * s.work / RULES.work);
      dawnT = won ? Math.min(1, dawnT + dt * 1.1) : Math.max(0, dawnT - dt * 2);
      if (bite) bite += dt;

      // light
      spot.angle = Math.atan(lit / LAMP.y);
      spot.intensity = mix(46, 78, power) * (1 + Math.sin(time * 23) * .015 + (s.holding ? Math.sin(time * 51) * .03 : 0));
      beam.scale.set(lit, LAMP.y, lit);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), LAMP.clone().negate().normalize());
      beamMat.uniforms.uPower.value = mix(1.5, .75, power) * (1 - dawnT * .6);
      sky.intensity = mix(view === 'worker' ? .2 : .5, 3, dawnT);
      sky.color.lerpColors(skyDeep, skyDawn, dawnT);
      scene.background.lerpColors(deep, dawn, dawnT); scene.fog.color.copy(scene.background);
      scene.fog.density = mix(.042, .026, dawnT);
      near.intensity = mix(3, 7, power);
      beacon.set(s.work / RULES.work, turn, Math.max(power, dawnT));

      // creature
      const showing = view !== 'hunter';
      let alpha = 0;
      if (flee && (flee.t += dt) > .8) flee = null;
      if (showing) {
        let d = null, a = angle, gape = .2;
        if (s.dash) { d = reach(u); alpha = s.dash.t >= s.dash.seen || view === 'drift' ? 1 : 0; gape = .25 + u * .75; hunter.group.userData.d = d; }
        else if (flee) { d = (hunter.group.userData.d ?? 6) + flee.t * flee.t * 22; a = flee.angle; alpha = 1 - flee.t / .8; gape = .1; }
        if (bite) { d = BITE; alpha = 1; gape = Math.max(0, 1 - bite * 9); }
        if (d !== null) {
          hunter.group.position.set(Math.cos(a) * d, 1.35 + Math.max(0, d - 3) * .12, Math.sin(a) * d);
          hunter.group.rotation.set(0, -Math.atan2(-Math.sin(a), -Math.cos(a)) + (flee && !s.dash ? Math.min(2.4, flee.t * 7) : 0), 0);
          hunter.group.scale.setScalar(.95);
        }
        seenAlpha = alpha;
      } else seenAlpha = 0;
      hunter.pose(time, hunter.group.userData.g = s.dash ? .25 + u * .75 : bite ? Math.max(0, 1 - bite * 9) : .2, seenAlpha, s.dash || flee ? 1 : .3);

      lureLight.intensity = seenAlpha * 9;

      // diver looks where the danger is
      const face = flee ? flee.angle : bite ? angle : Math.sin(time * .7) * 1.1 - 1.2;
      let rel = Math.PI - face; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      diver.pose(dt, time, { work, alarm: flee ? Math.max(0, 1 - flee.t * 1.6) : bite ? .8 : 0, face: -rel * -1 });
      diver.root.rotation.z = bite ? -Math.min(1.1, bite * 3) : 0;

      crowd.forEach((c, i) => c.pose(time + i * 2, .25 + .2 * Math.sin(time * 1.5 + i), Math.min(1, dawnT * 1.8), .25));
      lures.forEach((l) => { const { a, i } = l.userData, q = a + Math.sin(time * .11 + i * 2) * .22, d = 14.5 + Math.sin(time * .2 + i) * 1.6; l.position.set(Math.cos(q) * d, 2.4 + Math.sin(time * .5 + i * 1.7) * .7, Math.sin(q) * d); l.material.opacity = (.3 + .25 * Math.sin(time * 1.1 + i * 3)) * (1 - dawnT) * (view === 'hunter' ? .4 : 1); });
      const p = flakes.geometry.attributes.position;
      for (let i = 0; i < N; i++) { let y = p.getY(i) - dt * (.1 + (i % 7) * .02); if (y < 0) y += 9; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(time * .3 + i) * dt * .05); }
      p.needsUpdate = true;

      // camera
      const tall = cam.aspect < 1;
      let fov = 40;
      if (view === 'hunter') {
        prowl = s.dash || bite || idle ? prowl : -1.02 + Math.sin(time * .33) * 1.05;
        let d = s.dash ? reach(u * u * .35 + u * .65) : RIM + .4;
        if (flee) d = Math.min(RIM + .4, (cam.userData.d ?? 6) + flee.t * flee.t * 34);
        else if (bite) d = BITE + .1;
        else cam.userData.d = d;
        goal.set(Math.cos(prowl) * d, 1.75 + Math.sin(time * .9) * (s.dash ? 0 : .12), Math.sin(prowl) * d);
        aim.set(0, 1.5, 0);
        // hanging back, you see the whole lantern so you can read it
        if (!s.dash && !bite) aim.y = 2.5;
        eye.copy(goal); gaze.lerp(aim, cut ? 1 : ease(dt, 12));
        fov = tall ? 78 : 56 + (s.dash ? u * 24 : 0);
      } else if (view === 'drift') {
        drift += dt * .06;
        const a = 1.05 + Math.sin(drift * 2) * .55;
        goal.set(Math.cos(a) * 11.5, 3.1 + Math.sin(drift * 3) * .8, Math.sin(a) * 11.5);
        aim.set(tall ? 0 : -3.9, tall ? 4.6 : 2.7, 0);
        eye.lerp(goal, cut ? 1 : ease(dt, 2)); gaze.lerp(aim, cut ? 1 : ease(dt, 2));
        fov = tall ? 66 : 44;
      } else {
        goal.set(1.2, mix(8.6, 5.2, dawnT), mix(13.4, 13.8, dawnT)); aim.set(0, mix(.9, 2.6, dawnT), mix(-1.2, -2, dawnT));
        eye.lerp(goal, cut ? 1 : ease(dt, 4)); gaze.lerp(aim, cut ? 1 : ease(dt, 4));
        fov = tall ? 78 : 44;
      }
      cam.position.copy(eye);
      shake = Math.max(0, shake - dt * 2.4);
      if (!calm && shake) cam.position.add(new THREE.Vector3(Math.sin(time * 71), Math.cos(time * 83), 0).multiplyScalar(shake * .22));
      cam.lookAt(gaze);
      if (Math.abs(cam.fov - fov) > .01) { cam.fov = cut ? fov : mix(cam.fov, fov, ease(dt, 16)); }
      cam.updateProjectionMatrix();

      maw.visible = view === 'hunter';
      if (maw.visible) {
        const open = bite ? Math.max(-.12, .62 - bite * 7) : .66 + (s.dash ? u * .18 : Math.sin(time * 1.4) * .02);
        const D = 1.25, k = Math.tan(cam.fov * Math.PI / 360) * D;
        maw.position.z = -D; maw.scale.set(Math.max(.5, k * cam.aspect / 1.5), Math.max(.6, k / .62), 1);
        low.position.y = -open - .03; high.position.y = open + .16;
      }
      if (!this.blind) gl.render(scene, cam);

      // Average the frame time and lower the resolution while it stays slow.
      if (dt < .2) pace += (dt - pace) * .06;
      if (++slow > 45 && pace > .0195 && quality > .8) { quality = Math.max(.8, quality * .82); slow = 0; pace = .016; fit(); }
    },
    info: () => gl.info.render,
    get quality() { return quality; },
    holdQuality(q) { quality = q; slow = -1e9; fit(); },
  };
}
