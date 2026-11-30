// Ember Isle's rules: the island, the survivor, the day-and-night cycle, gathering, building
// and the wolves. Pure simulation at a fixed step — no rendering, no DOM — so the screenshot
// scenes in shots.js can play the real rules forward and always land on the same frame.
import { BERRY_HUNGER, COST_CAMPFIRE, COST_WALL, DAY_SECONDS, FIELD, FIRE_LIGHT_RADIUS, HUNGER_PER_SECOND, MEAT_HUNGER, PHASE_DAWN, PHASE_NIGHT, PLAYER, REST_HP_PER_SECOND, ROCK_HITS, ROCK_STONE, STARVE_HP_PER_SECOND, TREE_HITS, TREE_WOOD, BUSH_BERRIES, WOLF } from './config.js';
import { createRandom } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_CHOP = 2;
export const EVENT_PICKUP = 4;
export const EVENT_EAT = 8;
export const EVENT_BUILD = 16;
export const EVENT_HURT = 32;
export const EVENT_WOLF_DOWN = 64;

const MARGIN = 42;

function distance(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function clampToIsland(state, p, radius) {
  p.x = Math.min(FIELD.width - MARGIN - radius, Math.max(MARGIN + radius, p.x));
  p.y = Math.min(FIELD.height - MARGIN - radius, Math.max(MARGIN + radius + 54, p.y));
}

/** Push a mover out of the solid things: trees, rocks, walls and the pond. */
function pushOutOfSolids(state, p, radius) {
  const solids = [];
  for (const t of state.trees) if (!t.stump) solids.push({ x: t.x, y: t.y, r: 17 });
  for (const r of state.rocks) if (!r.gone) solids.push({ x: r.x, y: r.y, r: 20 });
  for (const w of state.walls) solids.push({ x: w.x, y: w.y, r: 17 });
  solids.push({ x: state.pond.x, y: state.pond.y, r: state.pond.r - 6 });
  for (const s of solids) {
    const d = distance(p.x, p.y, s.x, s.y);
    if (d > 0.001 && d < radius + s.r) {
      const push = (radius + s.r - d) / d;
      p.x += (p.x - s.x) * push;
      p.y += (p.y - s.y) * push;
    }
  }
  clampToIsland(state, p, radius);
}

function scatter(state, count, radius, minGap) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < 900) {
    guard += 1;
    const x = MARGIN + 30 + state.rng() * (FIELD.width - 2 * MARGIN - 60);
    const y = MARGIN + 84 + state.rng() * (FIELD.height - 2 * MARGIN - 84);
    if (distance(x, y, FIELD.width / 2, FIELD.height / 2) < 120) continue;
    if (distance(x, y, state.pond.x, state.pond.y) < state.pond.r + 44) continue;
    let ok = true;
    for (const q of points) if (distance(x, y, q.x, q.y) < minGap) { ok = false; break; }
    if (ok) points.push({ x, y, r: radius });
  }
  return points;
}

function isNightPhase(phase) {
  return phase >= PHASE_NIGHT && phase < PHASE_DAWN;
}

function dawnArrives(state) {
  state.day += 1;
  for (const t of state.trees) { t.stump = false; t.hp = TREE_HITS; }
  for (const b of state.bushes) b.berries = BUSH_BERRIES;
  state.message = `Day ${state.day} — you made it through the night`;
  state.messageT = 3.4;
}

function swingAt(state) {
  const p = state.player;
  let events = 0;
  let best = null;
  let bestKind = '';
  const consider = (kind, x, y, ref) => {
    const d = distance(p.x, p.y, x, y);
    if (d > PLAYER.reach + 18) return;
    let diff = Math.atan2(y - p.y, x - p.x) - p.aim;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (Math.abs(diff) > 1.15) return;
    if (best === null || d < best.d) { best = { ref, d }; bestKind = kind; }
  };
  for (const t of state.trees) if (!t.stump) consider('tree', t.x, t.y, t);
  for (const r of state.rocks) if (!r.gone) consider('rock', r.x, r.y, r);
  for (const w of state.wolves) consider('wolf', w.x, w.y, w);
  if (best === null) return events;
  if (bestKind === 'tree') {
    best.ref.hp -= 1;
    events |= EVENT_CHOP;
    if (best.ref.hp <= 0) {
      best.ref.stump = true;
      state.inv.wood += TREE_WOOD;
      state.stats.gathered += 1;
      state.message = `Tree down: +${TREE_WOOD} wood`;
      state.messageT = 2.2;
      events |= EVENT_PICKUP;
    }
  } else if (bestKind === 'rock') {
    best.ref.hp -= 1;
    events |= EVENT_CHOP;
    if (best.ref.hp <= 0) {
      best.ref.gone = true;
      state.inv.stone += ROCK_STONE;
      state.stats.gathered += 1;
      state.message = `Rock cracked: +${ROCK_STONE} stone`;
      state.messageT = 2.2;
      events |= EVENT_PICKUP;
    }
  } else {
    const wolf = best.ref;
    wolf.hp -= 1;
    wolf.x += Math.cos(p.aim) * 26;
    wolf.y += Math.sin(p.aim) * 26;
    events |= EVENT_CHOP;
    if (wolf.hp <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.inv.meat += 1;
      state.stats.wolves += 1;
      state.stats.gathered += 1;
      state.message = 'Wolf down: +1 meat (F to eat, +45 hunger)';
      state.messageT = 2.6;
      events |= EVENT_WOLF_DOWN;
    }
  }
  return events;
}

