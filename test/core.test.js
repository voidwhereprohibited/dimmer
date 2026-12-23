import test from 'node:test';
import assert from 'node:assert/strict';
import { createRound, step, seenAt, ghostWorker, ghostHunter, readTell, scoreWork, scoreHunt, HOUSE, RULES, TICK } from '../src/core.js';

const run = (s, hold, seconds, strikeAt) => {
  for (let t = 0; t < seconds && !s.winner; t += TICK) step(s, { hold, strike: strikeAt !== undefined && Math.abs(t - strikeAt) < TICK / 2 });
  return s;
};

test('holding without interruption finishes the core, after the spin-up', () => {
  const s = run(createRound(), true, 20);
  assert.equal(s.reason, 'finished');
  assert.ok(Math.abs(s.t - (RULES.work + RULES.spinUp)) < 0.05);
});
test('doing nothing loses on time', () => assert.equal(run(createRound(), false, 20).reason, 'time'));
test('a longer hold sees a rush later, down to a limit', () => {
  assert.ok(seenAt(0) < seenAt(1));
  assert.equal(seenAt(RULES.tunnel), seenAt(99));
  assert.ok(seenAt(99) < RULES.dash, 'there is always some warning');
});
test('holding through a rush is a catch', () => {
  const s = run(createRound(), true, 5, 1);
  assert.equal(s.reason, 'caught');
  assert.equal(s.winner, 'hunter');
});
test('letting go during a rush spends it and records the reaction', () => {
  const s = createRound();
  run(s, true, 1);
  step(s, { hold: true, strike: true });
  while (s.dash.t < s.dash.seen + 0.2) step(s, { hold: true });
  step(s, { hold: false });
  assert.equal(s.strikes, RULES.strikes - 1);
  assert.ok(Math.abs(s.log.reactions[0] - 0.2) < 0.03);
});
test('letting go before a rush is visible is not logged as a reaction', () => {
  const s = createRound();
  run(s, true, 1.4);
  step(s, { hold: true, strike: true });
  step(s, { hold: false });
  assert.equal(s.log.reactions.length, 0);
});
test('rushing someone who is looking wastes it; three wasted loses', () => {
  const s = createRound();
  for (let i = 0; i < 400 && !s.winner; i++) step(s, { hold: false, strike: true });
  assert.equal(s.reason, 'held off');
});
test('a ghost repeats the rhythm it was recorded with', () => {
  const s = createRound(), ghost = ghostWorker(HOUSE);
  while (!s.winner) step(s, { hold: ghost(s).hold });
  const lengths = s.log.holds.slice(0, 4).map(([a, b]) => b - a);
  HOUSE.holds.slice(0, 4).forEach(([a, b], i) => assert.ok(Math.abs(lengths[i] - (b - a)) < 0.05));
});
test('any two recorded players always produce a finished round', () => {
  let seed = 3;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < 500; n++) {
    let t = 0;
    const holds = Array.from({ length: Math.floor(rnd() * 12) }, () => { const a = t + rnd(); t = a + rnd() * 3; return [a, t]; });
    const g = { holds, reactions: rnd() < 0.3 ? [] : [rnd() * 0.6], triggers: rnd() < 0.3 ? [] : [rnd() * 3] };
    const s = createRound(), w = ghostWorker(g), h = ghostHunter(g);
    let ticks = 0;
    while (!s.winner && ticks++ < 2000) step(s, { hold: w(s).hold, strike: h(s).strike });
    assert.ok(s.winner);
    for (const x of [scoreWork(s), scoreHunt(s)]) assert.ok(Number.isInteger(x) && x >= 0);
  }
});
test('an empty record has no tell, and does not crash', () => {
  assert.deepEqual(readTell({ holds: [], reactions: [], triggers: [] }), { holds: 0, usual: null, longest: null, reaction: null, trigger: null });
});
