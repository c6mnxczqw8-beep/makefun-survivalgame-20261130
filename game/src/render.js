// Ember Isle's painter: the island in daylight and after dark, the survivor, the
// wolves, and the HUD — health and hunger bars, the day dial, the inventory hotbar
// and the build hints. Every frame is drawn in the fixed 1280x720 logical space;
// main.js scales the canvas to the window.
//
// The look is deliberately flat and readable at a glance: a sandy shore ringed by
// sea, a grassy middle, a pond, and chunky shapes for trees, rocks, bushes, walls,
// campfires, wolves and the survivor in the orange-brown cloak. At night a dark
// wash settles over the island and only the campfires push it back.
import { COST_CAMPFIRE, COST_WALL, FIELD, FIRE_LIGHT_RADIUS, PHASE_DAWN, PHASE_DUSK, PHASE_NIGHT, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

// ---------------------------------------------------------------------------
// Palette: one place for every colour, written as rgb() so a shade can be
// tweaked without hunting through the painters.
// ---------------------------------------------------------------------------
const PAL = {
  sea: 'rgb(22, 40, 61)',
  sand: 'rgb(217, 189, 127)',
  grass: 'rgb(119, 168, 76)',
  grassDark: 'rgb(46, 94, 34)',
  pond: 'rgb(63, 127, 191)',
  pondGlint: 'rgba(255, 255, 255, 0.25)',
  rock: 'rgb(141, 146, 153)',
  rockLight: 'rgb(169, 174, 181)',
  crack: 'rgba(40, 40, 44, 0.65)',
  bushDark: 'rgb(62, 125, 50)',
  bush: 'rgb(76, 148, 64)',
  berry: 'rgb(217, 59, 78)',
  trunk: 'rgb(122, 90, 56)',
  leafDark: 'rgb(47, 107, 47)',
  leaf: 'rgb(60, 127, 58)',
  leafLight: 'rgb(76, 148, 64)',
  stump: 'rgb(138, 104, 68)',
  stumpTop: 'rgb(201, 160, 107)',
  wall: 'rgb(154, 116, 72)',
  wallDark: 'rgb(111, 81, 48)',
  nail: 'rgb(93, 67, 38)',
  log: 'rgb(107, 74, 44)',
  stone: 'rgb(125, 131, 140)',
  flameOuter: 'rgb(232, 100, 30)',
  flameMid: 'rgb(245, 154, 35)',
  flameCore: 'rgb(255, 217, 77)',
  wolf: 'rgb(106, 113, 120)',
  wolfDark: 'rgb(86, 93, 102)',
  wolfNose: 'rgb(69, 75, 82)',
  wolfBarBack: 'rgb(58, 63, 69)',
  wolfEyeDay: 'rgb(32, 36, 42)',
  wolfEyeNight: 'rgb(255, 71, 71)',
  cloak: 'rgb(180, 90, 40)',
  hood: 'rgb(143, 66, 28)',
  skin: 'rgb(240, 200, 160)',
  axeWood: 'rgb(122, 90, 56)',
  axeHead: 'rgb(199, 204, 209)',
  hurt: 'rgb(230, 40, 50)',
  panel: 'rgba(10, 14, 20, 0.72)',
  panelSoft: 'rgba(10, 14, 20, 0.78)',
  white: 'rgb(255, 255, 255)',
  whiteDim: 'rgba(255, 255, 255, 0.85)',
  whiteFaint: 'rgba(255, 255, 255, 0.92)',
  gold: 'rgb(255, 217, 77)',
  goldSoft: 'rgb(255, 233, 168)',
  healthBack: 'rgb(90, 35, 38)',
  healthFill: 'rgb(224, 72, 62)',
  hungerBack: 'rgb(90, 64, 35)',
  hungerFill: 'rgb(240, 168, 50)',
  nightWash: 'rgb(9, 14, 38)',
  moon: 'rgba(240, 244, 255, 0.9)',
  titleVeil: 'rgba(8, 12, 24, 0.55)',
  overVeil: 'rgba(20, 6, 8, 0.66)',
  overTitle: 'rgb(255, 107, 94)',
  shadow: 'rgba(0, 0, 0, 0.18)',
  shadowSoft: 'rgba(0, 0, 0, 0.15)',
  shadowMid: 'rgba(0, 0, 0, 0.2)',
  shadowDeep: 'rgba(0, 0, 0, 0.22)',
  shadowPlayer: 'rgba(0, 0, 0, 0.25)',
  slotEdge: 'rgba(255, 255, 255, 0.35)',
  tuftLight: 'rgba(255, 255, 255, 0.35)',
  tuftGold: 'rgba(240, 210, 90, 0.5)',
  woodIcon: 'rgb(138, 104, 68)',
  woodIconLight: 'rgb(201, 160, 107)',
  stoneIcon: 'rgb(154, 160, 166)',
  stoneIconDark: 'rgb(125, 131, 140)',
  meatIcon: 'rgb(181, 68, 60)',
  bone: 'rgb(232, 226, 212)',
};

// ---------------------------------------------------------------------------
// Small canvas helpers. `panel` fills a rounded rectangle; `disc` opens a
// circular path the caller fills; `shade` drops a soft ground ellipse.
// ---------------------------------------------------------------------------
function panel(c, px, py, pw, ph, pr) {
  c.beginPath();
  c.moveTo(px + pr, py);
  c.arcTo(px + pw, py, px + pw, py + ph, pr);
  c.arcTo(px + pw, py + ph, px, py + ph, pr);
  c.arcTo(px, py + ph, px, py, pr);
  c.arcTo(px, py, px + pw, py, pr);
  c.closePath();
}

function disc(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
}

function shade(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

// How dark the night wash is: 0 through the day, easing up at dusk, full at
// deep night, easing back off toward dawn.
function darknessAt(phase) {
  if (phase < PHASE_DUSK) return 0;
  if (phase < PHASE_NIGHT) return ((phase - PHASE_DUSK) / (PHASE_NIGHT - PHASE_DUSK)) * 0.85;
  if (phase < PHASE_DAWN) return 0.85 + ((phase - PHASE_NIGHT) / (PHASE_DAWN - PHASE_NIGHT)) * 0.15;
  return 1 - (phase - PHASE_DAWN) / (1 - PHASE_DAWN);
}

function phaseLabel(phase) {
  if (phase < 0.25) return 'Morning';
  if (phase < PHASE_DUSK) return 'Daytime';
  if (phase < PHASE_NIGHT) return 'Dusk';
  if (phase < PHASE_DAWN) return 'Night';
  return 'Dawn';
}

// ---------------------------------------------------------------------------
// The ground: sea around the edge, a sandy shore, grass inside, tufts and
// flowers for texture, and the pond.
// ---------------------------------------------------------------------------
function paintGround(c, state) {
  c.fillStyle = PAL.sea;
  c.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(c, 14, 14, FIELD.width - 28, FIELD.height - 28, 46);
  c.fillStyle = PAL.sand;
  c.fill();
  panel(c, 40, 40, FIELD.width - 80, FIELD.height - 80, 34);
  c.fillStyle = PAL.grass;
  c.fill();
  for (const d of state.decor) {
    if (d.kind < 0.55) {
      // A grass tuft: two short strokes leaning apart.
      c.strokeStyle = 'rgba(46, 94, 34, 0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(d.x, d.y);
      c.lineTo(d.x - 3, d.y - 7);
      c.moveTo(d.x + 3, d.y);
      c.lineTo(d.x + 4, d.y - 8);
      c.stroke();
    } else if (d.kind < 0.8) {
      c.fillStyle = PAL.tuftLight;
      disc(c, d.x, d.y, 2.2);
      c.fill();
    } else {
      c.fillStyle = PAL.tuftGold;
      disc(c, d.x, d.y, 2.4);
      c.fill();
    }
  }
  c.fillStyle = PAL.pond;
  disc(c, state.pond.x, state.pond.y, state.pond.r);
  c.fill();
  c.fillStyle = PAL.pondGlint;
  c.beginPath();
  c.ellipse(state.pond.x - 26, state.pond.y - 22, 34, 13, -0.5, 0, Math.PI * 2);
  c.fill();
}

// ---------------------------------------------------------------------------
// Gatherables and structures. Each one draws its own soft shadow first so it
// sits on the ground instead of floating over it.
// ---------------------------------------------------------------------------
function paintRock(c, rock) {
  if (rock.gone) return;
  shade(c, rock.x, rock.y + 14, 24, 7, PAL.shadow);
  c.fillStyle = PAL.rock;
  c.beginPath();
  c.moveTo(rock.x - 22, rock.y + 12);
  c.lineTo(rock.x - 14, rock.y - 12);
  c.lineTo(rock.x + 4, rock.y - 19);
  c.lineTo(rock.x + 21, rock.y - 4);
  c.lineTo(rock.x + 19, rock.y + 12);
  c.closePath();
  c.fill();
  c.fillStyle = PAL.rockLight;
  c.beginPath();
  c.moveTo(rock.x - 14, rock.y - 12);
  c.lineTo(rock.x + 4, rock.y - 19);
  c.lineTo(rock.x + 12, rock.y - 2);
  c.lineTo(rock.x - 4, rock.y + 2);
  c.closePath();
  c.fill();
  if (rock.hp < 4) {
    // Cracks show how close the rock is to giving up its stone.
    c.strokeStyle = PAL.crack;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(rock.x - 8, rock.y - 10);
    c.lineTo(rock.x - 1, rock.y + 1);
    c.lineTo(rock.x - 7, rock.y + 9);
    if (rock.hp < 3) {
      c.moveTo(rock.x + 9, rock.y - 8);
      c.lineTo(rock.x + 5, rock.y + 4);
    }
    c.stroke();
  }
}

function paintBush(c, bush) {
  shade(c, bush.x, bush.y + 10, 20, 6, PAL.shadowSoft);
  c.fillStyle = PAL.bushDark;
  disc(c, bush.x - 11, bush.y + 2, 12);
  c.fill();
  disc(c, bush.x + 11, bush.y + 2, 12);
  c.fill();
  c.fillStyle = PAL.bush;
  disc(c, bush.x, bush.y - 7, 14);
  c.fill();
  if (bush.berries > 0) {
    c.fillStyle = PAL.berry;
    const spots = [[-8, -8], [5, -13], [11, 1], [-2, 0], [-13, 3]];
    for (const [sx, sy] of spots) {
      disc(c, bush.x + sx, bush.y + sy, 3.4);
      c.fill();
    }
  }
}

function paintTree(c, tree) {
  shade(c, tree.x, tree.y + 13, 20, 6, PAL.shadow);
  if (tree.stump) {
    c.fillStyle = PAL.stump;
    panel(c, tree.x - 8, tree.y - 2, 16, 15, 3);
    c.fill();
    c.fillStyle = PAL.stumpTop;
    c.beginPath();
    c.ellipse(tree.x, tree.y - 2, 8, 3.4, 0, 0, Math.PI * 2);
    c.fill();
    return;
  }
  c.fillStyle = PAL.trunk;
  panel(c, tree.x - 5, tree.y - 6, 10, 20, 3);
  c.fill();
  c.fillStyle = PAL.leafDark;
  disc(c, tree.x - 16, tree.y - 16, 17);
  c.fill();
  disc(c, tree.x + 16, tree.y - 16, 17);
  c.fill();
  c.fillStyle = PAL.leaf;
  disc(c, tree.x, tree.y - 30, 21);
  c.fill();
  c.fillStyle = PAL.leafLight;
  disc(c, tree.x - 6, tree.y - 36, 11);
  c.fill();
}

function paintWall(c, wall) {
  shade(c, wall.x, wall.y + 13, 19, 5, PAL.shadowMid);
  c.fillStyle = PAL.wall;
  panel(c, wall.x - 17, wall.y - 15, 34, 29, 4);
  c.fill();
  c.strokeStyle = PAL.wallDark;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(wall.x - 17, wall.y - 5);
  c.lineTo(wall.x + 17, wall.y - 5);
  c.moveTo(wall.x - 17, wall.y + 5);
  c.lineTo(wall.x + 17, wall.y + 5);
  c.stroke();
  c.fillStyle = PAL.nail;
  disc(c, wall.x - 11, wall.y - 10, 1.8);
  c.fill();
  disc(c, wall.x + 11, wall.y + 9, 1.8);
  c.fill();
}

// The flame itself, drawn twice in the night pass (once under the dark wash,
// once over it in 'lighter' mode) so the fire always reads as lit.
function paintFlames(c, fire, tMs) {
  const flick = Math.sin(tMs / 90 + fire.x) * 2.2;
  c.fillStyle = PAL.log;
  c.save();
  c.translate(fire.x, fire.y + 6);
  c.rotate(0.5);
  panel(c, -13, -3, 26, 6, 3);
  c.fill();
  c.rotate(-1);
  panel(c, -13, -3, 26, 6, 3);
  c.fill();
  c.restore();
  const tongue = (r, h, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(fire.x - r, fire.y + 7);
    c.quadraticCurveTo(fire.x - r, fire.y - h * 0.4, fire.x + flick, fire.y - h);
    c.quadraticCurveTo(fire.x + r, fire.y - h * 0.4, fire.x + r, fire.y + 7);
    c.closePath();
    c.fill();
  };
  tongue(11, 30 + flick, PAL.flameOuter);
  tongue(7.5, 22 - flick, PAL.flameMid);
  tongue(4, 14 + flick * 0.6, PAL.flameCore);
}

function paintFire(c, fire, tMs) {
  shade(c, fire.x, fire.y + 10, 22, 6, PAL.shadowMid);
  c.fillStyle = PAL.stone;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    disc(c, fire.x + Math.cos(a) * 17, fire.y + Math.sin(a) * 8 + 4, 4.4);
    c.fill();
  }
  paintFlames(c, fire, tMs);
}

function paintWolf(c, wolf, dark) {
  shade(c, wolf.x, wolf.y + 13, 22, 6, PAL.shadowDeep);
  // Tail, body, head, ears, nose, legs — all facing right, toward the prey.
  c.strokeStyle = PAL.wolfDark;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(wolf.x - 18, wolf.y - 4);
  c.lineTo(wolf.x - 30, wolf.y - 12);
  c.stroke();
  c.fillStyle = PAL.wolf;
  c.beginPath();
  c.ellipse(wolf.x, wolf.y, 21, 13, 0, 0, Math.PI * 2);
  c.fill();
  disc(c, wolf.x + 19, wolf.y - 6, 10);
  c.fill();
  c.beginPath();
  c.moveTo(wolf.x + 13, wolf.y - 13);
  c.lineTo(wolf.x + 16, wolf.y - 22);
  c.lineTo(wolf.x + 20, wolf.y - 14);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(wolf.x + 22, wolf.y - 14);
  c.lineTo(wolf.x + 27, wolf.y - 22);
  c.lineTo(wolf.x + 29, wolf.y - 13);
  c.closePath();
  c.fill();
  c.fillStyle = PAL.wolfNose;
  disc(c, wolf.x + 28, wolf.y - 4, 3.2);
  c.fill();
  c.fillStyle = dark > 0.3 ? PAL.wolfEyeNight : PAL.wolfEyeDay;
  disc(c, wolf.x + 21, wolf.y - 8, 2.4);
  c.fill();
  c.strokeStyle = PAL.wolfDark;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(wolf.x - 10, wolf.y + 9);
  c.lineTo(wolf.x - 10, wolf.y + 16);
  c.moveTo(wolf.x + 10, wolf.y + 9);
  c.lineTo(wolf.x + 10, wolf.y + 16);
  c.stroke();
  if (wolf.hp < 3) {
    // A hurt wolf shows a small health bar over its head.
    c.fillStyle = PAL.wolfBarBack;
    panel(c, wolf.x - 14, wolf.y - 30, 28, 5, 2);
    c.fill();
    c.fillStyle = PAL.berry;
    panel(c, wolf.x - 14, wolf.y - 30, 28 * (wolf.hp / 3), 5, 2);
    c.fill();
  }
}

function paintSurvivor(c, state, tMs) {
  const p = state.player;
  const bob = Math.sin(tMs / 160) * 1.2;
  shade(c, p.x, p.y + 14, 16, 5, PAL.shadowPlayer);
  // Cloak, hood and face: a warm orange-brown survivor.
  c.fillStyle = PAL.cloak;
  c.beginPath();
  c.moveTo(p.x - 13, p.y + 14);
  c.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 13);
  c.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 14);
  c.closePath();
  c.fill();
  c.fillStyle = PAL.hood;
  disc(c, p.x, p.y - 12 + bob * 0.3, 10.5);
  c.fill();
  c.fillStyle = PAL.skin;
  disc(c, p.x, p.y - 10 + bob * 0.3, 6.4);
  c.fill();
  // The axe, sweeping toward the aim while a swing is fresh.
  const swingP = p.swingAnim < 0.2 ? p.swingAnim / 0.2 : 1;
  const ang = p.aim - 0.9 + swingP * 1.7;
  const hx = p.x + Math.cos(p.aim) * 10;
  const hy = p.y + Math.sin(p.aim) * 10;
  c.strokeStyle = PAL.axeWood;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(hx, hy);
  c.lineTo(hx + Math.cos(ang) * 20, hy + Math.sin(ang) * 20);
  c.stroke();
  c.fillStyle = PAL.axeHead;
  const ax = hx + Math.cos(ang) * 20;
  const ay = hy + Math.sin(ang) * 20;
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(ax + Math.cos(ang + 2.5) * 9, ay + Math.sin(ang + 2.5) * 9);
  c.lineTo(ax + Math.cos(ang + 3.6) * 9, ay + Math.sin(ang + 3.6) * 9);
  c.closePath();
  c.fill();
  if (p.hurtT > 0) {
    // A red flash around the survivor that fades as the hurt wears off.
    c.fillStyle = `rgba(230, 40, 50, ${0.35 * (p.hurtT / 0.35)})`;
    disc(c, p.x, p.y, 24);
    c.fill();
  }
}

