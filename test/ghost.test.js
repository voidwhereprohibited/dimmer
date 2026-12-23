import test from 'node:test';
import assert from 'node:assert/strict';
import { toLink, fromLink } from '../src/ghost.js';
import { HOUSE } from '../src/core.js';
test('a diver survives the trip through a link', () => {
  const g = { ...HOUSE, name: 'ZOE' }, back = fromLink(toLink(g, 1840));
  assert.equal(back.score, 1840); assert.equal(back.ghost.name, 'ZOE');
  assert.deepEqual(back.ghost.holds, g.holds); assert.deepEqual(back.ghost.triggers, g.triggers);
});
test('bad links are refused', () => {
  for (const s of ['', 'x', '<b>~1~1.2~~', 'ZOE~1~~~', 'ZOE~1~1.2.3~~', 'ZOE~1~5.2~~', 'ZOE~99999~1.2~~', 'ZOE~1~1.9999~~', 'ZOE~1~1.2~a~', 'ZOE~-1~1.2~~']) assert.equal(fromLink(s), null, s);
});
test('rude names from links are swapped', () => assert.equal(fromLink('ASS~1~1.2~~').ghost.name, 'AAA'));
