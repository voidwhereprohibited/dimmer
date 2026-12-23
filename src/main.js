import { createRound, step, ghostWorker, ghostHunter, readTell, scoreWork, scoreHunt, HOUSE, RULES, TICK } from './core.js';
import { load, record } from './store.js';
import { toLink, fromLink, cleanName } from './ghost.js';
import { makeWorld, pickAngle } from './world.js';
import { wake, bed, cue, toggleMute } from './sound.js';

const $ = (q) => document.querySelector(q);
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' });
const secs = (n) => `${n.toFixed(1)} seconds`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLD_LETTER = .45;

let world;
try { world = makeWorld($('#c')); } catch { $('#nogl').classList.add('on'); throw new Error('This browser has no WebGL'); }

let state, clock = 0, down = false, pressed = false, round, angle, ai, me = {}, rival = null, letters, slot, age, lastLink = '';
if (location.hash.startsWith('#d=')) rival = fromLink(decodeURIComponent(location.hash.slice(3)));

const foe = () => (rival ? rival.ghost : load().ghost);
const foeName = () => (foe().house ? 'Otto' : foe().name);
const newAngle = () => { angle = pickAngle(); };

function show(name) {
  state = name; clock = 0;
  document.body.dataset.state = name;
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === name);
  if (name !== 'round' && name !== 'over') { say(''); bed(0, 0); }
}
function say(text, bad) { $('#say').textContent = text; $('#say').classList.toggle('bad', !!bad); }

function title() {
  down = pressed = false; me = {};
  ai = { worker: ghostWorker(foe()), hunter: ghostHunter(foe()) };
  round = createRound(); newAngle(); world.fresh();
  const { board } = load();
  $('#best').hidden = !board.length;
  $('#best ol').replaceChildren(...board.map((b) => { const li = el('li', ''); li.append(el('span', b.name), el('span', b.score.toLocaleString('en-US'))); return li; }));
  $('#dare').textContent = rival ? `${rival.ghost.name} scored ${rival.score.toLocaleString('en-US')} and left you this dive.` : '';
  show('title');
}

function brief(part) {
  me.part = part; round = createRound(); newAngle(); world.fresh();
  const work = part === 'worker', tell = readTell(foe()), who = foeName();
  $('#brief h2').textContent = work ? 'Light the beacon' : 'Now you’re the fish';
  $('#brief .rules').replaceChildren(...(work
    ? ['Hold to wind it. Winding drains the lantern, so the longer you hold, the less you see.', 'When teeth come into the light, let go.']
    : [`${who} is winding the beacon. Stay in the dark and watch the light.`, 'It shrinks while they wind. Press to rush. If they’re looking up, they’ll see you off.']).map((t) => el('p', t)));
  const rows = work ? [['Comes for you after a hold of', secs(tell.trigger ?? 1.3)]]
    : [['Looks up after', secs(tell.usual ?? 1.2)], ['Longest hold', secs(tell.longest ?? 1.2)]];
  $('#tell').replaceChildren(el('h3', work ? `${who} is the fish` : `${who} is the diver`), ...rows.map(([k, v]) => { const d = el('div', ''); d.append(el('span', k), el('b', v)); return d; }));
  show('brief');
}

function begin() {
  round = createRound(); newAngle(); world.fresh();
  me.foe = me.part === 'worker' ? ghostHunter(foe()) : ghostWorker(foe());
  show('call'); $('#call').textContent = '3'; cue.tock();
}

function react(events, mine) {
  const w = mine === 'worker';
  for (const e of events) {
    if (e === 'down' && w) cue.click();
    if (e === 'visible' && w) cue.visible();
    if (e === 'dash') { say(''); if (!w) angle = world.angle; }
    if (e === 'spotted') { cue.spotted(); world.event('spotted', angle); say(w ? 'You saw it off' : 'They saw you', !w); newAngle(); }
    if (e === 'baited') { cue.baited(); say(w ? 'It lost its nerve' : 'They were looking up', !w); }
    if (e === 'over') {
      const words = w
        ? { finished: 'The beacon is lit', 'held off': 'It gave up', caught: 'Eaten', time: 'Out of air' }
        : { finished: 'They lit it', 'held off': 'You lost your nerve', caught: 'Eaten', time: 'They ran out of air' };
      if (round.reason === 'caught') { cue.caught(); world.event('caught', angle); if (navigator.vibrate) navigator.vibrate(120); }
      else if (round.reason === 'finished') cue.lit(); else if (round.winner === mine) cue.go(); else cue.lose();
      say(words[round.reason], round.winner !== mine);
    }
  }
}