// ---------------------------------------------------------------------------
// HUD: health and hunger bars, the day plaque with its sun/moon dial, the
// inventory hotbar, the build hints, and the transient message pill.
// ---------------------------------------------------------------------------
function paintBar(c, x, y, w, frac, backColor, fillColor, label, value) {
  c.fillStyle = PAL.panel;
  panel(c, x - 8, y - 6, w + 16, 30, 8);
  c.fill();
  c.fillStyle = PAL.white;
  c.font = '700 12px system-ui, sans-serif';
  c.textAlign = 'left';
  c.fillText(label, x, y + 10);
  c.fillStyle = backColor;
  panel(c, x + 52, y, w - 52, 11, 5);
  c.fill();
  c.fillStyle = fillColor;
  if (frac > 0.01) {
    panel(c, x + 52, y, (w - 52) * Math.max(0, Math.min(1, frac)), 11, 5);
    c.fill();
  }
  c.fillStyle = PAL.white;
  c.font = '700 12px system-ui, sans-serif';
  c.fillText(String(Math.ceil(value)), x + w + 2, y + 10);
}

function paintSlot(c, x, y, count, label, drawIcon) {
  c.fillStyle = PAL.panel;
  panel(c, x, y, 62, 62, 10);
  c.fill();
  c.strokeStyle = PAL.slotEdge;
  c.lineWidth = 1.5;
  panel(c, x, y, 62, 62, 10);
  c.stroke();
  drawIcon(x + 31, y + 24);
  c.fillStyle = PAL.white;
  c.font = '800 17px system-ui, sans-serif';
  c.textAlign = 'right';
  c.fillText(String(count), x + 55, y + 26);
  c.font = '700 9.5px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillStyle = PAL.whiteDim;
  c.fillText(label, x + 31, y + 52);
}

