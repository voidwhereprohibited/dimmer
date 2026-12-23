// Turning a diver into a link and back. A link is the whole opponent: no server.
const NAME = /^[A-Z]{3}$/;
const RUDE = ['ASS', 'FUK', 'FUC', 'FUX', 'CUM', 'FAG', 'NIG', 'KKK', 'TIT', 'JEW', 'SEX', 'DIK', 'COK', 'CNT', 'SHT', 'NGR'];
export const cleanName = (n) => (NAME.test(n) && !RUDE.includes(n) ? n : 'AAA');

const c = (n) => Math.round(n * 100);
export function toLink({ name, holds, reactions, triggers }, score) {
  return [name, score, holds.flat().map(c).join('.'), reactions.map(c).join('.'), triggers.map(c).join('.')].join('~');
}

/** Returns { ghost, score } or null. Links come from strangers, so everything is checked. */
export function fromLink(text) {
  const p = String(text).split('~');
  if (p.length !== 5 || text.length > 600 || !NAME.test(p[0])) return null;
  const list = (s) => (s ? s.split('.').map((v) => (/^\d{1,4}$/.test(v) ? Number(v) / 100 : NaN)) : []);
  const flat = list(p[2]), reactions = list(p[3]), triggers = list(p[4]), score = Number(p[1]);
  if (![...flat, ...reactions, ...triggers].every((n) => n >= 0 && n <= 14.5)) return null;
  if (!flat.length || flat.length % 2 || flat.length > 120 || reactions.length > 3 || triggers.length > 3) return null;
  if (!/^\d{1,5}$/.test(p[1]) || score > 4000) return null;
  for (let i = 1; i < flat.length; i++) if (flat[i] < flat[i - 1]) return null;
  const holds = [];
  for (let i = 0; i < flat.length; i += 2) holds.push([flat[i], flat[i + 1]]);
  return { ghost: { name: cleanName(p[0]), holds, reactions, triggers }, score };
}
