// Tunnel Vision: game rules. No drawing, no clock, no randomness of its own,
// so the same inputs always give the same round. Everything here is in seconds.

export const TICK = 1 / 60;

export const RULES = {
  clock: 14, // length of a round
  work: 7, // working time needed to finish the core
  spinUp: 0.45, // each fresh hold wastes this long before work counts
  strikes: 3, // how many times the hunter may come in
  dash: 0.72, // rim to centre
  seenEarly: 0.1, // when a fresh hold spots the dash
  seenLate: 0.5, // when a long hold spots the dash
  tunnel: 1.5, // hold time at which vision is narrowest
  cooldown: 0.7, // hunter's wait after being seen
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** 0 = wide open, 1 = fully tunnelled. */
export const tunnelAt = (hold, r = RULES) => clamp01(hold / r.tunnel);

/** How far into a dash the worker can first see it. */
export const seenAt = (hold, r = RULES) =>
  r.seenEarly + (r.seenLate - r.seenEarly) * tunnelAt(hold, r);

export function createRound(rules = RULES) {
  return {
    rules,
    t: 0,
    work: 0,
    holding: false,
    hold: 0,
    strikes: rules.strikes,
    cooldown: 0,
    dash: null, // { t, seen, hold }
    winner: null, // 'worker' | 'hunter'
    reason: null, // 'finished' | 'held off' | 'caught' | 'time'
    events: [], // events from the latest step only
    log: { holds: [], reactions: [], triggers: [] },
  };
}

/**
 * Advance one tick.
 * input.hold:   is the worker's button down?
 * input.strike: did the hunter press this tick?
 */
export function step(s, input, dt = TICK) {
  s.events = [];
  if (s.winner) return s;
  const r = s.rules;
  s.t += dt;
  s.cooldown = Math.max(0, s.cooldown - dt);

  if (input.hold && !s.holding) {
    s.holding = true;
    s.hold = 0;
    s.log.holds.push([s.t, null]);
    s.events.push('down');
  } else if (!input.hold && s.holding) {
    s.holding = false;
    s.log.holds.at(-1)[1] = s.t;
    s.events.push('up');
    if (s.dash) {
      // Nobody reacts this fast. Letting go sooner is luck, so it isn't logged.
      const reaction = s.dash.t - s.dash.seen;
      if (reaction > 0.1) s.log.reactions.push(reaction);
      s.dash = null;
      spendStrike(s, 'spotted');
    }
  }

  if (s.holding) {
    s.hold += dt;
    if (s.hold > r.spinUp) s.work = Math.min(r.work, s.work + dt);
  }

  if (s.dash) {
    const before = s.dash.t;
    s.dash.t += dt;
    if (before < s.dash.seen && s.dash.t >= s.dash.seen) s.events.push('visible');
    if (s.dash.t >= r.dash) return finish(s, 'hunter', 'caught');
  } else if (input.strike && s.cooldown === 0 && !s.winner) {
    if (s.holding) {
      s.dash = { t: 0, seen: seenAt(s.hold, r), hold: s.hold };
      s.log.triggers.push(s.hold);
      s.events.push('dash');
    } else {
      spendStrike(s, 'baited');
    }
  }

  if (s.winner) return s;
  if (s.work >= r.work) return finish(s, 'worker', 'finished');
  if (s.t >= r.clock) return finish(s, 'hunter', 'time');
  return s;
}

function spendStrike(s, event) {
  s.strikes -= 1;
  s.cooldown = s.rules.cooldown;
  s.events.push(event);
  if (s.strikes === 0) finish(s, 'worker', 'held off');
}

function finish(s, winner, reason) {
  s.winner = winner;
  s.reason = reason;
  s.events.push('over');
  if (s.holding) s.log.holds.at(-1)[1] = s.t;
  return s;
}

/* ---------- Ghosts: the last player, turned into an opponent ---------- */

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** Plays the worker using somebody's recorded rhythm and reflexes. */
export function ghostWorker(ghost) {
  const beats = rhythm(ghost.holds);
  const reactions = ghost.reactions.length ? ghost.reactions : [0.3];
  let beat = 0;
  let left = beats[0].wait;
  let down = false;
  let dodges = 0;
  return (s) => {
    if (s.dash && down && s.dash.t - s.dash.seen >= reactions[dodges % reactions.length]) {
      dodges += 1;
      down = false;
      beat = (beat + 1) % beats.length;
      left = Math.max(0.25, beats[beat].wait);
      return { hold: false };
    }
    left -= TICK;
    if (left <= 0) {
      if (down) {
        beat = (beat + 1) % beats.length;
        left = beats[beat].wait;
      } else {
        left = beats[beat].hold;
      }
      down = !down;
    }
    return { hold: down };
  };
}

function rhythm(holds) {
  let last = 0;
  const beats = [];
  for (const [from, to] of holds) {
    beats.push({ wait: Math.max(0.05, from - last), hold: Math.max(0.05, to - from) });
    last = to;
  }
  return beats.length ? beats : [{ wait: 0.4, hold: 1.2 }];
}

/** Plays the hunter: strikes when your hold gets as long as the ones they went for. */
export function ghostHunter(ghost) {
  const triggers = ghost.triggers.length ? ghost.triggers : [1.3];
  let used = 0;
  let wasDashing = false;
  return (s) => {
    if (s.dash) wasDashing = true;
    else if (wasDashing) {
      wasDashing = false;
      used += 1;
    }
    // Everyone gets impatient as the clock runs down.
    const patience = 1 - 0.55 * (s.t / s.rules.clock);
    const strike = s.holding && !s.dash && s.hold >= triggers[used % triggers.length] * patience;
    return { strike };
  };
}

/** What a player gives away, in plain numbers. */
export function readTell({ holds, reactions, triggers }) {
  const lengths = holds.map(([a, b]) => b - a);
  return {
    holds: lengths.length,
    usual: lengths.length ? mean(lengths) : null,
    longest: lengths.length ? Math.max(...lengths) : null,
    reaction: reactions.length ? mean(reactions) : null,
    trigger: triggers.length ? mean(triggers) : null,
  };
}

export function scoreWork(s) {
  if (s.winner === 'worker') return 1000 + Math.round((s.rules.clock - s.t) * 50);
  return Math.round((s.work / s.rules.work) * 600);
}

export function scoreHunt(s) {
  if (s.winner === 'hunter') return 1000 + s.strikes * 150 + Math.round((s.rules.clock - s.t) * 25);
  return Math.round((1 - s.work / s.rules.work) * 600);
}

export const HOUSE = {
  name: 'OTT',
  house: true,
  holds: [[0.5, 1.7], [2.0, 2.4], [2.8, 4.3], [4.6, 5.5], [5.8, 7.7], [8.1, 8.5], [8.8, 10.1]],
  reactions: [0.31, 0.27, 0.34],
  triggers: [1.5, 0.9, 1.9],
};
