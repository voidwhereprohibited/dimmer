// What this browser remembers: the best dives and the last diver.
import { HOUSE } from './core.js';
const KEY = 'dimmer-v1';
let memory = { board: [], ghost: HOUSE, plays: 0 };
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.board) && Array.isArray(s.ghost?.holds)) memory = s;
  } catch { /* keep what is in memory */ }
  return memory;
}
export function record({ name, score, ghost }) {
  const d = load(), entry = { name, score, id: d.plays + 1 };
  memory = { board: [...d.board, entry].sort((a, b) => b.score - a.score || a.id - b.id).slice(0, 5), ghost: { ...ghost, name }, plays: d.plays + 1 };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* memory only */ }
  return entry;
}