function gatherBerries(state) {
  const p = state.player;
  for (const b of state.bushes) {
    if (b.berries > 0 && distance(p.x, p.y, b.x, b.y) <= PLAYER.reach + 14) {
      state.inv.berry += b.berries;
      state.stats.gathered += 1;
      state.message = `Picked ${b.berries} berries (F to eat)`;
      state.messageT = 2.2;
      b.berries = 0;
      return EVENT_PICKUP;
    }
  }
  return 0;
}

function eatFood(state) {
  const p = state.player;
  if (p.hunger >= PLAYER.maxHunger - 1) return 0;
  if (state.inv.meat > 0) {
    state.inv.meat -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + MEAT_HUNGER);
    state.message = 'Ate meat: hunger restored';
    state.messageT = 2;
    return EVENT_EAT;
  }
  if (state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + BERRY_HUNGER);
    state.message = 'Ate a berry';
    state.messageT = 1.6;
    return EVENT_EAT;
  }
  state.message = 'Nothing to eat — gather berries (E near a bush)';
  state.messageT = 2.4;
  return 0;
}

function placeAtAim(state, dist) {
  const p = state.player;
  return { x: p.x + Math.cos(p.aim) * dist, y: p.y + Math.sin(p.aim) * dist };
}

function buildCampfire(state) {
  if (state.inv.wood < COST_CAMPFIRE.wood || state.inv.stone < COST_CAMPFIRE.stone) {
    state.message = `Campfire needs ${COST_CAMPFIRE.wood} wood + ${COST_CAMPFIRE.stone} stone`;
    state.messageT = 2.4;
    return 0;
  }
  const spot = placeAtAim(state, 46);
  clampToIsland(state, spot, 16);
  for (const f of state.fires) if (distance(spot.x, spot.y, f.x, f.y) < 58) return 0;
  state.inv.wood -= COST_CAMPFIRE.wood;
  state.inv.stone -= COST_CAMPFIRE.stone;
  state.fires.push(spot);
  state.stats.built += 1;
  state.message = 'Campfire lit — its light keeps wolves back and mends you';
  state.messageT = 3;
  return EVENT_BUILD;
}

function buildWall(state) {
  if (state.inv.wood < COST_WALL.wood) {
    state.message = `A wall needs ${COST_WALL.wood} wood`;
    state.messageT = 2.2;
    return 0;
  }
  const spot = placeAtAim(state, 42);
  clampToIsland(state, spot, 14);
  for (const w of state.walls) if (distance(spot.x, spot.y, w.x, w.y) < 26) return 0;
  state.inv.wood -= COST_WALL.wood;
  state.walls.push(spot);
  state.stats.built += 1;
  state.message = 'Wall raised';
  state.messageT = 1.6;
  return EVENT_BUILD;
}

function spawnWolf(state) {
  const p = state.player;
  for (let tries = 0; tries < 12; tries += 1) {
    const side = Math.floor(state.rng() * 4);
    const x = side === 0 ? MARGIN + 10 : side === 1 ? FIELD.width - MARGIN - 10 : MARGIN + state.rng() * (FIELD.width - 2 * MARGIN);
    const y = side === 2 ? MARGIN + 64 : side === 3 ? FIELD.height - MARGIN - 10 : MARGIN + 64 + state.rng() * (FIELD.height - 2 * MARGIN - 64);
    if (distance(x, y, p.x, p.y) < 320) continue;
    state.wolves.push({ x, y, hp: WOLF.hp, biteT: 0, bit: false });
    return;
  }
}

