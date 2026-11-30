// The screenshot scenes behind ?shot=start|built|night|end. Each one stages the real world
// (a fresh island from the seed, then the real step function with scripted inputs, or a
// survivor mid-run with the state a real run produces), so every frame is the game itself
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const IDLE = { moveX: 0, moveY: 0 };

function run(world, seconds, inputFor) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, inputFor(i));
}

function stageStart(world) {
  // Walk to the nearest tree and chop: the cover frame catches the swing mid-arc,
  // the first wood already in the hotbar if the tree has fallen.
  const s = world.state;
  let tree = null;
  let best = Infinity;
  for (const t of s.trees) {
    if (t.stump) continue;
    const d = Math.hypot(t.x - s.player.x, t.y - s.player.y);
    if (d < best) { best = d; tree = t; }
  }
  run(world, 6, () => {
    const p = world.state.player;
    const dx = tree.x - p.x;
    const dy = tree.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 44) return { moveX: dx / d, moveY: dy / d, aimX: tree.x, aimY: tree.y };
    return { moveX: 0, moveY: 0, aimX: tree.x, aimY: tree.y, swing: true };
  });
  s.message = 'Chop trees and crack rocks before dark';
  s.messageT = 99;
  return { screen: SCREEN_PLAY };
}

function stageBuilt(world) {
  const s = world.state;
  s.phase = 0.47;
  s.player.x = 556;
  s.player.y = 386;
  s.player.aim = 0.5;
  s.player.hp = 88;
  s.player.hunger = 64;
  s.inv = { wood: 6, stone: 4, berry: 3, meat: 1 };
  s.fires.push({ x: 616, y: 366 });
  s.walls.push({ x: 512, y: 322 });
  s.walls.push({ x: 512, y: 420 });
  // Signs of gathering: the nearest tree felled to a stump, one rock cracked away.
  let tree = null;
  let rock = null;
  let bd = Infinity;
  let rd = Infinity;
  for (const t of s.trees) { const d = Math.hypot(t.x - 556, t.y - 386); if (d < bd) { bd = d; tree = t; } }
  for (const r of s.rocks) { const d = Math.hypot(r.x - 556, r.y - 386); if (d < rd) { rd = d; rock = r; } }
  if (tree) tree.stump = true;
  if (rock) rock.gone = true;
  s.stats = { gathered: 9, built: 3, wolves: 0 };
  s.message = 'Campfire lit — its light keeps wolves back and mends you';
  s.messageT = 99;
  run(world, 0.6, () => IDLE);
  s.messageT = 99;
  return { screen: SCREEN_PLAY };
}

function stageNight(world) {
  const s = world.state;
  s.phase = 0.8;
  s.day = 2;
  s.player.x = 600;
  s.player.y = 380;
  s.player.aim = 2.6;
  s.player.hp = 72;
  s.player.hunger = 45;
  s.inv = { wood: 3, stone: 2, berry: 2, meat: 1 };
  s.fires.push({ x: 548, y: 402 });
  s.walls.push({ x: 660, y: 330 });
  s.wolves.push({ x: 858, y: 300, hp: 3, biteT: 0 });
  s.wolves.push({ x: 806, y: 452, hp: 2, biteT: 0 });
  s.wolves.push({ x: 356, y: 268, hp: 3, biteT: 0 });
  s.stats = { gathered: 14, built: 4, wolves: 1 };
  s.message = 'Night — the wolves are coming. Stay in the firelight!';
  s.messageT = 99;
  run(world, 0.5, () => IDLE);
  s.messageT = 99;
  return { screen: SCREEN_PLAY };
}

function stageEnd(world) {
  const s = world.state;
  s.phase = 0.22;
  s.day = 4;
  s.player.hp = 0;
  s.player.hunger = 12;
  s.over = true;
  s.fires.push({ x: 600, y: 330 });
  s.stats = { gathered: 23, built: 5, wolves: 3 };
  return { screen: SCREEN_OVER };
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  if (name === 'built') return stageBuilt(world);
  if (name === 'night') return stageNight(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}
