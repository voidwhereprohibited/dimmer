// Every sound is made live. One low-pass filter puts it all under water.
let ac, out, wet, hum, humGain, rushGain, rushTone, muted = false;
export function wake() {
  if (ac) return void (ac.state === 'suspended' && ac.resume());
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ac = new Ctx();
  out = ac.createGain(); out.connect(ac.destination);
  wet = ac.createBiquadFilter(); wet.type = 'lowpass'; wet.frequency.value = 900; wet.connect(out);
  const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = buf.getChannelData(0);
  let b = 0; for (let i = 0; i < d.length; i++) { b = (b + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3; }
  const loop = (gain, type, f) => { const s = ac.createBufferSource(), v = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = buf; s.loop = true; q.type = type; q.frequency.value = f; v.gain.value = gain; s.connect(q).connect(v).connect(out); s.start(); return [v, q]; };
  loop(.22, 'lowpass', 240);
  [rushGain, rushTone] = loop(0, 'bandpass', 300);
  hum = ac.createOscillator(); hum.type = 'sawtooth'; humGain = ac.createGain(); humGain.gain.value = 0;
  hum.connect(humGain).connect(wet); hum.start();
}
export function toggleMute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 1; return muted; }
/** level: crank turning. progress: how wound the spring is. rush: 0..1 of a rush you are making. */
export function bed(level, progress, rush = 0) {
  if (!ac) return;
  const t = ac.currentTime;
  humGain.gain.setTargetAtTime(level * .13, t, .04);
  hum.frequency.setTargetAtTime(46 + progress * 64, t, .06);
  rushGain.gain.setTargetAtTime(rush * 1.6, t, .05);
  rushTone.frequency.setTargetAtTime(200 + rush * 900, t, .05);
}
function note(type, a, b, len, vol, delay = 0, dry = false) {
  if (!ac) return;
  const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len);
  v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(vol, t + .006); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v).connect(dry ? out : wet); o.start(t); o.stop(t + len + .02);
}
export const cue = {
  click: () => note('square', 240, 180, .05, .16),
  tock: () => note('triangle', 420, 390, .12, .3),
  go: () => note('triangle', 640, 620, .35, .35),
  visible: () => { note('sawtooth', 180, 720, .2, .34, 0, true); note('square', 95, 60, .3, .2); },
  spotted: () => { note('sine', 700, 180, .35, .3); for (let i = 0; i < 5; i++) note('sine', 300 + i * 90, 700 + i * 110, .08, .12, .08 + i * .06, true); },
  baited: () => note('sine', 160, 60, .5, .5),
  caught: () => { note('square', 130, 28, .5, .7); note('sawtooth', 70, 24, 1.1, .6); note('triangle', 2100, 300, .07, .3, 0, true); },
  lit: () => [196, 294, 392, 587, 784].forEach((f, i) => { note('sine', f, f, 2.2, .2, i * .12, true); note('triangle', f * 2, f * 2, 1.2, .05, i * .12, true); }),
  lose: () => { note('triangle', 220, 208, .5, .3); note('triangle', 165, 155, .9, .3, .25); },
};