function stepWolves(state, dt) {
  let events = 0;
  const p = state.player;
  const night = isNightPhase(state.phase);
  if (night) {
    state.wolfTimer -= dt;
    const wanted = Math.min(2 + state.day, 6);
    if (state.wolfTimer <= 0 && state.wolves.length < wanted) {
      spawnWolf(state);
      state.wolfTimer = 2.6;
    }
  }
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    w.biteT = Math.max(0, w.biteT - dt);
    if (!night) {
      // Dawn: wolves bolt for the treeline and are gone.
      const dx = w.x < FIELD.width / 2 ? -1 : 1;
      w.x += dx * WOLF.speed * 1.5 * dt;
      w.y -= WOLF.speed * 0.4 * dt;
      if (w.x < MARGIN - 30 || w.x > FIELD.width - MARGIN + 30) state.wolves.splice(i, 1);
      continue;
    }
    let tx = p.x - w.x;
    let ty = p.y - w.y;
    const dist = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= dist;
    ty /= dist;
    // Fire fear: if the way to the player crosses a fire's light, back off instead.
    let feared = null;
    for (const f of state.fires) {
      if (distance(w.x, w.y, f.x, f.y) < WOLF.fearRadius) { feared = f; break; }
    }
    if (feared !== null) {
      const fx = w.x - feared.x;
      const fy = w.y - feared.y;
      const fd = Math.sqrt(fx * fx + fy * fy) || 1;
      w.x += (fx / fd) * WOLF.speed * dt;
      w.y += (fy / fd) * WOLF.speed * dt;
    } else if (dist > PLAYER.radius + WOLF.radius + 2) {
      w.x += tx * WOLF.speed * dt;
      w.y += ty * WOLF.speed * dt;
    }
    pushOutOfSolids(state, w, WOLF.radius);
    if (distance(w.x, w.y, p.x, p.y) <= PLAYER.radius + WOLF.radius + 5 && w.biteT <= 0) {
      if (!w.bit) {
        // First bite is telegraphed: the wolf lunges and the player gets a beat
        // to fight back or run for firelight before any damage lands.
        w.bit = true;
        w.biteT = WOLF.firstBiteDelay;
        state.message = 'A wolf lunges! Fight (click) or reach firelight';
        state.messageT = 1.2;
      } else {
        w.biteT = WOLF.biteSeconds;
        p.hp -= WOLF.biteDamage;
        p.hurtT = 0.35;
        state.message = 'A wolf bites you! Fight (click) or reach firelight';
        state.messageT = 2.2;
        events |= EVENT_HURT;
      }
    }
  }
  return events;
}

/** Create the world and its step function. `seed` fixes the island layout. */
export function createWorld(seed) {
  const state = {
    rng: createRandom(seed),
    phase: 0.08,
    day: 1,
    over: false,
    player: { x: FIELD.width / 2, y: FIELD.height / 2 + 30, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, aim: -Math.PI / 2, swingT: 0, swingAnim: 9, hurtT: 0 },
    inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    trees: [],
    bushes: [],
    rocks: [],
    fires: [],
    walls: [],
    wolves: [],
    decor: [],
    pond: { x: 1086, y: 556, r: 92 },
    stats: { gathered: 0, built: 0, wolves: 0 },
    message: 'Gather by day. Build a fire before dark.',
    messageT: 4,
    wolfTimer: 1.2,
  };
  state.trees = scatter(state, 26, 17, 74).map((q) => ({ x: q.x, y: q.y, hp: TREE_HITS, stump: false }));
  state.bushes = scatter(state, 10, 15, 90).map((q) => ({ x: q.x, y: q.y, berries: BUSH_BERRIES }));
  state.rocks = scatter(state, 8, 20, 110).map((q) => ({ x: q.x, y: q.y, hp: ROCK_HITS, gone: false }));
  for (let i = 0; i < 130; i += 1) {
    state.decor.push({ x: state.rng() * FIELD.width, y: 70 + state.rng() * (FIELD.height - 80), kind: state.rng() });
  }

  function step(dt, input) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    const p = state.player;
    const before = state.phase;
    state.phase += dt / DAY_SECONDS;
    if (state.phase >= 1) {
      state.phase -= 1;
      dawnArrives(state);
    } else if (before < PHASE_NIGHT && state.phase >= PHASE_NIGHT) {
      state.message = 'Night falls — the wolves are coming';
      state.messageT = 3.2;
    }

    if (input.aimX !== undefined) p.aim = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    const mx = input.moveX || 0;
    const my = input.moveY || 0;
    const len = Math.sqrt(mx * mx + my * my);
    if (len > 0.01) {
      p.x += (mx / (len || 1)) * PLAYER.speed * dt * Math.min(1, len);
      p.y += (my / (len || 1)) * PLAYER.speed * dt * Math.min(1, len);
      if (input.aimX === undefined) p.aim = Math.atan2(my, mx);
      pushOutOfSolids(state, p, PLAYER.radius);
    }

    p.swingT = Math.max(0, p.swingT - dt);
    p.swingAnim += dt;
    p.hurtT = Math.max(0, p.hurtT - dt);
    if (input.swing && p.swingT <= 0) {
      p.swingT = PLAYER.swingSeconds;
      p.swingAnim = 0;
      events |= swingAt(state);
    }
    if (input.gather) events |= gatherBerries(state);
    if (input.eat) events |= eatFood(state);
    if (input.buildFire) events |= buildCampfire(state);
    if (input.buildWall) events |= buildWall(state);

    p.hunger = Math.max(0, p.hunger - HUNGER_PER_SECOND * dt);
    if (p.hunger <= 0) p.hp -= STARVE_HP_PER_SECOND * dt;
    let resting = false;
    for (const f of state.fires) if (distance(p.x, p.y, f.x, f.y) < FIRE_LIGHT_RADIUS) resting = true;
    if (resting && p.hunger > 20 && p.hp > 0) p.hp = Math.min(PLAYER.maxHp, p.hp + REST_HP_PER_SECOND * dt);

    events |= stepWolves(state, dt);
    state.messageT = Math.max(0, state.messageT - dt);
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  return { state, step };
}