function results() {
  const total = me.work.score + me.hunt.score, wins = me.work.won + me.hunt.won;
  me.total = total;
  me.ghost = { holds: me.work.log.holds, reactions: me.work.log.reactions, triggers: me.hunt.log.triggers };
  if (!me.ghost.holds.length) me.ghost.holds = HOUSE.holds;
  $('#verdict').textContent = ['Beaten as diver and fish', 'One each', 'You won both ways'][wins] + (rival ? (total > rival.score ? `, and beat ${rival.ghost.name}` : `. ${rival.ghost.name} still leads`) : '');
  $('#score').textContent = total.toLocaleString('en-US');
  const t = readTell(me.ghost);
  $('#habits').replaceChildren(...[['You look up after', t.usual], ['Your longest hold', t.longest], ['You react in', t.reaction], ['You rush after a hold of', t.trigger]].filter((r) => r[1]).map(([k, v]) => { const d = el('div', ''); d.append(el('span', k), el('b', secs(v))); return d; }));
  letters = [0, 0, 0]; slot = 0; age = -1; drawName();
  world.fresh(); round = createRound();
  show('result');
}
function drawName() { $('#name').replaceChildren(...letters.map((n, i) => el('span', String.fromCharCode(65 + n), i === slot ? 'at' : i < slot ? 'set' : ''))); }
function lockLetter() {
  cue.click(); slot += 1; drawName();
  if (slot < 3) return;
  const name = cleanName(letters.map((n) => String.fromCharCode(65 + n)).join(''));
  record({ name, score: me.total, ghost: me.ghost });
  lastLink = `${location.href.split('#')[0]}#d=${toLink({ ...me.ghost, name }, me.total)}`;
  $('#left').textContent = `${name} is down there now`;
  $('#copied').textContent = '';
  $('#link').hidden = true;
  show('share');
}
async function copy() {
  try { await navigator.clipboard.writeText(lastLink); $('#copied').textContent = 'Link copied. Send it to someone.'; }
  catch { $('#link').hidden = false; $('#link').value = lastLink; $('#link').select(); $('#copied').textContent = 'Copy this link:'; }
}

function tick() {
  const press = pressed; pressed = false; clock += TICK;
  if (state === 'title') {
    if (round.winner) { if (clock > 2.6) { round = createRound(); newAngle(); world.fresh(); ai = { worker: ghostWorker(foe()), hunter: ghostHunter(foe()) }; } }
    else {
      step(round, { hold: ai.worker(round).hold, strike: ai.hunter(round).strike });
      for (const e of round.events) if (e === 'spotted') { world.event(e, angle); newAngle(); } else if (e === 'over') { if (round.reason === 'caught') world.event('caught', angle); clock = 0; }
    }
    if (press) brief('worker');
  } else if (state === 'brief') { if (press && clock > .35) begin(); }
  else if (state === 'call') {
    const n = String(3 - Math.floor(clock / .6));
    if (n === '0') { cue.go(); show('round'); } else if ($('#call').textContent !== n) { $('#call').textContent = n; cue.tock(); }
  } else if (state === 'round') {
    const w = me.part === 'worker', f = me.foe(round);
    step(round, w ? { hold: down, strike: f.strike } : { hold: f.hold, strike: press });
    bed(round.holding ? 1 : 0, round.work / RULES.work, !w && round.dash ? round.dash.t / RULES.dash : 0);
    react(round.events, me.part);
    if (round.winner) {
      me[w ? 'work' : 'hunt'] = { score: w ? scoreWork(round) : scoreHunt(round), won: round.winner === me.part, log: round.log };
      bed(0, 0); state = 'over'; clock = 0;
    }
  } else if (state === 'over') { if (clock > (round.reason === 'finished' ? 3.6 : 2)) me.part === 'worker' ? brief('hunter') : results(); }
  else if (state === 'result' && clock > .6) {
    if (press) age = 0;
    if (down && age >= 0) { age += TICK; if (age > HOLD_LETTER) { age = -1; lockLetter(); } }
    else if (age >= 0) { age = -1; letters[slot] = (letters[slot] + 1) % 26; cue.click(); drawName(); }
  } else if (state === 'share') { if (press && clock > .6) title(); }
}

const push = () => { wake(); if (!down) pressed = true; down = true; };
const release = () => { down = false; };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key === 'Tab' || e.key === 'Shift' || /^F\d+$/.test(e.key)) return;
  if (e.target.closest?.('button, input')) return;
  if (e.code === 'Escape') return title();
  if (state === 'result' && clock > .6 && /^[a-z]$/i.test(e.key)) { letters[slot] = e.key.toUpperCase().charCodeAt(0) - 65; return lockLetter(); }
  if (e.code === 'KeyM' && state === 'title') return flipSound();
  e.preventDefault(); push();
});
addEventListener('keyup', release);
addEventListener('pointerdown', (e) => { if (e.target.closest('button, input')) return; e.preventDefault(); push(); });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, release);
addEventListener('contextmenu', (e) => e.preventDefault());
function flipSound() { wake(); $('#mute').textContent = toggleMute() ? 'Sound off' : 'Sound on'; }
$('#mute').onclick = (e) => { flipSound(); e.currentTarget.blur(); };
$('#copy').onclick = copy;
$('#again').onclick = title;

let pad = false;
function readPad() {
  const now = [...(navigator.getGamepads?.() || [])].some((p) => p?.buttons.some((b) => b.pressed));
  if (now && !pad) push(); if (!now && pad) release(); pad = now;
}

const air = $('#air i'), pips = $('#pips');
let last = performance.now(), spare = 0;
function advance(dt) {
  spare = Math.min(spare + dt, .25);
  while (spare >= TICK) { tick(); spare -= TICK; }
  const playing = state === 'round' || state === 'over' || state === 'call';
  const view = playing || state === 'brief' ? me.part : 'drift';
  world.draw(round, { dt, angle, view, calm, won: round.reason === 'finished', idle: false });
  if (playing) {
    air.style.transform = `scaleX(${Math.max(0, 1 - round.t / RULES.clock)})`;
    const n = String(round.strikes); if (pips.dataset.n !== n) { pips.dataset.n = n; pips.textContent = `${n} ${n === '1' ? 'rush' : 'rushes'} left`; }
  }
}
function frame(now) {
  if (!window.dimmer.paused) { readPad(); advance(Math.min(.25, (now - last) / 1000)); }
  last = now; requestAnimationFrame(frame);
}
window.dimmer = { paused: false, advance, world, get state() { return state; }, get round() { return round; }, get me() { return me; }, get link() { return lastLink; } };
title();
requestAnimationFrame(frame);