function paintHud(c, state) {
  const p = state.player;
  paintBar(c, 24, 22, 250, p.hp / PLAYER.maxHp, PAL.healthBack, PAL.healthFill, 'HEALTH', p.hp);
  paintBar(c, 24, 56, 250, p.hunger / PLAYER.maxHunger, PAL.hungerBack, PAL.hungerFill, 'HUNGER', p.hunger);
  // Day plaque, centre top: day number, phase name, and the day's progress dial.
  c.fillStyle = PAL.panel;
  panel(c, FIELD.width / 2 - 130, 14, 260, 56, 10);
  c.fill();
  c.fillStyle = PAL.white;
  c.font = '800 19px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText(`DAY ${state.day} · ${phaseLabel(state.phase).toUpperCase()}`, FIELD.width / 2, 40);
  c.fillStyle = 'rgba(255, 255, 255, 0.3)';
  panel(c, FIELD.width / 2 - 110, 50, 220, 7, 3);
  c.fill();
  const night = state.phase >= PHASE_NIGHT;
  c.fillStyle = night ? PAL.goldSoft : PAL.gold;
  panel(c, FIELD.width / 2 - 110, 50, 220 * state.phase, 7, 3);
  c.fill();
  disc(c, FIELD.width / 2 - 110 + 220 * state.phase, 53.5, 6);
  c.fill();
  c.fillStyle = PAL.white;
  c.font = '700 15px system-ui, sans-serif';
  c.textAlign = 'right';
  c.fillText(`SURVIVED ${state.day - 1} ${state.day - 1 === 1 ? 'NIGHT' : 'NIGHTS'}`, FIELD.width - 24, 40);
  // Inventory hotbar along the bottom centre.
  const y = FIELD.height - 78;
  const x0 = FIELD.width / 2 - 268;
  paintSlot(c, x0, y, state.inv.wood, 'WOOD', (cx, cy) => {
    c.fillStyle = PAL.woodIcon;
    panel(c, cx - 13, cy - 5, 26, 10, 5);
    c.fill();
    c.fillStyle = PAL.woodIconLight;
    disc(c, cx - 13, cy, 5);
    c.fill();
  });
  paintSlot(c, x0 + 70, y, state.inv.stone, 'STONE', (cx, cy) => {
    c.fillStyle = PAL.stoneIcon;
    disc(c, cx - 4, cy, 10);
    c.fill();
    c.fillStyle = PAL.stoneIconDark;
    disc(c, cx + 8, cy + 4, 7);
    c.fill();
  });
  paintSlot(c, x0 + 140, y, state.inv.berry, 'BERRY', (cx, cy) => {
    c.fillStyle = PAL.berry;
    disc(c, cx - 6, cy + 2, 6.5);
    c.fill();
    disc(c, cx + 6, cy + 2, 6.5);
    c.fill();
    disc(c, cx, cy - 5, 6.5);
    c.fill();
  });
  paintSlot(c, x0 + 210, y, state.inv.meat, 'MEAT', (cx, cy) => {
    c.fillStyle = PAL.meatIcon;
    c.beginPath();
    c.ellipse(cx - 2, cy, 11, 8, 0.6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = PAL.bone;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(cx + 6, cy - 5);
    c.lineTo(cx + 13, cy - 11);
    c.stroke();
    c.fillStyle = PAL.bone;
    disc(c, cx + 14, cy - 12, 3.6);
    c.fill();
  });
  // Build hints, right of the hotbar.
  c.fillStyle = PAL.panel;
  panel(c, x0 + 282, y, 254, 62, 10);
  c.fill();
  c.fillStyle = PAL.white;
  c.font = '700 12.5px system-ui, sans-serif';
  c.textAlign = 'left';
  c.fillText(`[B] Campfire — ${COST_CAMPFIRE.wood} wood + ${COST_CAMPFIRE.stone} stone`, x0 + 294, y + 22);
  c.fillText(`[V] Wall — ${COST_WALL.wood} wood    [E] Pick    [F] Eat`, x0 + 294, y + 44);
  if (state.messageT > 0 && state.message) {
    c.font = '700 16px system-ui, sans-serif';
    const w = c.measureText(state.message).width + 30;
    c.fillStyle = PAL.panelSoft;
    panel(c, FIELD.width / 2 - w / 2, FIELD.height - 122, w, 30, 15);
    c.fill();
    c.fillStyle = PAL.goldSoft;
    c.textAlign = 'center';
    c.fillText(state.message, FIELD.width / 2, FIELD.height - 101);
  }
}

function paintTitle(c, state) {
  c.fillStyle = PAL.titleVeil;
  c.fillRect(0, 0, FIELD.width, FIELD.height);
  c.textAlign = 'center';
  c.fillStyle = PAL.gold;
  c.font = '900 84px system-ui, sans-serif';
  c.fillText('EMBER ISLE', FIELD.width / 2, 218);
  c.fillStyle = PAL.white;
  c.font = '700 25px system-ui, sans-serif';
  c.fillText('Gather by day. Build a fire. Survive the night.', FIELD.width / 2, 262);
  c.font = '600 18px system-ui, sans-serif';
  c.fillStyle = PAL.whiteFaint;
  const lines = [
    'WASD / arrows — move        Mouse — aim        Click / Space — swing the axe',
    'E — pick berries        F — eat        B — build a campfire        V — raise a wall',
    'Chop trees and crack rocks for wood and stone. Berries and wolf meat keep hunger down.',
    "At night the wolves come — but they will not cross a campfire's light. Rest by the fire to heal.",
  ];
  lines.forEach((line, i) => c.fillText(line, FIELD.width / 2, 330 + i * 32));
  c.fillStyle = PAL.gold;
  c.font = '800 22px system-ui, sans-serif';
  c.fillText('Click or press Enter to begin', FIELD.width / 2, 512);
}

function paintEnding(c, state) {
  c.fillStyle = PAL.overVeil;
  c.fillRect(0, 0, FIELD.width, FIELD.height);
  c.textAlign = 'center';
  c.fillStyle = PAL.overTitle;
  c.font = '900 56px system-ui, sans-serif';
  c.fillText('THE ISLAND CLAIMS ANOTHER', FIELD.width / 2, 240);
  c.fillStyle = PAL.white;
  c.font = '800 30px system-ui, sans-serif';
  c.fillText(`You survived ${state.day - 1} ${state.day - 1 === 1 ? 'night' : 'nights'}`, FIELD.width / 2, 300);
  c.font = '600 19px system-ui, sans-serif';
  c.fillStyle = PAL.whiteFaint;
  c.fillText(`Gathered ${state.stats.gathered} resources · Built ${state.stats.built} structures · Wolves felled ${state.stats.wolves}`, FIELD.width / 2, 348);
  c.fillStyle = PAL.gold;
  c.font = '800 21px system-ui, sans-serif';
  c.fillText('Press R to try again', FIELD.width / 2, 404);
}

/** Draw the whole frame. `screen` is one of SCREEN_TITLE / SCREEN_PLAY / SCREEN_OVER. */
export function drawGame(ctx, state, screen, tMs) {
  const dark = darknessAt(state.phase);
  paintGround(ctx, state);
  const byY = (a, b) => a.y - b.y;
  const things = [];
  for (const r of state.rocks) things.push({ y: r.y, draw: () => paintRock(ctx, r) });
  for (const b of state.bushes) things.push({ y: b.y, draw: () => paintBush(ctx, b) });
  for (const w of state.walls) things.push({ y: w.y, draw: () => paintWall(ctx, w) });
  for (const t of state.trees) things.push({ y: t.y, draw: () => paintTree(ctx, t) });
  for (const f of state.fires) things.push({ y: f.y, draw: () => paintFire(ctx, f, tMs) });
  for (const w of state.wolves) things.push({ y: w.y, draw: () => paintWolf(ctx, w, dark) });
  things.push({ y: state.player.y, draw: () => paintSurvivor(ctx, state, tMs) });
  things.sort(byY);
  for (const t of things) t.draw();
  if (dark > 0.02) {
    // The night wash, then firelight pushing it back around every campfire.
    ctx.fillStyle = `rgba(9, 14, 38, ${(dark * 0.66).toFixed(3)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.fires) {
      const g = ctx.createRadialGradient(f.x, f.y, 8, f.x, f.y, FIRE_LIGHT_RADIUS * 1.3);
      g.addColorStop(0, `rgba(255, 166, 60, ${0.34 * dark})`);
      g.addColorStop(1, 'rgba(255, 166, 60, 0)');
      ctx.fillStyle = g;
      disc(ctx, f.x, f.y, FIRE_LIGHT_RADIUS * 1.3);
      ctx.fill();
      paintFlames(ctx, f, tMs);
    }
    ctx.restore();
    // Wolf eyes glow once the dark is deep enough.
    if (dark > 0.3) {
      ctx.fillStyle = PAL.wolfEyeNight;
      for (const w of state.wolves) {
        disc(ctx, w.x + 21, w.y - 8, 2.4);
        ctx.fill();
      }
    }
    // The moon, half-eaten by the same dark wash.
    ctx.fillStyle = PAL.moon;
    disc(ctx, 1150, 108, 21);
    ctx.fill();
    ctx.fillStyle = `rgba(9, 14, 38, ${(dark * 0.66).toFixed(3)})`;
    disc(ctx, 1141, 101, 18);
    ctx.fill();
  }
  paintHud(ctx, state);
  if (screen === SCREEN_TITLE) paintTitle(ctx, state);
  if (screen === SCREEN_OVER) paintEnding(ctx, state);
}
